import {
  Bookmark,
  Building2,
  CheckCircle2,
  ExternalLink,
  Linkedin,
  Mail,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Contact } from "@/types";

const BREAKDOWN_LABELS: { key: string; label: string }[] = [
  { key: "technical_skills", label: "Technical Skills" },
  { key: "industry_relevance", label: "Industry Relevance" },
  { key: "project_relevance", label: "Project Relevance" },
  { key: "experience_relevance", label: "Experience & Education" },
  { key: "career_interests", label: "Career Interests" },
  { key: "location_preference", label: "Location Preference" },
];

export function ContactProfileModal({
  contact,
  open,
  onClose,
  onToggleSave,
  onGenerateEmail,
  onTrackOutreach,
  onViewCompany,
}: {
  contact: Contact | null;
  open: boolean;
  onClose: () => void;
  onToggleSave: (contactId: number) => void;
  onGenerateEmail: (contact: Contact) => void;
  onTrackOutreach: (contactId: number) => void;
  onViewCompany?: (startupId: number) => void;
}) {
  if (!contact) return null;

  const score = contact.match_score ?? 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={contact.full_name}
      subtitle={`${contact.designation} at ${contact.startup.name}`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Top summary banner */}
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{contact.startup.industry}</Badge>
              <Badge variant="slate">{contact.startup.headquarters}</Badge>
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                {contact.verification_status}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Last verified: {contact.date_last_verified || "2026-12-06"}
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-white px-4 py-2.5 shadow-xs">
            <div className="text-right">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Match Score
              </div>
              <div className="font-display text-2xl font-bold text-blue-600">
                {Math.round(score)}%
              </div>
            </div>
            <Sparkles className="h-6 w-6 text-violet-600" />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              onGenerateEmail(contact);
            }}
          >
            <Mail className="h-4 w-4" />
            Generate Email
          </Button>
          <Button
            variant={contact.is_saved ? "violet" : "outline"}
            onClick={() => onToggleSave(contact.id)}
          >
            <Bookmark className="h-4 w-4" />
            {contact.is_saved ? "Saved Contact" : "Save Contact"}
          </Button>
          {onViewCompany && (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                onViewCompany(contact.startup.id);
              }}
            >
              <Building2 className="h-4 w-4" />
              View Company
            </Button>
          )}
          {contact.linkedin_url && (
            <a
              href={contact.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Linkedin className="h-4 w-4 text-blue-600" />
              Open LinkedIn
            </a>
          )}
          <Button
            variant="secondary"
            onClick={() => onTrackOutreach(contact.id)}
          >
            <Radar className="h-4 w-4" />
            Track Outreach
          </Button>
        </div>

        {/* Why this person matches */}
        <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600" />
            Why {contact.full_name} matches your background
          </h4>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {(contact.match_reasons.length > 0
              ? contact.match_reasons
              : ["Calculated against your saved profile skills, projects, and preferences."]
            ).map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>

          {Object.keys(contact.match_breakdown || {}).length > 0 && (
            <div className="pt-2 border-t border-blue-100/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BREAKDOWN_LABELS.map(({ key, label }) => {
                const item = contact.match_breakdown[key];
                if (!item) return null;
                const pct = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="text-slate-500">
                        {item.score} / {item.max} pts
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Public Background & Company */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Public Founder Background
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">
              {contact.background || "No additional biographical summary sourced yet."}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Company Overview — {contact.startup.name}
            </h4>
            <p className="text-sm leading-relaxed text-slate-700">
              {contact.startup.description}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {contact.startup.technologies.map((tech) => (
                <Badge key={tech} variant="slate">
                  {tech}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Contact Email Provenance & Sources */}
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Contact Provenance & Source References
          </h4>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
            <div>
              <span className="font-medium text-slate-700">Public Email: </span>
              {contact.public_email ? (
                <span className="font-mono text-slate-900">{contact.public_email}</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  Not publicly listed (OutreachIQ never fabricates founder emails)
                </span>
              )}
            </div>
            <Badge variant={contact.public_email ? "emerald" : "amber"}>
              {contact.email_type}
            </Badge>
          </div>

          <div className="space-y-1.5 text-xs">
            {contact.startup.website && (
              <div className="flex items-center gap-2 text-slate-600">
                <span className="font-medium text-slate-700">Official Website:</span>
                <a
                  href={contact.startup.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  {contact.startup.website}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
            {contact.sources.map((src) => (
              <div key={src.id} className="flex items-center gap-2 text-slate-600">
                <span className="font-medium text-slate-700">{src.source_name}:</span>
                <a
                  href={src.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                >
                  {src.source_url}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
