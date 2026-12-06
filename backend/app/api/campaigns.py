from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import (
    get_user_match_map,
    get_user_saved_sets,
    serialize_campaign,
)
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Campaign, CampaignContact, Contact, User
from app.schemas.schemas import (
    CampaignCreateRequest,
    CampaignOut,
    CampaignUpdateRequest,
)

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])


def _load_campaign(db: Session, campaign_id: int, user_id: int) -> Campaign:
    campaign = (
        db.query(Campaign)
        .options(
            joinedload(Campaign.campaign_contacts).joinedload(CampaignContact.contact).joinedload(Contact.startup),
            joinedload(Campaign.campaign_contacts).joinedload(CampaignContact.contact).joinedload(Contact.sources),
            joinedload(Campaign.email_drafts),
        )
        .filter(Campaign.id == campaign_id, Campaign.user_id == user_id)
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")
    return campaign


@router.get("", response_model=List[CampaignOut])
def list_campaigns(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    campaigns = (
        db.query(Campaign)
        .options(
            joinedload(Campaign.campaign_contacts).joinedload(CampaignContact.contact).joinedload(Contact.startup),
            joinedload(Campaign.campaign_contacts).joinedload(CampaignContact.contact).joinedload(Contact.sources),
            joinedload(Campaign.email_drafts),
        )
        .filter(Campaign.user_id == current_user.id)
        .order_by(Campaign.updated_at.desc())
        .all()
    )
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return [serialize_campaign(c, match_map, saved_contacts) for c in campaigns]


@router.post("", response_model=CampaignOut, status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CampaignCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    campaign = Campaign(
        user_id=current_user.id,
        name=payload.name.strip(),
        goal=payload.goal.strip(),
        target_role=payload.target_role.strip(),
        tone=payload.tone,
        status="Active",
    )
    db.add(campaign)
    db.flush()

    for cid in dict.fromkeys(payload.contact_ids):
        if db.query(Contact.id).filter(Contact.id == cid).first():
            db.add(CampaignContact(campaign_id=campaign.id, contact_id=cid, stage="Added"))

    db.commit()
    loaded = _load_campaign(db, campaign.id, current_user.id)
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return serialize_campaign(loaded, match_map, saved_contacts)


@router.put("/{campaign_id}", response_model=CampaignOut)
def update_campaign(
    campaign_id: int,
    payload: CampaignUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    campaign = _load_campaign(db, campaign_id, current_user.id)

    if payload.name is not None:
        campaign.name = payload.name.strip()
    if payload.goal is not None:
        campaign.goal = payload.goal.strip()
    if payload.target_role is not None:
        campaign.target_role = payload.target_role.strip()
    if payload.tone is not None:
        campaign.tone = payload.tone
    if payload.status is not None:
        campaign.status = payload.status

    if payload.add_contact_ids:
        existing_ids = {cc.contact_id for cc in campaign.campaign_contacts}
        for cid in payload.add_contact_ids:
            if cid not in existing_ids and db.query(Contact.id).filter(Contact.id == cid).first():
                db.add(CampaignContact(campaign_id=campaign.id, contact_id=cid, stage="Added"))

    if payload.remove_contact_id is not None:
        link = (
            db.query(CampaignContact)
            .filter(
                CampaignContact.campaign_id == campaign.id,
                CampaignContact.contact_id == payload.remove_contact_id,
            )
            .first()
        )
        if link:
            db.delete(link)

    db.commit()
    loaded = _load_campaign(db, campaign.id, current_user.id)
    match_map = get_user_match_map(db, current_user.id)
    saved_contacts, _ = get_user_saved_sets(db, current_user.id)
    return serialize_campaign(loaded, match_map, saved_contacts)


@router.delete("/{campaign_id}")
def delete_campaign(
    campaign_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    campaign = (
        db.query(Campaign)
        .filter(Campaign.id == campaign_id, Campaign.user_id == current_user.id)
        .first()
    )
    if not campaign:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")
    db.delete(campaign)
    db.commit()
    return {"deleted": True, "id": campaign_id}
