from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Education, Experience, Profile, Project, Skill, User
from app.schemas.schemas import (
    ProfileResponse,
    ProfileUpdateRequest,
    ResumeExtractResponse,
)
from app.services.matching_service import compute_matches_for_user
from app.services.profile_service import calculate_completion_score, update_profile_from_payload
from app.services.resume_service import extract_resume_structured

router = APIRouter(prefix="/profile", tags=["Profile & Resume"])


def _get_or_create_profile(db: Session, user: User) -> Profile:
    profile = (
        db.query(Profile)
        .options(
            joinedload(Profile.education_items),
            joinedload(Profile.experience_items),
            joinedload(Profile.skill_items),
            joinedload(Profile.project_items),
        )
        .filter(Profile.user_id == user.id)
        .first()
    )
    if not profile:
        profile = Profile(user_id=user.id, full_name=user.full_name, email=user.email)
        db.add(profile)
        db.flush()
        profile.completion_score = calculate_completion_score(profile)
        db.commit()
        db.refresh(profile)
    return profile


@router.get("", response_model=ProfileResponse)
def get_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    return ProfileResponse.model_validate(profile)


@router.put("", response_model=ProfileResponse)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _get_or_create_profile(db, current_user)
    updated = update_profile_from_payload(db, profile, payload)
    compute_matches_for_user(db, current_user.id, updated)
    return ProfileResponse.model_validate(updated)


@router.post("/resume", response_model=ResumeExtractResponse)
async def upload_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filename = file.filename or "resume.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF resumes (.pdf) are supported.",
        )
    if file.content_type and "pdf" not in file.content_type.lower() and file.content_type != "application/octet-stream":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file content type. Please upload a PDF file.",
        )

    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(pdf_bytes) > settings.max_resume_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Resume exceeds the {settings.MAX_RESUME_SIZE_MB} MB limit.",
        )

    try:
        raw_text, method, extracted = extract_resume_structured(pdf_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    profile = _get_or_create_profile(db, current_user)
    profile.resume_filename = filename[:250]
    profile.resume_raw_text = raw_text[:20000]

    if extracted.get("full_name") and not profile.full_name:
        profile.full_name = extracted["full_name"]
    if extracted.get("phone") and not profile.phone:
        profile.phone = extracted["phone"]

    # Populate extracted structured records so user can review & refine
    if extracted.get("education_items"):
        profile.education_items.clear()
        db.flush()
        for ed in extracted["education_items"]:
            profile.education_items.append(
                Education(
                    institution=ed.get("institution", "")[:255],
                    degree=ed.get("degree", "")[:200],
                    field_of_study=ed.get("field_of_study", "")[:200],
                    start_year=str(ed.get("start_year", ""))[:20],
                    end_year=str(ed.get("end_year", ""))[:20],
                    gpa_or_grade=str(ed.get("gpa_or_grade", ""))[:50],
                )
            )

    if extracted.get("experience_items"):
        profile.experience_items.clear()
        db.flush()
        for exp in extracted["experience_items"]:
            profile.experience_items.append(
                Experience(
                    company=exp.get("company", "")[:255],
                    role=exp.get("role", "")[:200],
                    experience_type=exp.get("experience_type", "Internship")[:50],
                    duration=exp.get("duration", "")[:100],
                    description=exp.get("description", ""),
                )
            )

    if extracted.get("skill_items"):
        profile.skill_items.clear()
        db.flush()
        seen = set()
        for sk in extracted["skill_items"]:
            name = sk.get("name", "").strip()
            if name and name.lower() not in seen:
                seen.add(name.lower())
                profile.skill_items.append(
                    Skill(
                        name=name[:120],
                        category=sk.get("category", "Technical")[:80],
                        proficiency=sk.get("proficiency", "Proficient")[:50],
                    )
                )

    if extracted.get("project_items"):
        profile.project_items.clear()
        db.flush()
        for pr in extracted["project_items"]:
            profile.project_items.append(
                Project(
                    title=pr.get("title", "")[:255],
                    description=pr.get("description", ""),
                    technologies=pr.get("technologies", []),
                    link=pr.get("link", "")[:500],
                )
            )

    if extracted.get("achievements"):
        profile.achievements = extracted["achievements"]

    if extracted.get("suggested_industries") and not profile.preferred_industries:
        profile.preferred_industries = extracted["suggested_industries"]

    db.flush()
    profile.completion_score = calculate_completion_score(profile)
    db.commit()
    db.refresh(profile)

    compute_matches_for_user(db, current_user.id, profile)

    return ResumeExtractResponse(
        filename=filename,
        extraction_method=method,
        raw_text_preview=raw_text[:1200],
        extracted=extracted,
        profile=ProfileResponse.model_validate(profile),
    )
