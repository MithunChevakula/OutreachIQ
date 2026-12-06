from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import (
    get_user_match_map,
    get_user_saved_sets,
    serialize_contact,
)
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Contact, SavedContact, User
from app.schemas.schemas import ContactOut

router = APIRouter(prefix="/contacts", tags=["Contacts"])


@router.get("", response_model=List[ContactOut])
def list_contacts(
    q: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    saved_only: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contacts = (
        db.query(Contact)
        .options(joinedload(Contact.startup), joinedload(Contact.sources))
        .all()
    )
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)

    results: List[ContactOut] = []
    for c in contacts:
        if saved_only and c.id not in saved_contacts:
            continue
        if industry and industry.lower() != "all" and c.startup.industry.lower() != industry.lower():
            continue
        if location and location.lower() != "all" and location.lower() not in c.startup.headquarters.lower():
            continue
        if role and role.lower() not in c.designation.lower():
            continue
        if q:
            ql = q.lower().strip()
            haystack = f"{c.full_name} {c.designation} {c.background} {c.startup.name} {c.startup.industry} {' '.join(c.startup.technologies or [])}".lower()
            if ql not in haystack:
                continue
        results.append(serialize_contact(c, match_map.get(c.id), saved_contacts))

    results.sort(key=lambda item: item.match_score or 0.0, reverse=True)
    return results


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = (
        db.query(Contact)
        .options(joinedload(Contact.startup), joinedload(Contact.sources))
        .filter(Contact.id == contact_id)
        .first()
    )
    if not c:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return serialize_contact(c, match_map.get(c.id), saved_contacts)


@router.post("/{contact_id}/save")
def toggle_save_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = db.query(Contact).filter(Contact.id == contact_id).first()
    if not c:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")
    existing = (
        db.query(SavedContact)
        .filter(SavedContact.user_id == current_user.id, SavedContact.contact_id == contact_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"saved": False, "contact_id": contact_id}
    db.add(SavedContact(user_id=current_user.id, contact_id=contact_id))
    db.commit()
    return {"saved": True, "contact_id": contact_id}
