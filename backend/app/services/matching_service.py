import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.models import Contact, Match, Profile


_EMBEDDER = None
_EMBEDDER_TRIED = False

WEIGHTS = {
    "technical_skills": 30.0,
    "industry_relevance": 20.0,
    "project_relevance": 20.0,
    "experience_relevance": 15.0,
    "career_interests": 10.0,
    "location_preference": 5.0,
}

SKILL_SYNONYMS = {
    "ai": {"artificial intelligence", "machine learning", "ml", "deep learning", "llms", "generative ai"},
    "generative ai": {"genai", "llms", "llm", "rag", "langchain", "transformers", "gpt"},
    "llms": {"generative ai", "nlp", "transformers", "langchain", "rag", "ollama"},
    "machine learning": {"ml", "pytorch", "tensorflow", "scikit-learn", "deep learning", "data science"},
    "python": {"fastapi", "django", "flask", "pandas", "numpy", "pytorch"},
    "react": {"typescript", "javascript", "next.js", "frontend", "react native"},
    "typescript": {"javascript", "react", "node.js", "next.js"},
    "backend": {"fastapi", "node.js", "go", "java", "spring boot", "postgresql", "rest apis", "graphql"},
    "cloud": {"aws", "gcp", "azure", "docker", "kubernetes", "devops"},
    "fintech": {"payments", "upi", "banking", "fx apis", "trading", "kyc"},
    "robotics": {"ros", "embedded systems", "uavs", "flight control", "c++", "iot"},
}

METRO_ALIASES = {
    "bengaluru": {"bengaluru", "bangalore"},
    "delhi ncr": {"delhi", "gurugram", "gurgaon", "noida", "delhi ncr"},
    "gurugram": {"delhi", "gurugram", "gurgaon", "noida", "delhi ncr"},
    "noida": {"delhi", "gurugram", "gurgaon", "noida", "delhi ncr"},
    "mumbai": {"mumbai", "navi mumbai", "thane"},
    "navi mumbai": {"mumbai", "navi mumbai"},
    "chennai": {"chennai"},
    "hyderabad": {"hyderabad"},
}


def _get_optional_embedder():
    global _EMBEDDER, _EMBEDDER_TRIED
    if not settings.ENABLE_EMBEDDINGS:
        return None
    if _EMBEDDER_TRIED:
        return _EMBEDDER
    _EMBEDDER_TRIED = True
    try:
        from sentence_transformers import SentenceTransformer

        _EMBEDDER = SentenceTransformer(settings.EMBEDDING_MODEL)
    except Exception:
        _EMBEDDER = None
    return _EMBEDDER


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9\+\.#]{2,}", text.lower()))


def _expand_skill_tokens(skills: List[str]) -> set[str]:
    base = {s.strip().lower() for s in skills if s.strip()}
    expanded = set(base)
    for s in base:
        if s in SKILL_SYNONYMS:
            expanded.update(SKILL_SYNONYMS[s])
    return expanded


def _semantic_similarity_matrix(queries: List[str], docs: List[str]) -> Tuple[np.ndarray, str]:
    embedder = _get_optional_embedder()
    if embedder is not None and queries and docs:
        try:
            q_emb = embedder.encode(queries, normalize_embeddings=True)
            d_emb = embedder.encode(docs, normalize_embeddings=True)
            return np.matmul(q_emb, d_emb.T), f"sentence-transformers:{settings.EMBEDDING_MODEL}"
        except Exception:
            pass

    if not queries or not docs:
        return np.zeros((len(queries), len(docs))), "tfidf-weighted"

    corpus = queries + docs
    if all(not c.strip() for c in corpus):
        return np.zeros((len(queries), len(docs))), "tfidf-weighted"

    try:
        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), max_features=3000)
        mat = vec.fit_transform(corpus)
        q_mat = mat[: len(queries)]
        d_mat = mat[len(queries) :]
        sims = cosine_similarity(q_mat, d_mat)
        return sims, "tfidf-weighted"
    except Exception:
        return np.zeros((len(queries), len(docs))), "tfidf-weighted"


def compute_matches_for_user(db: Session, user_id: int, profile: Optional[Profile]) -> Tuple[int, str, float]:
    contacts = (
        db.query(Contact)
        .options(joinedload(Contact.startup))
        .all()
    )
    if not contacts:
        return 0, "tfidf-weighted", 0.0

    user_skills = [s.name for s in (profile.skill_items if profile else [])]
    project_techs = [
        tech
        for p in (profile.project_items if profile else [])
        for tech in (p.technologies or [])
    ]
    all_user_skills = list(dict.fromkeys(user_skills + project_techs))
    user_skill_expanded = _expand_skill_tokens(all_user_skills)

    user_industries = [i.lower() for i in (profile.preferred_industries if profile else [])]
    user_interests = [i.lower() for i in (profile.career_interests if profile else [])]
    user_roles = [r.lower() for r in (profile.target_roles if profile else [])]
    user_locations = [l.lower() for l in (profile.preferred_locations if profile else [])]

    project_text = " ".join(
        f"{p.title} {p.description} {' '.join(p.technologies or [])}"
        for p in (profile.project_items if profile else [])
    ).strip()
    experience_text = " ".join(
        f"{e.role} {e.company} {e.description}"
        for e in (profile.experience_items if profile else [])
    ).strip()
    education_text = " ".join(
        f"{ed.institution} {ed.degree} {ed.field_of_study}"
        for ed in (profile.education_items if profile else [])
    ).strip()
    interest_text = " ".join(
        (profile.career_interests or []) + (profile.target_roles or []) + ([profile.headline] if profile else [])
    ).strip()

    startup_docs = [
        f"{c.startup.name} {c.startup.industry} {c.startup.description} {' '.join(c.startup.technologies or [])} {c.designation} {c.background}"
        for c in contacts
    ]

    proj_sims, mode = _semantic_similarity_matrix([project_text or "software engineering"], startup_docs)
    exp_sims, _ = _semantic_similarity_matrix([experience_text or education_text or "intern software"], startup_docs)
    int_sims, _ = _semantic_similarity_matrix([interest_text or "startup engineering"], startup_docs)

    existing_matches = {
        m.contact_id: m
        for m in db.query(Match).filter(Match.user_id == user_id).all()
    }

    top_score = 0.0
    updated_count = 0

    for idx, contact in enumerate(contacts):
        startup = contact.startup
        startup_techs = [t.strip() for t in (startup.technologies or []) if t.strip()]
        startup_tech_lower = {t.lower() for t in startup_techs}
        startup_tokens = _tokens(f"{startup.description} {' '.join(startup_techs)}")

        # 1. Technical skills (30%)
        exact_shared = [
            s for s in all_user_skills
            if s.lower() in startup_tech_lower or s.lower() in startup_tokens
        ]
        related_shared = [
            t for t in startup_techs
            if t.lower() in user_skill_expanded and t not in exact_shared
        ]
        if all_user_skills and startup_techs:
            overlap_ratio = (len(exact_shared) + 0.55 * len(related_shared)) / max(min(len(startup_techs), 5), 1)
            skill_ratio = min(1.0, overlap_ratio)
        elif not all_user_skills:
            skill_ratio = 0.25  # Neutral baseline before profile completion
        else:
            skill_ratio = 0.15
        skill_pts = round(skill_ratio * WEIGHTS["technical_skills"], 1)

        # 2. Industry relevance (20%)
        s_ind = startup.industry.lower()
        ind_ratio = 0.25
        if any(ui in s_ind or s_ind in ui for ui in user_industries):
            ind_ratio = 1.0
        elif any(ui in s_ind or s_ind in ui for ui in user_interests):
            ind_ratio = 0.85
        elif any(t in startup_tokens for t in _tokens(" ".join(user_industries + user_interests))):
            ind_ratio = 0.65
        elif not user_industries:
            ind_ratio = 0.4
        ind_pts = round(ind_ratio * WEIGHTS["industry_relevance"], 1)

        # 3. Project relevance (20%)
        proj_sim_val = float(proj_sims[0, idx]) if project_text else 0.2
        proj_ratio = min(1.0, max(0.15, proj_sim_val * 2.2)) if project_text else 0.2
        proj_pts = round(proj_ratio * WEIGHTS["project_relevance"], 1)

        # 4. Experience & education relevance (15%)
        edu_bonus = 0.0
        if education_text and contact.background:
            edu_overlap = _tokens(education_text) & _tokens(contact.background)
            if edu_overlap & {"iit", "nit", "bits", "iiit", "madras", "bombay", "delhi", "kharagpur", "roorkee", "stanford"}:
                edu_bonus = 0.25
        exp_sim_val = float(exp_sims[0, idx]) if (experience_text or education_text) else 0.2
        exp_ratio = min(1.0, max(0.15, exp_sim_val * 2.1 + edu_bonus))
        exp_pts = round(exp_ratio * WEIGHTS["experience_relevance"], 1)

        # 5. Career interests & target role alignment (10%)
        int_sim_val = float(int_sims[0, idx]) if interest_text else 0.2
        role_bonus = 0.25 if any(r in startup.description.lower() or "founder" in contact.designation.lower() for r in user_roles) else 0.0
        int_ratio = min(1.0, max(0.2, int_sim_val * 1.9 + role_bonus))
        int_pts = round(int_ratio * WEIGHTS["career_interests"], 1)

        # 6. Location preference (5%)
        hq = startup.headquarters.lower()
        loc_ratio = 0.4
        if not user_locations or any(loc in {"remote", "anywhere", "pan-india", "india"} for loc in user_locations):
            loc_ratio = 0.8
        else:
            for loc in user_locations:
                aliases = METRO_ALIASES.get(loc, {loc})
                if any(a in hq for a in aliases):
                    loc_ratio = 1.0
                    break
        loc_pts = round(loc_ratio * WEIGHTS["location_preference"], 1)

        total_score = round(min(99.0, max(12.0, skill_pts + ind_pts + proj_pts + exp_pts + int_pts + loc_pts)), 1)
        top_score = max(top_score, total_score)

        # Factual, non-hallucinated explanations
        reasons: List[str] = []
        if exact_shared:
            reasons.append(
                f"Your {', '.join(exact_shared[:4])} skills directly align with {startup.name}'s stack ({', '.join(startup_techs[:4])})."
            )
        elif related_shared:
            reasons.append(
                f"Your technical foundation connects to {startup.name}'s focus areas ({', '.join(related_shared[:3])})."
            )

        if ind_ratio >= 0.85:
            reasons.append(
                f"Your interest in {startup.industry} matches {startup.name}'s core domain in {startup.headquarters}."
            )

        if profile and profile.project_items and proj_ratio >= 0.45:
            top_proj = profile.project_items[0]
            reasons.append(
                f"Your project \"{top_proj.title}\" is relevant to {startup.name}'s product work."
            )

        if edu_bonus > 0 and profile and profile.education_items:
            reasons.append(
                f"Shared academic ecosystem context noted between your education and {contact.full_name}'s public background."
            )

        if loc_ratio == 1.0 and user_locations:
            reasons.append(
                f"{startup.name} is based in {startup.headquarters}, matching your preferred location."
            )

        if not reasons:
            reasons.append(
                f"{contact.full_name} ({contact.designation}) leads {startup.name} in {startup.industry} ({startup.headquarters}); add more skills or projects to refine personalization."
            )

        breakdown = {
            "technical_skills": {"score": skill_pts, "max": WEIGHTS["technical_skills"]},
            "industry_relevance": {"score": ind_pts, "max": WEIGHTS["industry_relevance"]},
            "project_relevance": {"score": proj_pts, "max": WEIGHTS["project_relevance"]},
            "experience_relevance": {"score": exp_pts, "max": WEIGHTS["experience_relevance"]},
            "career_interests": {"score": int_pts, "max": WEIGHTS["career_interests"]},
            "location_preference": {"score": loc_pts, "max": WEIGHTS["location_preference"]},
        }

        match_row = existing_matches.get(contact.id)
        if match_row:
            match_row.score = total_score
            match_row.breakdown = breakdown
            match_row.reasons = reasons[:4]
            match_row.shared_skills = exact_shared[:8]
            match_row.engine_mode = mode
        else:
            db.add(
                Match(
                    user_id=user_id,
                    contact_id=contact.id,
                    score=total_score,
                    breakdown=breakdown,
                    reasons=reasons[:4],
                    shared_skills=exact_shared[:8],
                    engine_mode=mode,
                )
            )
        updated_count += 1

    db.commit()
    return updated_count, mode, top_score
