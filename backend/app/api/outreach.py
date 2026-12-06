from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import (
    get_user_match_map,
    get_user_saved_sets,
    serialize_outreach_event,
)
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Campaign, Contact, OutreachEvent, User
from app.schemas.schemas import OutreachEventOut, OutreachEventUpdateRequest

router = APIRouter(prefix="/outreach", tags=["Outreach Tracker"])


@router.get("", response_model=List[OutreachEventOut])
def list_outreach(
    status_filter: Optional[str] = Query(None, alias="status"),
    campaign_id: Optional[int] = Query(None),
    q: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(OutreachEvent)
        .options(joinedload(OutreachEvent.contact).joinedload(Contact.startup), joinedload(OutreachEvent.contact).joinedload(Contact.sources))
        .filter(OutreachEvent.user_id == current_user.id)
    )
    if status_filter and status_filter != "All":
        query = query.filter(OutreachEvent.status == status_filter)
    if campaign_id is not None:
        query = query.filter(OutreachEvent.campaign_id == campaign_id)

    events = query.order_by(OutreachEvent.updated_at.desc()).all()
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    campaign_names = {
        c.id: c.name
        for c in db.query(Campaign).filter(Campaign.user_id == current_user.id).all()
    }

    results: List[OutreachEventOut] = []
    for ev in events:
        if not ev.contact:
            continue
        if q:
            ql = q.lower().strip()
            haystack = f"{ev.contact.full_name} {ev.contact.startup.name} {ev.email_subject} {ev.notes}".lower()
            if ql not in haystack:
                continue
        results.append(serialize_outreach_event(ev, match_map, saved_contacts, campaign_names))
    return results


@router.post("/track/{contact_id}", response_model=OutreachEventOut)
def ensure_tracking_for_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(Contact)
        .options(joinedload(Contact.startup), joinedload(Contact.sources))
        .filter(Contact.id == contact_id)
        .first()
    )
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")

    ev = (
        db.query(OutreachEvent)
        .filter(OutreachEvent.user_id == current_user.id, OutreachEvent.contact_id == contact_id)
        .first()
    )
    if not ev:
        ev = OutreachEvent(
            user_id=current_user.id,
            contact_id=contact_id,
            status="Not Contacted",
        )
        db.add(ev)
        db.commit()
        db.refresh(ev)

    ev = (
        db.query(OutreachEvent)
        .options(joinedload(OutreachEvent.contact).joinedload(Contact.startup), joinedload(OutreachEvent.contact).joinedload(Contact.sources))
        .filter(OutreachEvent.id == ev.id)
        .first()
    )
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    campaign_names = {
        c.id: c.name
        for c in db.query(Campaign).filter(Campaign.user_id == current_user.id).all()
    }
    return serialize_outreach_event(ev, match_map, saved_contacts, campaign_names)


@router.put("/{outreach_id}", response_model=OutreachEventOut)
def update_outreach(
    outreach_id: int,
    payload: OutreachEventUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ev = (
        db.query(OutreachEvent)
        .options(joinedload(OutreachEvent.contact).joinedload(Contact.startup), joinedload(OutreachEvent.contact).joinedload(Contact.sources))
        .filter(OutreachEvent.id == outreach_id, OutreachEvent.user_id == current_user.id)
        .first()
    )
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Outreach record not found.")

    if payload.status is not None:
        ev.status = payload.status
    if payload.follow_up_date is not None:
        ev.follow_up_date = payload.follow_up_date
    if payload.notes is not None:
        ev.notes = payload.notes
    if payload.email_subject is not None:
        ev.email_subject = payload.email_subject
    if payload.campaign_id is not None:
        ev.campaign_id = payload.campaign_id

    db.commit()
    db.refresh(ev)

    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    campaign_names = {
        c.id: c.name
        for c in db.query(Campaign).filter(Campaign.user_id == current_user.id).all()
    }
    return serialize_outreach_event(ev, match_map, saved_contacts, campaign_names)
