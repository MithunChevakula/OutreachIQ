import csv
import io
from pathlib import Path
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.models import (
    Contact,
    ContactSource,
    Education,
    Experience,
    Profile,
    Project,
    Skill,
    Startup,
    User,
)
from app.services.matching_service import compute_matches_for_user
from app.services.profile_service import calculate_completion_score


DEFAULT_CSV_PATH = Path(__file__).resolve().parents[3] / "data" / "startups.csv"


def _parse_technologies(raw: str) -> List[str]:
    if not raw:
        return []
    return [item.strip() for item in raw.split(",") if item.strip()]


def import_startups_from_csv_rows(db: Session, rows: List[Dict[str, str]]) -> Tuple[int, int, int, int, List[str]]:
    startups_added = 0
    startups_updated = 0
    contacts_added = 0
    rows_skipped = 0
    errors: List[str] = []

    for idx, row in enumerate(rows, start=2):
        name = (row.get("startup_name") or row.get("name") or "").strip()
        industry = (row.get("industry") or "").strip()
        founder_name = (row.get("founder_name") or "").strip()
        if not name or not industry:
            rows_skipped += 1
            errors.append(f"Row {idx}: missing startup_name or industry.")
            continue

        founded_raw = (row.get("founded_year") or "").strip()
        founded_year = int(founded_raw) if founded_raw.isdigit() else None
        technologies = _parse_technologies(row.get("technologies") or "")

        startup = db.query(Startup).filter(Startup.name == name).first()
        if startup:
            startup.website = (row.get("website") or startup.website).strip()
            startup.industry = industry
            startup.description = (row.get("description") or startup.description).strip()
            startup.headquarters = (row.get("headquarters") or startup.headquarters).strip()
            startup.founded_year = founded_year or startup.founded_year
            startup.company_stage = (row.get("company_stage") or startup.company_stage).strip()
            if technologies:
                startup.technologies = technologies
            startup.source_url = (row.get("source_url") or startup.source_url).strip()
            startup.verification_status = (row.get("verification_status") or startup.verification_status).strip()
            startup.date_last_verified = (row.get("date_last_verified") or startup.date_last_verified).strip()
            startups_updated += 1
        else:
            startup = Startup(
                name=name,
                website=(row.get("website") or "").strip(),
                industry=industry,
                description=(row.get("description") or "").strip(),
                headquarters=(row.get("headquarters") or "").strip(),
                founded_year=founded_year,
                company_stage=(row.get("company_stage") or "").strip(),
                technologies=technologies,
                source_url=(row.get("source_url") or "").strip(),
                verification_status=(row.get("verification_status") or "Verified Company").strip(),
                date_last_verified=(row.get("date_last_verified") or "").strip(),
            )
            db.add(startup)
            db.flush()
            startups_added += 1

        if founder_name:
            existing_contact = (
                db.query(Contact)
                .filter(Contact.startup_id == startup.id, Contact.full_name == founder_name)
                .first()
            )
            if not existing_contact:
                public_email = (row.get("public_email") or "").strip()
                email_type = (row.get("email_type") or "").strip() or (
                    "Published Company Contact" if public_email else "Not Publicly Listed"
                )
                contact = Contact(
                    startup_id=startup.id,
                    full_name=founder_name,
                    designation=(row.get("founder_designation") or "Founder").strip(),
                    background=(row.get("founder_background") or "").strip(),
                    public_email=public_email,
                    email_type=email_type,
                    linkedin_url=(row.get("linkedin_url") or "").strip(),
                    verification_status=(row.get("verification_status") or "Verified Founder").strip(),
                    date_last_verified=(row.get("date_last_verified") or "").strip(),
                )
                db.add(contact)
                db.flush()
                src_url = (row.get("source_url") or row.get("website") or "").strip()
                if src_url:
                    db.add(
                        ContactSource(
                            contact_id=contact.id,
                            source_name="Official Startup Directory / Website",
                            source_url=src_url,
                            fact_type="Founder & Company Profile",
                            verified_at=(row.get("date_last_verified") or "").strip(),
                        )
                    )
                contacts_added += 1

    db.commit()
    return startups_added, startups_updated, contacts_added, rows_skipped, errors


def import_startups_from_csv_text(db: Session, csv_text: str) -> Tuple[int, int, int, int, List[str]]:
    reader = csv.DictReader(io.StringIO(csv_text))
    rows = list(reader)
    return import_startups_from_csv_rows(db, rows)


def seed_initial_data(db: Session) -> None:
    if db.query(Startup).count() == 0 and DEFAULT_CSV_PATH.exists():
        csv_text = DEFAULT_CSV_PATH.read_text(encoding="utf-8")
        import_startups_from_csv_text(db, csv_text)

    # Local development demo account for frictionless evaluation
    demo_email = "demo@outreachiq.app"
    demo_user = db.query(User).filter(User.email == demo_email).first()
    if not demo_user:
        demo_user = User(
            email=demo_email,
            full_name="Aarav Sharma",
            password_hash=hash_password("demo1234"),
            is_demo=True,
            email_verified=True,
        )
        db.add(demo_user)
        db.flush()

        profile = Profile(
            user_id=demo_user.id,
            full_name="Aarav Sharma",
            email=demo_email,
            phone="+91-9800000000",
            headline="Final-Year B.Tech CS Student | Full-Stack & Applied AI Builder",
            bio="Building LLM-powered developer tools, FastAPI backends, and React interfaces. Seeking early-stage engineering roles at Indian AI and SaaS startups.",
            career_interests=["Generative AI", "Developer Tools", "SaaS", "Artificial Intelligence"],
            preferred_industries=["Generative AI", "Artificial Intelligence", "Developer Tools", "SaaS", "FinTech"],
            preferred_locations=["Bengaluru", "Delhi NCR", "Mumbai", "Remote"],
            target_roles=["Founding Engineer", "AI Engineering Intern", "Full-Stack Developer"],
            achievements=[
                "Finalist at Smart India Hackathon (AI Track)",
                "Open-source contributor to Python FastAPI tooling",
            ],
        )
        profile.education_items = [
            Education(
                institution="IIT Madras (BS / B.Tech Track)",
                degree="B.Tech",
                field_of_study="Computer Science & Engineering",
                start_year="2022",
                end_year="2026",
                gpa_or_grade="8.9/10",
            )
        ]
        profile.experience_items = [
            Experience(
                company="ScaleCraft Labs",
                role="Full-Stack & AI Engineering Intern",
                experience_type="Internship",
                duration="May 2025 – Aug 2025",
                description="Built RAG evaluation pipelines in Python and FastAPI, plus a React + TypeScript internal analytics console.",
            )
        ]
        profile.skill_items = [
            Skill(name="Python", category="Languages", proficiency="Advanced"),
            Skill(name="FastAPI", category="Backend", proficiency="Advanced"),
            Skill(name="React", category="Frontend", proficiency="Proficient"),
            Skill(name="TypeScript", category="Languages", proficiency="Proficient"),
            Skill(name="PyTorch", category="AI / ML", proficiency="Proficient"),
            Skill(name="LLMs", category="AI / ML", proficiency="Proficient"),
            Skill(name="PostgreSQL", category="Databases", proficiency="Proficient"),
            Skill(name="Docker", category="DevOps & Cloud", proficiency="Intermediate"),
        ]
        profile.project_items = [
            Project(
                title="IndicVoice Agent Pipeline",
                description="Low-latency bilingual voice assistant using open-source ASR, LLM orchestration, and FastAPI streaming.",
                technologies=["Python", "PyTorch", "LLMs", "FastAPI", "Speech AI"],
                link="https://github.com/example/indicvoice",
            ),
            Project(
                title="API Schema Drift Monitor",
                description="Lightweight OpenTelemetry-based developer tool detecting breaking REST and GraphQL contract changes.",
                technologies=["TypeScript", "React", "REST APIs", "GraphQL", "PostgreSQL"],
                link="https://github.com/example/schema-drift",
            ),
        ]
        db.add(profile)
        db.flush()
        profile.completion_score = calculate_completion_score(profile)
        db.commit()
        db.refresh(profile)
        compute_matches_for_user(db, demo_user.id, profile)
