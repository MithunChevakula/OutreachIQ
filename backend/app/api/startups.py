from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import (
    get_user_match_map,
    get_user_saved_sets,
    serialize_startup,
)
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Contact, Profile, SavedStartup, Startup, User
from app.schemas.schemas import StartupImportResult, StartupOut
from app.services.matching_service import compute_matches_for_user
from app.services.seed_service import import_startups_from_csv_text

router = APIRouter(prefix="/startups", tags=["Startups"])


@router.get("", response_model=List[StartupOut])
def list_startups(
    q: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    stage: Optional[str] = Query(None),
    technology: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    saved_only: bool = Query(False),
    sort: str = Query("relevance"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    startups = (
        db.query(Startup)
        .options(joinedload(Startup.contacts).joinedload(Contact.sources))
        .all()
    )
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, saved_startups = get_user_saved_sets(db, current_user.id)

    results: List[StartupOut] = []
    for st in startups:
        if saved_only and st.id not in saved_startups:
            continue
        if industry and industry.lower() != "all" and st.industry.lower() != industry.lower():
            continue
        if location and location.lower() != "all" and location.lower() not in st.headquarters.lower():
            continue
        if stage and stage.lower() != "all" and st.company_stage.lower() != stage.lower():
            continue
        if technology:
            tech_q = technology.lower().strip()
            if not any(tech_q in t.lower() for t in (st.technologies or [])):
                continue
        if role:
            role_q = role.lower().strip()
            if not any(role_q in c.designation.lower() for c in (st.contacts or [])):
                continue
        if q:
            ql = q.lower().strip()
            haystack = " ".join(
                [
                    st.name,
                    st.industry,
                    st.description,
                    st.headquarters,
                    " ".join(st.technologies or []),
                    " ".join(f"{c.full_name} {c.designation}" for c in (st.contacts or [])),
                ]
            ).lower()
            if ql not in haystack:
                continue

        results.append(serialize_startup(st, match_map, saved_contacts, saved_startups))

    if sort == "name":
        results.sort(key=lambda s: s.name.lower())
    elif sort == "newest":
        results.sort(key=lambda s: s.founded_year or 0, reverse=True)
    else:
        results.sort(key=lambda s: s.best_match_score or 0.0, reverse=True)

    return results


@router.get("/{startup_id}", response_model=StartupOut)
def get_startup(
    startup_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    st = (
        db.query(Startup)
        .options(joinedload(Startup.contacts).joinedload(Contact.sources))
        .filter(Startup.id == startup_id)
        .first()
    )
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Startup not found.")
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, saved_startups = get_user_saved_sets(db, current_user.id)
    return serialize_startup(st, match_map, saved_contacts, saved_startups)


@router.post("/{startup_id}/save")
def toggle_save_startup(
    startup_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    st = db.query(Startup).filter(Startup.id == startup_id).first()
    if not st:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Startup not found.")
    existing = (
        db.query(SavedStartup)
        .filter(SavedStartup.user_id == current_user.id, SavedStartup.startup_id == startup_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"saved": False, "startup_id": startup_id}
    db.add(SavedStartup(user_id=current_user.id, startup_id=startup_id))
    db.commit()
    return {"saved": True, "startup_id": startup_id}


@router.post("/import", response_model=StartupImportResult)
async def import_startups_csv(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filename = file.filename or "startups.csv"
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .csv file.",
        )
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="CSV file exceeds 5 MB limit.",
        )
    try:
        csv_text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV must be UTF-8 encoded.",
        ) from exc

    added, updated, contacts_added, skipped, errors = import_startups_from_csv_text(db, csv_text)
    profile = (
        db.query(Profile)
        .options(
            joinedload(Profile.education_items),
            joinedload(Profile.experience_items),
            joinedload(Profile.skill_items),
            joinedload(Profile.project_items),
        )
        .filter(Profile.user_id == current_user.id)
        .first()
    )
    compute_matches_for_user(db, current_user.id, profile)
    return StartupImportResult(
        startups_added=added,
        startups_updated=updated,
        contacts_added=contacts_added,
        rows_skipped=skipped,
        errors=errors[:10],
    )
