from sqlalchemy.orm import Session

from app.models.models import Education, Experience, Profile, Project, Skill
from app.schemas.schemas import ProfileUpdateRequest


def calculate_completion_score(profile: Profile) -> int:
    score = 0
    if profile.full_name.strip():
        score += 10
    if profile.email.strip():
        score += 10
    if profile.headline.strip() or profile.bio.strip():
        score += 10
    if len(profile.education_items) > 0:
        score += 15
    if len(profile.skill_items) >= 3:
        score += 15
    elif len(profile.skill_items) > 0:
        score += 8
    if len(profile.project_items) > 0:
        score += 15
    if len(profile.experience_items) > 0:
        score += 10
    if len(profile.preferred_industries) > 0:
        score += 5
    if len(profile.preferred_locations) > 0:
        score += 5
    if len(profile.target_roles) > 0 or len(profile.career_interests) > 0:
        score += 5
    return min(score, 100)


def update_profile_from_payload(
    db: Session, profile: Profile, payload: ProfileUpdateRequest
) -> Profile:
    scalar_fields = [
        "full_name",
        "email",
        "phone",
        "headline",
        "bio",
        "career_interests",
        "preferred_industries",
        "preferred_locations",
        "target_roles",
        "achievements",
    ]
    for field in scalar_fields:
        val = getattr(payload, field)
        if val is not None:
            setattr(profile, field, val)

    if payload.education_items is not None:
        profile.education_items.clear()
        db.flush()
        for item in payload.education_items:
            profile.education_items.append(
                Education(
                    institution=item.institution,
                    degree=item.degree,
                    field_of_study=item.field_of_study,
                    start_year=item.start_year,
                    end_year=item.end_year,
                    gpa_or_grade=item.gpa_or_grade,
                )
            )

    if payload.experience_items is not None:
        profile.experience_items.clear()
        db.flush()
        for item in payload.experience_items:
            profile.experience_items.append(
                Experience(
                    company=item.company,
                    role=item.role,
                    experience_type=item.experience_type,
                    duration=item.duration,
                    description=item.description,
                )
            )

    if payload.skill_items is not None:
        profile.skill_items.clear()
        db.flush()
        seen = set()
        for item in payload.skill_items:
            key = item.name.strip().lower()
            if key and key not in seen:
                seen.add(key)
                profile.skill_items.append(
                    Skill(
                        name=item.name.strip(),
                        category=item.category,
                        proficiency=item.proficiency,
                    )
                )

    if payload.project_items is not None:
        profile.project_items.clear()
        db.flush()
        for item in payload.project_items:
            profile.project_items.append(
                Project(
                    title=item.title,
                    description=item.description,
                    technologies=item.technologies,
                    link=item.link,
                )
            )

    db.flush()
    profile.completion_score = calculate_completion_score(profile)
    db.commit()
    db.refresh(profile)
    return profile
