from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(200), nullable=False)
    password_hash = Column(String(255), nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    email_verified = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    profile = relationship("Profile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="user", cascade="all, delete-orphan")
    campaigns = relationship("Campaign", back_populates="user", cascade="all, delete-orphan")
    email_drafts = relationship("EmailDraft", back_populates="user", cascade="all, delete-orphan")
    outreach_events = relationship("OutreachEvent", back_populates="user", cascade="all, delete-orphan")
    saved_contacts = relationship("SavedContact", back_populates="user", cascade="all, delete-orphan")
    saved_startups = relationship("SavedStartup", back_populates="user", cascade="all, delete-orphan")


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    full_name = Column(String(200), default="", nullable=False)
    email = Column(String(255), default="", nullable=False)
    phone = Column(String(50), default="", nullable=False)
    headline = Column(String(300), default="", nullable=False)
    bio = Column(Text, default="", nullable=False)
    career_interests = Column(JSON, default=list, nullable=False)
    preferred_industries = Column(JSON, default=list, nullable=False)
    preferred_locations = Column(JSON, default=list, nullable=False)
    target_roles = Column(JSON, default=list, nullable=False)
    achievements = Column(JSON, default=list, nullable=False)
    resume_filename = Column(String(255), default="", nullable=False)
    resume_raw_text = Column(Text, default="", nullable=False)
    completion_score = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="profile")
    education_items = relationship("Education", back_populates="profile", cascade="all, delete-orphan")
    experience_items = relationship("Experience", back_populates="profile", cascade="all, delete-orphan")
    skill_items = relationship("Skill", back_populates="profile", cascade="all, delete-orphan")
    project_items = relationship("Project", back_populates="profile", cascade="all, delete-orphan")


class Education(Base):
    __tablename__ = "education"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    institution = Column(String(255), nullable=False)
    degree = Column(String(200), default="", nullable=False)
    field_of_study = Column(String(200), default="", nullable=False)
    start_year = Column(String(20), default="", nullable=False)
    end_year = Column(String(20), default="", nullable=False)
    gpa_or_grade = Column(String(50), default="", nullable=False)

    profile = relationship("Profile", back_populates="education_items")


class Experience(Base):
    __tablename__ = "experience"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    company = Column(String(255), nullable=False)
    role = Column(String(200), default="", nullable=False)
    experience_type = Column(String(50), default="Internship", nullable=False)  # Full-time, Internship, Research
    duration = Column(String(100), default="", nullable=False)
    description = Column(Text, default="", nullable=False)

    profile = relationship("Profile", back_populates="experience_items")


class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False, index=True)
    category = Column(String(80), default="Technical", nullable=False)
    proficiency = Column(String(50), default="Intermediate", nullable=False)

    profile = relationship("Profile", back_populates="skill_items")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="", nullable=False)
    technologies = Column(JSON, default=list, nullable=False)
    link = Column(String(500), default="", nullable=False)

    profile = relationship("Profile", back_populates="project_items")


class Startup(Base):
    __tablename__ = "startups"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), unique=True, nullable=False, index=True)
    website = Column(String(500), default="", nullable=False)
    industry = Column(String(120), nullable=False, index=True)
    description = Column(Text, default="", nullable=False)
    headquarters = Column(String(160), default="", nullable=False, index=True)
    founded_year = Column(Integer, nullable=True)
    company_stage = Column(String(80), default="", nullable=False, index=True)
    technologies = Column(JSON, default=list, nullable=False)
    source_url = Column(String(500), default="", nullable=False)
    verification_status = Column(String(80), default="Verified Company", nullable=False)
    date_last_verified = Column(String(30), default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    contacts = relationship("Contact", back_populates="startup", cascade="all, delete-orphan")
    saved_by = relationship("SavedStartup", back_populates="startup", cascade="all, delete-orphan")


class Contact(Base):
    __tablename__ = "contacts"

    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, ForeignKey("startups.id", ondelete="CASCADE"), nullable=False, index=True)
    full_name = Column(String(200), nullable=False, index=True)
    designation = Column(String(200), default="", nullable=False)
    background = Column(Text, default="", nullable=False)
    public_email = Column(String(255), default="", nullable=False)
    email_type = Column(String(80), default="Not Publicly Listed", nullable=False)
    linkedin_url = Column(String(500), default="", nullable=False)
    verification_status = Column(String(80), default="Verified Founder", nullable=False)
    date_last_verified = Column(String(30), default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    startup = relationship("Startup", back_populates="contacts")
    sources = relationship("ContactSource", back_populates="contact", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="contact", cascade="all, delete-orphan")
    email_drafts = relationship("EmailDraft", back_populates="contact", cascade="all, delete-orphan")
    campaign_links = relationship("CampaignContact", back_populates="contact", cascade="all, delete-orphan")
    outreach_events = relationship("OutreachEvent", back_populates="contact", cascade="all, delete-orphan")
    saved_by = relationship("SavedContact", back_populates="contact", cascade="all, delete-orphan")


class ContactSource(Base):
    __tablename__ = "contact_sources"

    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    source_name = Column(String(150), default="Official Startup Website", nullable=False)
    source_url = Column(String(500), nullable=False)
    fact_type = Column(String(100), default="Founder & Company Record", nullable=False)
    verified_at = Column(String(30), default="", nullable=False)

    contact = relationship("Contact", back_populates="sources")


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (UniqueConstraint("user_id", "contact_id", name="uq_user_contact_match"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    score = Column(Float, default=0.0, nullable=False, index=True)
    breakdown = Column(JSON, default=dict, nullable=False)
    reasons = Column(JSON, default=list, nullable=False)
    shared_skills = Column(JSON, default=list, nullable=False)
    engine_mode = Column(String(80), default="hybrid-tfidf", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="matches")
    contact = relationship("Contact", back_populates="matches")


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    goal = Column(Text, default="", nullable=False)
    target_role = Column(String(160), default="", nullable=False)
    tone = Column(String(50), default="Professional", nullable=False)
    status = Column(String(50), default="Active", nullable=False)  # Active, Paused, Archived
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="campaigns")
    campaign_contacts = relationship("CampaignContact", back_populates="campaign", cascade="all, delete-orphan")
    email_drafts = relationship("EmailDraft", back_populates="campaign")


class CampaignContact(Base):
    __tablename__ = "campaign_contacts"
    __table_args__ = (UniqueConstraint("campaign_id", "contact_id", name="uq_campaign_contact"),)

    id = Column(Integer, primary_key=True, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    stage = Column(String(60), default="Added", nullable=False)
    added_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    campaign = relationship("Campaign", back_populates="campaign_contacts")
    contact = relationship("Contact", back_populates="campaign_links")


class EmailDraft(Base):
    __tablename__ = "email_drafts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True)
    tone = Column(String(50), default="Professional", nullable=False)
    subject = Column(String(300), nullable=False)
    body = Column(Text, nullable=False)
    personalization_facts = Column(JSON, default=dict, nullable=False)
    generation_mode = Column(String(80), default="deterministic-template", nullable=False)
    status = Column(String(50), default="Draft", nullable=False)  # Draft, Ready, Sent to Self, Sent
    test_sent_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="email_drafts")
    contact = relationship("Contact", back_populates="email_drafts")
    campaign = relationship("Campaign", back_populates="email_drafts")


class OutreachEvent(Base):
    __tablename__ = "outreach_events"
    __table_args__ = (UniqueConstraint("user_id", "contact_id", name="uq_user_contact_outreach"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True)
    draft_id = Column(Integer, ForeignKey("email_drafts.id", ondelete="SET NULL"), nullable=True)
    email_subject = Column(String(300), default="", nullable=False)
    status = Column(String(60), default="Not Contacted", nullable=False, index=True)
    follow_up_date = Column(Date, nullable=True)
    notes = Column(Text, default="", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    user = relationship("User", back_populates="outreach_events")
    contact = relationship("Contact", back_populates="outreach_events")


class SavedContact(Base):
    __tablename__ = "saved_contacts"
    __table_args__ = (UniqueConstraint("user_id", "contact_id", name="uq_user_saved_contact"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="saved_contacts")
    contact = relationship("Contact", back_populates="saved_by")


class SavedStartup(Base):
    __tablename__ = "saved_startups"
    __table_args__ = (UniqueConstraint("user_id", "startup_id", name="uq_user_saved_startup"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    startup_id = Column(Integer, ForeignKey("startups.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="saved_startups")
    startup = relationship("Startup", back_populates="saved_by")
