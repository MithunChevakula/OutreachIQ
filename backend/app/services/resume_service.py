import io
import json
import re
from typing import Any, Dict, List, Tuple

import httpx
from pypdf import PdfReader

from app.core.config import settings
from app.services.ollama_helper import is_ollama_reachable


KNOWN_SKILLS: List[Tuple[str, str]] = [
    ("Python", "Languages"),
    ("TypeScript", "Languages"),
    ("JavaScript", "Languages"),
    ("Go", "Languages"),
    ("Java", "Languages"),
    ("C++", "Languages"),
    ("C#", "Languages"),
    ("Rust", "Languages"),
    ("SQL", "Languages"),
    ("Haskell", "Languages"),
    ("Ruby", "Languages"),
    ("PHP", "Languages"),
    ("React", "Frontend"),
    ("Next.js", "Frontend"),
    ("Vue", "Frontend"),
    ("React Native", "Frontend"),
    ("Tailwind CSS", "Frontend"),
    ("HTML", "Frontend"),
    ("CSS", "Frontend"),
    ("FastAPI", "Backend"),
    ("Django", "Backend"),
    ("Flask", "Backend"),
    ("Node.js", "Backend"),
    ("Express", "Backend"),
    ("Spring Boot", "Backend"),
    ("GraphQL", "Backend"),
    ("REST APIs", "Backend"),
    ("Microservices", "Backend"),
    ("PostgreSQL", "Databases"),
    ("MySQL", "Databases"),
    ("MongoDB", "Databases"),
    ("Redis", "Databases"),
    ("SQLite", "Databases"),
    ("Kafka", "Data"),
    ("Spark", "Data"),
    ("Pandas", "Data"),
    ("NumPy", "Data"),
    ("PyTorch", "AI / ML"),
    ("TensorFlow", "AI / ML"),
    ("Scikit-learn", "AI / ML"),
    ("Machine Learning", "AI / ML"),
    ("Deep Learning", "AI / ML"),
    ("NLP", "AI / ML"),
    ("LLMs", "AI / ML"),
    ("Generative AI", "AI / ML"),
    ("RAG", "AI / ML"),
    ("LangChain", "AI / ML"),
    ("Transformers", "AI / ML"),
    ("Computer Vision", "AI / ML"),
    ("Speech AI", "AI / ML"),
    ("MLOps", "AI / ML"),
    ("Hugging Face", "AI / ML"),
    ("Ollama", "AI / ML"),
    ("Docker", "DevOps & Cloud"),
    ("Kubernetes", "DevOps & Cloud"),
    ("AWS", "DevOps & Cloud"),
    ("GCP", "DevOps & Cloud"),
    ("Azure", "DevOps & Cloud"),
    ("Linux", "DevOps & Cloud"),
    ("Git", "DevOps & Cloud"),
    ("CI/CD", "DevOps & Cloud"),
    ("Playwright", "Testing"),
    ("Selenium", "Testing"),
    ("OpenTelemetry", "Observability"),
    ("ROS", "Robotics"),
    ("Embedded Systems", "Robotics"),
    ("IoT", "Robotics"),
    ("CUDA", "AI / ML"),
]

SKILL_ALIASES = {
    "rest api": "REST APIs",
    "restful": "REST APIs",
    "genai": "Generative AI",
    "gen ai": "Generative AI",
    "llm": "LLMs",
    "large language models": "LLMs",
    "natural language processing": "NLP",
    "tailwind": "Tailwind CSS",
    "postgres": "PostgreSQL",
    "k8s": "Kubernetes",
    "sklearn": "Scikit-learn",
    "scikit learn": "Scikit-learn",
    "node": "Node.js",
    "nextjs": "Next.js",
}

DEGREE_KEYWORDS = [
    "b.tech", "btech", "b.e.", "be ", "m.tech", "mtech", "m.s.", "mca", "bca",
    "b.sc", "bsc", "m.sc", "mba", "bachelor", "master", "ph.d", "phd", "diploma",
]

INSTITUTION_KEYWORDS = [
    "iit", "nit", "iiit", "bits", "institute of technology", "university",
    "college", "school of engineering", "academy",
]

INDUSTRY_SIGNALS = {
    "Generative AI": ["llm", "generative ai", "genai", "rag", "langchain", "ollama", "transformers", "speech ai"],
    "Artificial Intelligence": ["machine learning", "deep learning", "pytorch", "tensorflow", "nlp", "computer vision", "mlops"],
    "Developer Tools": ["fastapi", "graphql", "rest apis", "docker", "kubernetes", "playwright", "opentelemetry", "ci/cd"],
    "SaaS": ["react", "typescript", "node.js", "postgresql", "aws", "saas", "next.js"],
    "FinTech": ["payments", "upi", "fintech", "banking", "trading", "kyc", "ledger"],
    "HealthTech": ["healthcare", "medical", "clinical", "dicom", "fhir", "diagnostics"],
    "EdTech": ["edtech", "learning", "tutor", "curriculum", "students"],
    "Robotics": ["robotics", "ros", "embedded", "uav", "drone", "iot", "autonomous"],
    "DeepTech": ["cuda", "satellite", "aerospace", "propulsion", "embedded linux", "ev"],
}

SECTION_HEADERS = {
    "education": ["education", "academic background", "academics", "qualifications"],
    "experience": ["experience", "work experience", "internships", "internship", "employment"],
    "projects": ["projects", "key projects", "academic projects", "personal projects"],
    "skills": ["skills", "technical skills", "tech stack", "technologies", "core competencies"],
    "achievements": ["achievements", "awards", "honors", "accomplishments", "certifications"],
}


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    if not pdf_bytes.startswith(b"%PDF"):
        raise ValueError("Uploaded file is not a valid PDF document.")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages: List[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        if text.strip():
            pages.append(text.strip())
    full_text = "\n".join(pages).strip()
    if not full_text:
        raise ValueError("Could not extract readable text from this PDF. Please try a text-based PDF or enter details manually.")
    return full_text


def _split_sections(text: str) -> Dict[str, List[str]]:
    sections: Dict[str, List[str]] = {
        "header": [],
        "education": [],
        "experience": [],
        "projects": [],
        "skills": [],
        "achievements": [],
    }
    current = "header"
    for raw_line in text.splitlines():
        line = re.sub(r"\s+", " ", raw_line).strip()
        if not line:
            continue
        cleaned_header = re.sub(r"[:\-_|]+$", "", line.lower()).strip()
        matched_section = None
        if len(cleaned_header.split()) <= 4:
            for sec, variants in SECTION_HEADERS.items():
                if cleaned_header in variants or any(cleaned_header == v for v in variants):
                    matched_section = sec
                    break
        if matched_section:
            current = matched_section
            continue
        sections[current].append(line)
    return sections


def _extract_skills(text: str) -> List[Dict[str, str]]:
    found: Dict[str, str] = {}
    lower_text = text.lower()
    for skill_name, category in KNOWN_SKILLS:
        escaped = re.escape(skill_name.lower())
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
        if re.search(pattern, lower_text):
            found[skill_name] = category
    for alias, canonical in SKILL_ALIASES.items():
        escaped = re.escape(alias)
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
        if re.search(pattern, lower_text) and canonical not in found:
            cat = next((c for s, c in KNOWN_SKILLS if s == canonical), "Technical")
            found[canonical] = cat
    return [{"name": name, "category": cat, "proficiency": "Proficient"} for name, cat in found.items()]


def _extract_education(lines: List[str], full_text: str) -> List[Dict[str, str]]:
    source_lines = lines if lines else full_text.splitlines()
    items: List[Dict[str, str]] = []
    seen = set()
    for idx, line in enumerate(source_lines):
        low = line.lower()
        has_degree = any(k in low for k in DEGREE_KEYWORDS)
        has_inst = any(k in low for k in INSTITUTION_KEYWORDS)
        if not (has_degree or has_inst):
            continue
        years = re.findall(r"\b(20\d{2}|19\d{2})\b", line)
        gpa_match = re.search(r"(?:CGPA|GPA|Percentage)[:\s]*([0-9]+(?:\.[0-9]+)?(?:/10|/4|%)?)", line, re.I)
        institution = line
        degree = ""
        if " - " in line or " | " in line or "," in line:
            parts = re.split(r"\s*[|–—-]\s*|,\s*", line, maxsplit=1)
            if len(parts) == 2:
                if any(k in parts[0].lower() for k in INSTITUTION_KEYWORDS):
                    institution, degree = parts[0].strip(), parts[1].strip()
                else:
                    degree, institution = parts[0].strip(), parts[1].strip()
        elif idx + 1 < len(source_lines) and not has_inst:
            institution = source_lines[idx + 1].strip()
            degree = line.strip()
        key = institution[:60].lower()
        if key in seen:
            continue
        seen.add(key)
        items.append({
            "institution": institution[:240],
            "degree": degree[:180],
            "field_of_study": "",
            "start_year": years[0] if len(years) >= 1 else "",
            "end_year": years[1] if len(years) >= 2 else (years[0] if len(years) == 1 else ""),
            "gpa_or_grade": gpa_match.group(1) if gpa_match else "",
        })
        if len(items) >= 4:
            break
    return items


def _extract_experience(lines: List[str]) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    if not lines:
        return items
    current: Dict[str, str] | None = None
    date_pat = re.compile(r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+20\d{2}|20\d{2}\s*[-–]\s*(?:20\d{2}|Present|Current))", re.I)
    for line in lines:
        is_bullet = line.startswith(("•", "-", "*", "–"))
        clean = line.lstrip("•-*– ").strip()
        if not clean:
            continue
        if not is_bullet and (len(clean.split()) <= 14 or date_pat.search(clean) or "intern" in clean.lower() or "engineer" in clean.lower() or "developer" in clean.lower()):
            if current:
                items.append(current)
            date_match = date_pat.search(clean)
            duration = date_match.group(1) if date_match else ""
            title_part = date_pat.sub("", clean).strip(" ,|-–")
            parts = re.split(r"\s+(?:at|@)\s+|\s*[|–—-]\s*", title_part, maxsplit=1)
            role = parts[0].strip() if parts else title_part
            company = parts[1].strip() if len(parts) > 1 else parts[0].strip()
            exp_type = "Internship" if "intern" in clean.lower() else "Full-time"
            current = {
                "company": company[:200],
                "role": role[:180],
                "experience_type": exp_type,
                "duration": duration[:80],
                "description": "",
            }
        elif current:
            current["description"] = (current["description"] + " " + clean).strip()[:800]
    if current:
        items.append(current)
    return items[:6]


def _extract_projects(lines: List[str]) -> List[Dict[str, str | List[str]]]:
    items: List[Dict[str, Any]] = []
    if not lines:
        return items
    current: Dict[str, Any] | None = None
    for line in lines:
        is_bullet = line.startswith(("•", "-", "*", "–"))
        clean = line.lstrip("•-*– ").strip()
        if not clean:
            continue
        if not is_bullet and len(clean.split()) <= 14:
            if current:
                items.append(current)
            title = re.split(r"\s*[|–—:]\s*", clean, maxsplit=1)[0].strip()
            techs = [s["name"] for s in _extract_skills(clean)]
            url_match = re.search(r"https?://\S+", clean)
            current = {
                "title": title[:220],
                "description": clean if len(clean) > len(title) + 3 else "",
                "technologies": techs,
                "link": url_match.group(0) if url_match else "",
            }
        elif current:
            current["description"] = (current["description"] + " " + clean).strip()[:800]
            techs = [s["name"] for s in _extract_skills(current["description"])]
            current["technologies"] = list(dict.fromkeys(current["technologies"] + techs))
    if current:
        items.append(current)
    return items[:6]


def _extract_achievements(lines: List[str]) -> List[str]:
    results = []
    for line in lines:
        clean = line.lstrip("•-*– ").strip()
        if len(clean) >= 8:
            results.append(clean[:240])
    return results[:6]


def parse_resume_text_deterministic(text: str) -> Dict[str, Any]:
    sections = _split_sections(text)
    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    phone_match = re.search(r"(?:\+91[\s-]?)?[6-9]\d{9}\b", text)

    candidate_name = ""
    for line in sections["header"][:4]:
        if "@" in line or re.search(r"\d{5,}", line) or "http" in line.lower():
            continue
        words = line.split()
        if 1 <= len(words) <= 4 and all(re.match(r"^[A-Za-z.\-']+$", w) for w in words):
            candidate_name = line
            break

    skills = _extract_skills(text)
    education = _extract_education(sections["education"], text)
    experience = _extract_experience(sections["experience"])
    projects = _extract_projects(sections["projects"])
    achievements = _extract_achievements(sections["achievements"])

    lower_all = text.lower()
    inferred_interests: List[str] = []
    for industry, cues in INDUSTRY_SIGNALS.items():
        if any(re.search(rf"(?<![a-z0-9]){re.escape(cue)}(?![a-z0-9])", lower_all) for cue in cues):
            inferred_interests.append(industry)

    return {
        "full_name": candidate_name,
        "email": email_match.group(0) if email_match else "",
        "phone": phone_match.group(0) if phone_match else "",
        "education_items": education,
        "experience_items": experience,
        "skill_items": skills,
        "project_items": projects,
        "achievements": achievements,
        "suggested_industries": inferred_interests[:5],
    }


def _try_ollama_extract(text: str) -> Dict[str, Any] | None:
    if not is_ollama_reachable():
        return None
    prompt = (
        "Extract ONLY facts explicitly written in the resume below into strict JSON with keys: "
        "full_name (string), email (string), phone (string), "
        "education_items (list of {institution, degree, field_of_study, start_year, end_year, gpa_or_grade}), "
        "experience_items (list of {company, role, experience_type, duration, description}), "
        "skill_items (list of {name, category, proficiency}), "
        "project_items (list of {title, description, technologies, link}), "
        "achievements (list of strings). "
        "Never invent any skill, company, or degree not present in the resume. Output JSON only.\n\n"
        f"RESUME:\n{text[:4500]}"
    )
    try:
        with httpx.Client(timeout=httpx.Timeout(connect=1.5, read=12.0, write=3.0, pool=1.5)) as client:
            resp = client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json",
                    "options": {"temperature": 0.1},
                },
            )
            if resp.status_code != 200:
                return None
            raw = resp.json().get("response", "").strip()
            data = json.loads(raw)
            if isinstance(data, dict) and ("skill_items" in data or "education_items" in data):
                return data
    except Exception:
        return None
    return None


def extract_resume_structured(pdf_bytes: bytes) -> Tuple[str, str, Dict[str, Any]]:
    raw_text = extract_text_from_pdf(pdf_bytes)
    det = parse_resume_text_deterministic(raw_text)
    ollama_data = _try_ollama_extract(raw_text)
    if ollama_data:
        # Merge conservatively: keep deterministic skills if Ollama returned empty, never invent fields
        merged = {
            "full_name": ollama_data.get("full_name") or det["full_name"],
            "email": ollama_data.get("email") or det["email"],
            "phone": ollama_data.get("phone") or det["phone"],
            "education_items": ollama_data.get("education_items") or det["education_items"],
            "experience_items": ollama_data.get("experience_items") or det["experience_items"],
            "skill_items": ollama_data.get("skill_items") or det["skill_items"],
            "project_items": ollama_data.get("project_items") or det["project_items"],
            "achievements": ollama_data.get("achievements") or det["achievements"],
            "suggested_industries": det["suggested_industries"],
        }
        return raw_text, f"ollama-{settings.OLLAMA_MODEL}+deterministic", merged
    return raw_text, "deterministic-pypdf-parser", det
