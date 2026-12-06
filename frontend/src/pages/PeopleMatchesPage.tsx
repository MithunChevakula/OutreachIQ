import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  ExternalLink,
  Mail,
  RefreshCw,
  Sparkles,
  Users,
} from "lucide-react";
import { api } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Contact, MatchItem } from "@/types";

export function PeopleMatchesPage({
  globalSearch,
  onSelectContact,
  onGenerateEmail,
}: {
  globalSearch: string;
  onSelectContact: (contact: Contact) => void;
  onGenerateEmail: (contact: Contact) => void;
}) {
  const { showToast } = useToast();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [search, setSearch] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [industryFilter, setIndustryFilter] = useState("all");

  const loadMatches = async () => {
    setLoading(true);
    try {
      const data = await api.listMatches();
      setMatches(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load matches", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await api.recalculateMatches();
      showToast(
        `Ranked ${res.matches_updated} contacts (${res.engine_mode}, top score ${Math.round(res.top_score)}%).`,
        "success"
      );
      await loadMatches();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Recalculation failed", "error");
    } finally {
      setRecalculating(false);
    }
  };

  const handleToggleSave = async (contactId: number) => {
    try {
      const res = await api.toggleSaveContact(contactId);
      setMatches((prev) =>
        prev.map((m) =>
          m.contact_id === contactId
            ? { ...m, contact: { ...m.contact, is_saved: res.saved } }
            : m
        )
      );
      showToast(res.saved ? "Contact saved." : "Contact unsaved.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed", "error");
    }
  };

  const industries = useMemo(
    () => Array.from(new Set(matches.map((m) => m.contact.startup.industry))).sort(),
    [matches]
  );

  const effectiveQ = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return matches.filter((m) => {
      if (savedOnly && !m.contact.is_saved) return false;
      if (industryFilter !== "all" && m.contact.startup.industry !== industryFilter) {
        return false;
      }
      if (effectiveQ) {
        const hay = `${m.contact.full_name} ${m.contact.designation} ${m.contact.startup.name} ${m.contact.startup.industry} ${m.shared_skills.join(" ")}`.toLowerCase();
        if (!hay.includes(effectiveQ)) return false;
      }
      return true;
    });
  }, [matches, savedOnly, industryFilter, effectiveQ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            People &amp; Matches
          </h1>
          <p className="text-sm text-slate-500">
            Founders and hiring leaders ranked by explainable compatibility with your education, skills, projects, and interests.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant={savedOnly ? "violet" : "outline"}
            onClick={() => setSavedOnly((v) => !v)}
          >
            <Bookmark className="h-4 w-4" />
            {savedOnly ? "Saved Only" : "Saved Contacts"}
          </Button>
          <Button onClick={handleRecalculate} disabled={recalculating}>
            <RefreshCw className={`h-4 w-4 ${recalculating ? "animate-spin" : ""}`} />
            Recalculate Matches
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by founder, startup, or shared skill..."
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm sm:col-span-2"
          />
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Industries</option>
            {industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Matches List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 font-semibold text-slate-900">No matching contacts</h3>
          <p className="mt-1 text-sm text-slate-500">
            Adjust your filters or recalculate matches after updating your profile.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((m, idx) => (
            <Card key={m.id} className="p-5 hover:shadow-elevated">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">
                      #{idx + 1}
                    </span>
                    <button
                      onClick={() => onSelectContact(m.contact)}
                      className="font-display text-lg font-bold text-slate-900 hover:text-blue-600 text-left"
                    >
                      {m.contact.full_name}
                    </button>
                    <span className="text-sm text-slate-600">
                      {m.contact.designation} ·{" "}
                      <span className="font-medium text-slate-800">{m.contact.startup.name}</span>
                    </span>
                    <Badge variant="blue">{m.contact.startup.industry}</Badge>
                    <Badge variant="slate">{m.contact.startup.headquarters}</Badge>
                  </div>

                  {/* Why this person matches */}
                  <div className="space-y-1 pl-9">
                    {m.reasons.slice(0, 2).map((reason, rIdx) => (
                      <div key={rIdx} className="flex items-start gap-2 text-sm text-slate-700">
                        <Sparkles className="mt-1 h-3.5 w-3.5 shrink-0 text-violet-600" />
                        <span>{reason}</span>
                      </div>
                    ))}
                    {m.shared_skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-medium text-slate-500">Shared skills:</span>
                        {m.shared_skills.map((sk) => (
                          <Badge key={sk} variant="emerald">
                            {sk}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pl-9 lg:pl-0 shrink-0">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-2 text-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">
                      Match
                    </div>
                    <div className="font-display text-xl font-bold text-blue-700">
                      {Math.round(m.score)}%
                    </div>
                  </div>

                  <Button
                    variant={m.contact.is_saved ? "violet" : "outline"}
                    size="icon"
                    onClick={() => handleToggleSave(m.contact_id)}
                    title="Save contact"
                  >
                    <Bookmark className="h-4 w-4" />
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => onSelectContact(m.contact)}
                  >
                    View Profile
                  </Button>

                  <Button
                    variant="primary"
                    onClick={() => onGenerateEmail(m.contact)}
                  >
                    <Mail className="h-4 w-4" />
                    Generate Email
                  </Button>

                  {m.contact.linkedin_url && (
                    <a
                      href={m.contact.linkedin_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-blue-600"
                      title="LinkedIn"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
