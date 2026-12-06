from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


# ---------- Auth ----------
class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    is_demo: bool
    email_verified: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


# ---------- Profile ----------
class EducationItem(BaseModel):
    id: Optional[int] = None
    institution: str = Field(..., min_length=1, max_length=255)
    degree: str = ""
    field_of_study: str = ""
    start_year: str = ""
    end_year: str = ""
    gpa_or_grade: str = ""

    model_config = {"from_attributes": True}


class ExperienceItem(BaseModel):
    id: Optional[int] = None
    company: str = Field(..., min_length=1, max_length=255)
    role: str = ""
    experience_type: str = "Internship"
    duration: str = ""
    description: str = ""

    model_config = {"from_attributes": True}


class SkillItem(BaseModel):
    id: Optional[int] = None
    name: str = Field(..., min_length=1, max_length=120)
    category: str = "Technical"
    proficiency: str = "Intermediate"

    model_config = {"from_attributes": True}


class ProjectItem(BaseModel):
    id: Optional[int] = None
    title: str = Field(..., min_length=1, max_length=255)
    description: str = ""
    technologies: List[str] = Field(default_factory=list)
    link: str = ""

    model_config = {"from_attributes": True}


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    career_interests: Optional[List[str]] = None
    preferred_industries: Optional[List[str]] = None
    preferred_locations: Optional[List[str]] = None
    target_roles: Optional[List[str]] = None
    achievements: Optional[List[str]] = None
    education_items: Optional[List[EducationItem]] = None
    experience_items: Optional[List[ExperienceItem]] = None
    skill_items: Optional[List[SkillItem]] = None
    project_items: Optional[List[ProjectItem]] = None


class ProfileResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    phone: str
    headline: str
    bio: str
    career_interests: List[str]
    preferred_industries: List[str]
    preferred_locations: List[str]
    target_roles: List[str]
    achievements: List[str]
    resume_filename: str
    completion_score: int
    education_items: List[EducationItem]
    experience_items: List[ExperienceItem]
    skill_items: List[SkillItem]
    project_items: List[ProjectItem]
    updated_at: datetime

    model_config = {"from_attributes": True}


class ResumeExtractResponse(BaseModel):
    filename: str
    extraction_method: str
    raw_text_preview: str
    extracted: Dict[str, Any]
    profile: ProfileResponse


# ---------- Startups & Contacts ----------
class ContactSourceOut(BaseModel):
    id: int
    source_name: str
    source_url: str
    fact_type: str
    verified_at: str

    model_config = {"from_attributes": True}


class StartupSummaryOut(BaseModel):
    id: int
    name: str
    website: str
    industry: str
    description: str
    headquarters: str
    founded_year: Optional[int]
    company_stage: str
    technologies: List[str]
    source_url: str
    verification_status: str
    date_last_verified: str

    model_config = {"from_attributes": True}


class ContactOut(BaseModel):
    id: int
    startup_id: int
    full_name: str
    designation: str
    background: str
    public_email: str
    email_type: str
    linkedin_url: str
    verification_status: str
    date_last_verified: str
    startup: StartupSummaryOut
    sources: List[ContactSourceOut] = Field(default_factory=list)
    match_score: Optional[float] = None
    match_reasons: List[str] = Field(default_factory=list)
    match_breakdown: Dict[str, Any] = Field(default_factory=dict)
    is_saved: bool = False

    model_config = {"from_attributes": True}


class StartupOut(StartupSummaryOut):
    contacts: List[ContactOut] = Field(default_factory=list)
    best_match_score: Optional[float] = None
    best_match_reasons: List[str] = Field(default_factory=list)
    is_saved: bool = False


class StartupImportResult(BaseModel):
    startups_added: int
    startups_updated: int
    contacts_added: int
    rows_skipped: int
    errors: List[str] = Field(default_factory=list)


# ---------- Matching ----------
class MatchOut(BaseModel):
    id: int
    contact_id: int
    score: float
    breakdown: Dict[str, Any]
    reasons: List[str]
    shared_skills: List[str]
    engine_mode: str
    updated_at: datetime
    contact: ContactOut

    model_config = {"from_attributes": True}


class MatchRecalculateResponse(BaseModel):
    matches_updated: int
    engine_mode: str
    top_score: float


# ---------- Email Drafts ----------
class EmailGenerateRequest(BaseModel):
    contact_id: int
    campaign_id: Optional[int] = None
    tone: str = Field("Professional", pattern="^(Professional|Friendly|Concise|Technical)$")
    custom_angle: str = ""


class EmailDraftUpdateRequest(BaseModel):
    subject: Optional[str] = Field(None, min_length=1, max_length=300)
    body: Optional[str] = Field(None, min_length=1)
    tone: Optional[str] = Field(None, pattern="^(Professional|Friendly|Concise|Technical)$")
    status: Optional[str] = Field(None, pattern="^(Draft|Ready|Sent to Self|Sent)$")
    campaign_id: Optional[int] = None


class EmailDraftOut(BaseModel):
    id: int
    user_id: int
    contact_id: int
    campaign_id: Optional[int]
    tone: str
    subject: str
    body: str
    personalization_facts: Dict[str, Any]
    generation_mode: str
    status: str
    test_sent_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime
    contact: Optional[ContactOut] = None

    model_config = {"from_attributes": True}


class TestSendResponse(BaseModel):
    draft_id: int
    delivered_via: str
    recipient_email: str
    safety_note: str
    eml_content: str
    draft: EmailDraftOut


# ---------- Campaigns ----------
class CampaignCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    goal: str = ""
    target_role: str = ""
    tone: str = Field("Professional", pattern="^(Professional|Friendly|Concise|Technical)$")
    contact_ids: List[int] = Field(default_factory=list)


class CampaignUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=200)
    goal: Optional[str] = None
    target_role: Optional[str] = None
    tone: Optional[str] = Field(None, pattern="^(Professional|Friendly|Concise|Technical)$")
    status: Optional[str] = Field(None, pattern="^(Active|Paused|Archived)$")
    add_contact_ids: Optional[List[int]] = None
    remove_contact_id: Optional[int] = None


class CampaignContactOut(BaseModel):
    id: int
    contact_id: int
    stage: str
    added_at: datetime
    contact: ContactOut

    model_config = {"from_attributes": True}


class CampaignOut(BaseModel):
    id: int
    name: str
    goal: str
    target_role: str
    tone: str
    status: str
    created_at: datetime
    updated_at: datetime
    contacts: List[CampaignContactOut] = Field(default_factory=list)
    draft_count: int = 0

    model_config = {"from_attributes": True}


# ---------- Outreach Tracker ----------
class OutreachEventUpdateRequest(BaseModel):
    status: Optional[str] = Field(
        None,
        pattern="^(Not Contacted|Draft|Ready|Sent to Self|Sent|Replied|Follow-up Required|Archived)$",
    )
    follow_up_date: Optional[date] = None
    notes: Optional[str] = None
    email_subject: Optional[str] = None
    campaign_id: Optional[int] = None


class OutreachEventOut(BaseModel):
    id: int
    contact_id: int
    campaign_id: Optional[int]
    draft_id: Optional[int]
    email_subject: str
    status: str
    follow_up_date: Optional[date]
    notes: str
    created_at: datetime
    updated_at: datetime
    contact: ContactOut
    campaign_name: str = ""

    model_config = {"from_attributes": True}


# ---------- Dashboard ----------
class DashboardStatsOut(BaseModel):
    total_startups: int
    total_contacts: int
    saved_contacts: int
    saved_startups: int
    generated_drafts: int
    test_emails_sent: int
    replies_recorded: int
    follow_ups_pending: int
    active_campaigns: int
    profile_completion: int
    status_breakdown: List[Dict[str, Any]]
    industry_breakdown: List[Dict[str, Any]]
    top_matches: List[MatchOut]
    ollama_available: bool
    embeddings_enabled: bool
    smtp_configured: bool = False
