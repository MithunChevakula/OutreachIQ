from typing import Dict, Optional, Set
from sqlalchemy.orm import Session

from app.models.models import (
    Campaign,
    Contact,
    Match,
    OutreachEvent,
    SavedContact,
    SavedStartup,
    Startup,
)
from app.schemas.schemas import (
    CampaignContactOut,
    CampaignOut,
    ContactOut,
    ContactSourceOut,
    MatchOut,
    OutreachEventOut,
    StartupOut,
    StartupSummaryOut,
)


def get_user_match_map(db: Session, user_id: int) -> Dict[int, Match]:
    rows = db.query(Match).filter(Match.user_id == user_id).all()
    return {m.contact_id: m for m in rows}


def get_user_saved_sets(db: Session, user_id: int) -> tuple[Set[int], Set[int]]:
    saved_c = {r.contact_id for r in db.query(SavedContact.contact_id).filter(SavedContact.user_id == user_id).all()}
    saved_s = {r.startup_id for r in db.query(SavedStartup.startup_id).filter(SavedStartup.user_id == user_id).all()}
    return saved_c, saved_s


def serialize_contact(
    contact: Contact,
    match: Optional[Match] = None,
    saved_contact_ids: Optional[Set[int]] = None,
) -> ContactOut:
    return ContactOut(
        id=contact.id,
        startup_id=contact.startup_id,
        full_name=contact.full_name,
        designation=contact.designation,
        background=contact.background,
        public_email=contact.public_email,
        email_type=contact.email_type,
        linkedin_url=contact.linkedin_url,
        verification_status=contact.verification_status,
        date_last_verified=contact.date_last_verified,
        startup=StartupSummaryOut.model_validate(contact.startup),
        sources=[ContactSourceOut.model_validate(s) for s in (contact.sources or [])],
        match_score=match.score if match else None,
        match_reasons=match.reasons if match else [],
        match_breakdown=match.breakdown if match else {},
        is_saved=(contact.id in saved_contact_ids) if saved_contact_ids is not None else False,
    )


def serialize_startup(
    startup: Startup,
    match_map: Dict[int, Match],
    saved_contact_ids: Set[int],
    saved_startup_ids: Set[int],
) -> StartupOut:
    contacts_out = [
        serialize_contact(c, match_map.get(c.id), saved_contact_ids)
        for c in (startup.contacts or [])
    ]
    contacts_out.sort(key=lambda c: c.match_score or 0.0, reverse=True)
    best = contacts_out[0] if contacts_out else None
    return StartupOut(
        id=startup.id,
        name=startup.name,
        website=startup.website,
        industry=startup.industry,
        description=startup.description,
        headquarters=startup.headquarters,
        founded_year=startup.founded_year,
        company_stage=startup.company_stage,
        technologies=startup.technologies or [],
        source_url=startup.source_url,
        verification_status=startup.verification_status,
        date_last_verified=startup.date_last_verified,
        contacts=contacts_out,
        best_match_score=best.match_score if best else None,
        best_match_reasons=best.match_reasons if best else [],
        is_saved=startup.id in saved_startup_ids,
    )


def serialize_match(match: Match, saved_contact_ids: Set[int]) -> MatchOut:
    return MatchOut(
        id=match.id,
        contact_id=match.contact_id,
        score=match.score,
        breakdown=match.breakdown or {},
        reasons=match.reasons or [],
        shared_skills=match.shared_skills or [],
        engine_mode=match.engine_mode,
        updated_at=match.updated_at,
        contact=serialize_contact(match.contact, match, saved_contact_ids),
    )


def serialize_campaign(
    campaign: Campaign,
    match_map: Dict[int, Match],
    saved_contact_ids: Set[int],
) -> CampaignOut:
    cc_out = [
        CampaignContactOut(
            id=cc.id,
            contact_id=cc.contact_id,
            stage=cc.stage,
            added_at=cc.added_at,
            contact=serialize_contact(cc.contact, match_map.get(cc.contact_id), saved_contact_ids),
        )
        for cc in (campaign.campaign_contacts or [])
        if cc.contact is not None
    ]
    return CampaignOut(
        id=campaign.id,
        name=campaign.name,
        goal=campaign.goal,
        target_role=campaign.target_role,
        tone=campaign.tone,
        status=campaign.status,
        created_at=campaign.created_at,
        updated_at=campaign.updated_at,
        contacts=cc_out,
        draft_count=len(campaign.email_drafts or []),
    )


def serialize_outreach_event(
    event: OutreachEvent,
    match_map: Dict[int, Match],
    saved_contact_ids: Set[int],
    campaign_names: Dict[int, str],
) -> OutreachEventOut:
    return OutreachEventOut(
        id=event.id,
        contact_id=event.contact_id,
        campaign_id=event.campaign_id,
        draft_id=event.draft_id,
        email_subject=event.email_subject,
        status=event.status,
        follow_up_date=event.follow_up_date,
        notes=event.notes,
        created_at=event.created_at,
        updated_at=event.updated_at,
        contact=serialize_contact(event.contact, match_map.get(event.contact_id), saved_contact_ids),
        campaign_name=campaign_names.get(event.campaign_id, "") if event.campaign_id else "",
    )
