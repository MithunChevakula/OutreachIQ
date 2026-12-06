from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import get_user_saved_sets, serialize_match
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Contact, Match, Profile, User
from app.schemas.schemas import MatchOut, MatchRecalculateResponse
from app.services.matching_service import compute_matches_for_user

router = APIRouter(prefix="/matches", tags=["Matching Engine"])


@router.get("", response_model=List[MatchOut])
def list_matches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    matches = (
        db.query(Match)
        .options(
            joinedload(Match.contact).joinedload(Contact.startup),
            joinedload(Match.contact).joinedload(Contact.sources),
        )
        .filter(Match.user_id == current_user.id)
        .order_by(Match.score.desc())
        .all()
    )
    if not matches:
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
        matches = (
            db.query(Match)
            .options(
                joinedload(Match.contact).joinedload(Contact.startup),
                joinedload(Match.contact).joinedload(Contact.sources),
            )
            .filter(Match.user_id == current_user.id)
            .order_by(Match.score.desc())
            .all()
        )

    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return [serialize_match(m, saved_contacts) for m in matches]


@router.post("/recalculate", response_model=MatchRecalculateResponse)
def recalculate_matches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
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
    count, mode, top_score = compute_matches_for_user(db, current_user.id, profile)
    return MatchRecalculateResponse(
        matches_updated=count,
        engine_mode=mode,
        top_score=top_score,
    )
