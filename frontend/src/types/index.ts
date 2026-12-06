export interface User {
  id: number;
  email: string;
  full_name: string;
  is_demo: boolean;
  email_verified: boolean;
  created_at: string;
}

export interface EducationItem {
  id?: number;
  institution: string;
  degree: string;
  field_of_study: string;
  start_year: string;
  end_year: string;
  gpa_or_grade: string;
}

export interface ExperienceItem {
  id?: number;
  company: string;
  role: string;
  experience_type: string;
  duration: string;
  description: string;
}

export interface SkillItem {
  id?: number;
  name: string;
  category: string;
  proficiency: string;
}

export interface ProjectItem {
  id?: number;
  title: string;
  description: string;
  technologies: string[];
  link: string;
}

export interface Profile {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  headline: string;
  bio: string;
  career_interests: string[];
  preferred_industries: string[];
  preferred_locations: string[];
  target_roles: string[];
  achievements: string[];
  resume_filename: string;
  completion_score: number;
  education_items: EducationItem[];
  experience_items: ExperienceItem[];
  skill_items: SkillItem[];
  project_items: ProjectItem[];
  updated_at: string;
}

export interface ResumeExtractResponse {
  filename: string;
  extraction_method: string;
  raw_text_preview: string;
  extracted: Record<string, unknown>;
  profile: Profile;
}

export interface ContactSource {
  id: number;
  source_name: string;
  source_url: string;
  fact_type: string;
  verified_at: string;
}

export interface StartupSummary {
  id: number;
  name: string;
  website: string;
  industry: string;
  description: string;
  headquarters: string;
  founded_year: number | null;
  company_stage: string;
  technologies: string[];
  source_url: string;
  verification_status: string;
  date_last_verified: string;
}

export interface MatchBreakdownCategory {
  score: number;
  max: number;
}

export interface Contact {
  id: number;
  startup_id: number;
  full_name: string;
  designation: string;
  background: string;
  public_email: string;
  email_type: string;
  linkedin_url: string;
  verification_status: string;
  date_last_verified: string;
  startup: StartupSummary;
  sources: ContactSource[];
  match_score: number | null;
  match_reasons: string[];
  match_breakdown: Record<string, MatchBreakdownCategory>;
  is_saved: boolean;
}

export interface Startup extends StartupSummary {
  contacts: Contact[];
  best_match_score: number | null;
  best_match_reasons: string[];
  is_saved: boolean;
}

export interface MatchItem {
  id: number;
  contact_id: number;
  score: number;
  breakdown: Record<string, MatchBreakdownCategory>;
  reasons: string[];
  shared_skills: string[];
  engine_mode: string;
  updated_at: string;
  contact: Contact;
}

export interface PersonalizationFacts {
  user_facts_used?: string[];
  recipient_facts_used?: string[];
  shared_skills?: string[];
  match_reasons?: string[];
  word_count?: number;
}

export interface EmailDraft {
  id: number;
  user_id: number;
  contact_id: number;
  campaign_id: number | null;
  tone: "Professional" | "Friendly" | "Concise" | "Technical";
  subject: string;
  body: string;
  personalization_facts: PersonalizationFacts;
  generation_mode: string;
  status: string;
  test_sent_at: string | null;
  created_at: string;
  updated_at: string;
  contact?: Contact | null;
}

export interface TestSendResponse {
  draft_id: number;
  delivered_via: string;
  recipient_email: string;
  safety_note: string;
  eml_content: string;
  draft: EmailDraft;
}

export interface CampaignContact {
  id: number;
  contact_id: number;
  stage: string;
  added_at: string;
  contact: Contact;
}

export interface Campaign {
  id: number;
  name: string;
  goal: string;
  target_role: string;
  tone: "Professional" | "Friendly" | "Concise" | "Technical";
  status: "Active" | "Paused" | "Archived";
  created_at: string;
  updated_at: string;
  contacts: CampaignContact[];
  draft_count: number;
}

export interface OutreachEvent {
  id: number;
  contact_id: number;
  campaign_id: number | null;
  draft_id: number | null;
  email_subject: string;
  status:
    | "Not Contacted"
    | "Draft"
    | "Ready"
    | "Sent to Self"
    | "Sent"
    | "Replied"
    | "Follow-up Required"
    | "Archived";
  follow_up_date: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
  contact: Contact;
  campaign_name: string;
}

export interface DashboardStats {
  total_startups: number;
  total_contacts: number;
  saved_contacts: number;
  saved_startups: number;
  generated_drafts: number;
  test_emails_sent: number;
  replies_recorded: number;
  follow_ups_pending: number;
  active_campaigns: number;
  profile_completion: number;
  status_breakdown: { status: string; count: number }[];
  industry_breakdown: { industry: string; count: number }[];
  top_matches: MatchItem[];
  ollama_available: boolean;
  embeddings_enabled: boolean;
  smtp_configured?: boolean;
}
