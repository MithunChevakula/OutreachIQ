from collections import Counter
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.api.serializers import get_user_saved_sets, serialize_match
from app.core.config import settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import (
    Campaign,
    Contact,
    EmailDraft,
    Match,
    OutreachEvent,
    Profile,
    SavedContact,
    SavedStartup,
    Startup,
    User,
)
from app.schemas.schemas import DashboardStatsOut
from app.services.email_service import check_ollama_available

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStatsOut)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    total_startups = db.query(Startup).count()
    total_contacts = db.query(Contact).count()
    saved_contacts_count = db.query(SavedContact).filter(SavedContact.user_id == current_user.id).count()
    saved_startups_count = db.query(SavedStartup).filter(SavedStartup.user_id == current_user.id).count()
    generated_drafts = db.query(EmailDraft).filter(EmailDraft.user_id == current_user.id).count()
    test_emails_sent = (
        db.query(EmailDraft)
        .filter(EmailDraft.user_id == current_user.id, EmailDraft.status == "Sent to Self")
        .count()
    )
    events = db.query(OutreachEvent).filter(OutreachEvent.user_id == current_user.id).all()
    replies_recorded = sum(1 for e in events if e.status == "Replied")
    follow_ups_pending = sum(1 for e in events if e.status == "Follow-up Required")
    active_campaigns = (
        db.query(Campaign)
        .filter(Campaign.user_id == current_user.id, Campaign.status == "Active")
        .count()
    )

    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    profile_completion = profile.completion_score if profile else 0

    status_counts = Counter(e.status for e in events)
    status_order = [
        "Not Contacted",
        "Draft",
        "Ready",
        "Sent to Self",
        "Sent",
        "Replied",
        "Follow-up Required",
        "Archived",
    ]
    status_breakdown = [
        {"status": st, "count": status_counts.get(st, 0)}
        for st in status_order
        if status_counts.get(st, 0) > 0
    ]
    if not status_breakdown:
        status_breakdown = [{"status": "Draft", "count": 0}, {"status": "Sent to Self", "count": 0}]

    startups = db.query(Startup).all()
    ind_counts = Counter(s.industry for s in startups)
    industry_breakdown = [
        {"industry": ind, "count": cnt}
        for ind, cnt in ind_counts.most_common(8)
    ]

    top_match_rows = (
        db.query(Match)
        .options(
            joinedload(Match.contact).joinedload(Contact.startup),
            joinedload(Match.contact).joinedload(Contact.sources),
        )
        .filter(Match.user_id == current_user.id)
        .order_by(Match.score.desc())
        .limit(5)
        .all()
    )
    saved_contact_ids, _ = get_user_saved_sets(db, current_user.id)
    top_matches = [serialize_match(m, saved_contact_ids) for m in top_match_rows]

    return DashboardStatsOut(
        total_startups=total_startups,
        total_contacts=total_contacts,
        saved_contacts=saved_contacts_count,
        saved_startups=saved_startups_count,
        generated_drafts=generated_drafts,
        test_emails_sent=test_emails_sent,
        replies_recorded=replies_recorded,
        follow_ups_pending=follow_ups_pending,
        active_campaigns=active_campaigns,
        profile_completion=profile_completion,
        status_breakdown=status_breakdown,
        industry_breakdown=industry_breakdown,
        top_matches=top_matches,
        ollama_available=check_ollama_available(),
        embeddings_enabled=settings.ENABLE_EMBEDDINGS,
        smtp_configured=bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD),
    )
