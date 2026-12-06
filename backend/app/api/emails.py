from datetime import datetime, timezone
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
from app.models.models import (
    Campaign,
    CampaignContact,
    Contact,
    EmailDraft,
    Match,
    OutreachEvent,
    Profile,
    User,
)
from app.schemas.schemas import (
    EmailDraftOut,
    EmailDraftUpdateRequest,
    EmailGenerateRequest,
    TestSendResponse,
)
from app.services.email_service import generate_cold_email, send_safe_test_email

router = APIRouter(prefix="/emails", tags=["Cold Email Generator & Drafts"])


def _serialize_draft(
    draft: EmailDraft,
    match_map: dict,
    saved_contacts: set,
) -> EmailDraftOut:
    contact_out = (
        serialize_contact(draft.contact, match_map.get(draft.contact_id), saved_contacts)
        if draft.contact
        else None
    )
    return EmailDraftOut(
        id=draft.id,
        user_id=draft.user_id,
        contact_id=draft.contact_id,
        campaign_id=draft.campaign_id,
        tone=draft.tone,
        subject=draft.subject,
        body=draft.body,
        personalization_facts=draft.personalization_facts or {},
        generation_mode=draft.generation_mode,
        status=draft.status,
        test_sent_at=draft.test_sent_at,
        created_at=draft.created_at,
        updated_at=draft.updated_at,
        contact=contact_out,
    )


def _sync_outreach_for_draft(db: Session, user_id: int, draft: EmailDraft) -> None:
    event = (
        db.query(OutreachEvent)
        .filter(OutreachEvent.user_id == user_id, OutreachEvent.contact_id == draft.contact_id)
        .first()
    )
    if event:
        event.draft_id = draft.id
        event.email_subject = draft.subject
        if draft.campaign_id:
            event.campaign_id = draft.campaign_id
        if event.status in {"Not Contacted", "Draft", "Ready", "Sent to Self"}:
            event.status = draft.status
    else:
        db.add(
            OutreachEvent(
                user_id=user_id,
                contact_id=draft.contact_id,
                campaign_id=draft.campaign_id,
                draft_id=draft.id,
                email_subject=draft.subject,
                status=draft.status,
            )
        )


@router.post("/generate", response_model=EmailDraftOut, status_code=status.HTTP_201_CREATED)
def generate_email(
    payload: EmailGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(Contact)
        .options(joinedload(Contact.startup), joinedload(Contact.sources))
        .filter(Contact.id == payload.contact_id)
        .first()
    )
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")

    if payload.campaign_id is not None:
        campaign = (
            db.query(Campaign)
            .filter(Campaign.id == payload.campaign_id, Campaign.user_id == current_user.id)
            .first()
        )
        if not campaign:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")
        link = (
            db.query(CampaignContact)
            .filter(
                CampaignContact.campaign_id == campaign.id,
                CampaignContact.contact_id == contact.id,
            )
            .first()
        )
        if not link:
            db.add(CampaignContact(campaign_id=campaign.id, contact_id=contact.id, stage="Drafted"))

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
    match = (
        db.query(Match)
        .filter(Match.user_id == current_user.id, Match.contact_id == contact.id)
        .first()
    )

    subject, body, facts_summary, mode = generate_cold_email(
        user=current_user,
        profile=profile,
        contact=contact,
        match=match,
        tone=payload.tone,
        custom_angle=payload.custom_angle,
    )

    draft = EmailDraft(
        user_id=current_user.id,
        contact_id=contact.id,
        campaign_id=payload.campaign_id,
        tone=payload.tone,
        subject=subject,
        body=body,
        personalization_facts=facts_summary,
        generation_mode=mode,
        status="Draft",
    )
    db.add(draft)
    db.flush()
    _sync_outreach_for_draft(db, current_user.id, draft)
    db.commit()
    db.refresh(draft)

    draft = (
        db.query(EmailDraft)
        .options(joinedload(EmailDraft.contact).joinedload(Contact.startup), joinedload(EmailDraft.contact).joinedload(Contact.sources))
        .filter(EmailDraft.id == draft.id)
        .first()
    )
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return _serialize_draft(draft, match_map, saved_contacts)


@router.get("", response_model=List[EmailDraftOut])
def list_drafts(
    contact_id: Optional[int] = Query(None),
    campaign_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(EmailDraft)
        .options(joinedload(EmailDraft.contact).joinedload(Contact.startup), joinedload(EmailDraft.contact).joinedload(Contact.sources))
        .filter(EmailDraft.user_id == current_user.id)
    )
    if contact_id is not None:
        query = query.filter(EmailDraft.contact_id == contact_id)
    if campaign_id is not None:
        query = query.filter(EmailDraft.campaign_id == campaign_id)
    drafts = query.order_by(EmailDraft.updated_at.desc()).all()

    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return [_serialize_draft(d, match_map, saved_contacts) for d in drafts]


@router.put("/{draft_id}", response_model=EmailDraftOut)
def update_draft(
    draft_id: int,
    payload: EmailDraftUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    draft = (
        db.query(EmailDraft)
        .options(joinedload(EmailDraft.contact).joinedload(Contact.startup), joinedload(EmailDraft.contact).joinedload(Contact.sources))
        .filter(EmailDraft.id == draft_id, EmailDraft.user_id == current_user.id)
        .first()
    )
    if not draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")

    if payload.subject is not None:
        draft.subject = payload.subject.strip()
    if payload.body is not None:
        draft.body = payload.body.strip()
        facts = dict(draft.personalization_facts or {})
        facts["word_count"] = len(draft.body.split())
        draft.personalization_facts = facts
    if payload.tone is not None:
        draft.tone = payload.tone
    if payload.status is not None:
        draft.status = payload.status
    if payload.campaign_id is not None:
        draft.campaign_id = payload.campaign_id

    _sync_outreach_for_draft(db, current_user.id, draft)
    db.commit()
    db.refresh(draft)

    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return _serialize_draft(draft, match_map, saved_contacts)


@router.delete("/{draft_id}")
def delete_draft(
    draft_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    draft = (
        db.query(EmailDraft)
        .filter(EmailDraft.id == draft_id, EmailDraft.user_id == current_user.id)
        .first()
    )
    if not draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")
    db.delete(draft)
    db.commit()
    return {"deleted": True, "id": draft_id}


@router.post("/{draft_id}/test-send", response_model=TestSendResponse)
def test_send_draft(
    draft_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    draft = (
        db.query(EmailDraft)
        .options(joinedload(EmailDraft.contact).joinedload(Contact.startup), joinedload(EmailDraft.contact).joinedload(Contact.sources))
        .filter(EmailDraft.id == draft_id, EmailDraft.user_id == current_user.id)
        .first()
    )
    if not draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found.")
    if not current_user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account email must be verified before test sending.",
        )

    delivered_via, safety_note, eml_content = send_safe_test_email(
        authenticated_user_email=current_user.email,
        subject=draft.subject,
        body=draft.body,
        target_contact_name=draft.contact.full_name,
        target_startup_name=draft.contact.startup.name,
    )

    draft.status = "Sent to Self"
    draft.test_sent_at = datetime.now(timezone.utc)
    _sync_outreach_for_draft(db, current_user.id, draft)
    db.commit()
    db.refresh(draft)

    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)

    return TestSendResponse(
        draft_id=draft.id,
        delivered_via=delivered_via,
        recipient_email=current_user.email,
        safety_note=safety_note,
        eml_content=eml_content,
        draft=_serialize_draft(draft, match_map, saved_contacts),
    )
