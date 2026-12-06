import React, { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Building2,
  CheckCircle2,
  ExternalLink,
  Filter,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { api } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { Contact, Startup } from "@/types";

export function DiscoverStartupsPage({
  globalSearch,
  selectedStartupId,
  onClearSelectedStartup,
  onSelectContact,
  onGenerateEmail,
}: {
  globalSearch: string;
  selectedStartupId: number | null;
  onClearSelectedStartup: () => void;
  onSelectContact: (contact: Contact) => void;
  onGenerateEmail: (contact: Contact) => void;
}) {
  const { showToast } = useToast();
  const [startups, setStartups] = useState<Startup[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const [location, setLocation] = useState("all");
  const [stage, setStage] = useState("all");
  const [techFilter, setTechFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [sort, setSort] = useState("relevance");
  const [savedOnly, setSavedOnly] = useState(false);

  const [activeStartup, setActiveStartup] = useState<Startup | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  const effectiveQuery = (query || globalSearch).trim();

  const loadStartups = async () => {
    setLoading(true);
    try {
      const data = await api.listStartups({
        q: effectiveQuery || undefined,
        industry: industry !== "all" ? industry : undefined,
        location: location !== "all" ? location : undefined,
        stage: stage !== "all" ? stage : undefined,
        technology: techFilter.trim() || undefined,
        role: roleFilter.trim() || undefined,
        saved_only: savedOnly || undefined,
        sort,
      });
      setStartups(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load startups", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStartups();
  }, [effectiveQuery, industry, location, stage, techFilter, roleFilter, savedOnly, sort]);

  useEffect(() => {
    if (selectedStartupId) {
      api
        .getStartup(selectedStartupId)
        .then((st) => setActiveStartup(st))
        .catch(() => {})
        .finally(() => onClearSelectedStartup());
    }
  }, [selectedStartupId]);

  const filterOptions = useMemo(() => {
    const industries = Array.from(new Set(startups.map((s) => s.industry))).sort();
    const locations = Array.from(new Set(startups.map((s) => s.headquarters).filter(Boolean))).sort();
    const stages = Array.from(new Set(startups.map((s) => s.company_stage).filter(Boolean))).sort();
    return { industries, locations, stages };
  }, [startups]);

  const handleToggleSave = async (startupId: number) => {
    try {
      const res = await api.toggleSaveStartup(startupId);
      setStartups((prev) =>
        prev.map((s) => (s.id === startupId ? { ...s, is_saved: res.saved } : s))
      );
      if (activeStartup?.id === startupId) {
        setActiveStartup({ ...activeStartup, is_saved: res.saved });
      }
      showToast(res.saved ? "Startup saved." : "Removed from saved startups.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed", "error");
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const res = await api.importStartupsCsv(file);
      showToast(
        `Imported: ${res.startups_added} new, ${res.startups_updated} updated, ${res.contacts_added} contacts added.`,
        "success"
      );
      setImportOpen(false);
      await loadStartups();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "CSV import failed", "error");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  const downloadSampleCsv = () => {
    const sample =
      "startup_name,website,industry,description,headquarters,founded_year,company_stage,technologies,founder_name,founder_designation,founder_background,public_email,email_type,linkedin_url,source_url,verification_status,date_last_verified\n" +
      'Example AI Labs,https://example.in,Generative AI,"Sample verified Indian AI startup entry.",Bengaluru,2024,Seed,"Python, FastAPI, LLMs",Rohan Kulkarni,Co-Founder & CEO,"Publicly listed founder bio.",,,https://www.linkedin.com/company/example/,https://example.in,Verified Company & Founder,2026-12-06\n';
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "startups_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Discover Indian Startups
          </h1>
          <p className="text-sm text-slate-500">
            Curated, source-referenced database of Indian startups across AI, SaaS, FinTech, DevTools, HealthTech, and DeepTech.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={savedOnly ? "violet" : "outline"}
            onClick={() => setSavedOnly((v) => !v)}
          >
            <Bookmark className="h-4 w-4" />
            {savedOnly ? "Showing Saved" : "Saved Startups"}
          </Button>
          <Button variant="primary" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search startup or founder..."
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm lg:col-span-2"
          />
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Industries</option>
            {filterOptions.industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Locations</option>
            {filterOptions.locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Stages</option>
            {filterOptions.stages.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="newest">Sort: Founded Year</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Filter className="h-3.5 w-3.5" />
            Refinements:
          </div>
          <input
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            placeholder="Technology (e.g. PyTorch, Go)"
            className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
          />
          <input
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            placeholder="Founder role (e.g. CEO, Co-Founder)"
            className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
          />
          {(query || industry !== "all" || location !== "all" || stage !== "all" || techFilter || roleFilter || savedOnly) && (
            <button
              onClick={() => {
                setQuery("");
                setIndustry("all");
                setLocation("all");
                setStage("all");
                setTechFilter("");
                setRoleFilter("");
                setSavedOnly(false);
              }}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Reset filters
            </button>
          )}
          <span className="ml-auto text-xs text-slate-500">
            {startups.length} startup{startups.length === 1 ? "" : "s"} found
          </span>
        </div>
      </Card>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
      ) : startups.length === 0 ? (
        <Card className="p-12 text-center">
          <Building2 className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 font-semibold text-slate-900">No startups match those filters</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search filters or import additional startups via CSV.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {startups.map((st) => {
            const lead = st.contacts[0];
            return (
              <Card key={st.id} className="flex flex-col justify-between p-5 hover:shadow-elevated">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        onClick={() => setActiveStartup(st)}
                        className="font-display text-lg font-bold text-slate-900 hover:text-blue-600 text-left"
                      >
                        {st.name}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="blue">{st.industry}</Badge>
                        <Badge variant="slate">{st.headquarters}</Badge>
                        {st.company_stage && (
                          <Badge variant="default">{st.company_stage}</Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {st.best_match_score !== null && (
                        <Badge variant="violet" className="font-semibold">
                          {Math.round(st.best_match_score)}%
                        </Badge>
                      )}
                      <button
                        onClick={() => handleToggleSave(st.id)}
                        className={`rounded-lg p-1.5 transition ${
                          st.is_saved
                            ? "bg-violet-50 text-violet-600"
                            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        }`}
                        title={st.is_saved ? "Unsave startup" : "Save startup"}
                      >
                        <Bookmark className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 line-clamp-2">
                    {st.description}
                  </p>

                  {st.best_match_reasons.length > 0 && (
                    <div className="rounded-lg bg-blue-50/60 px-3 py-2 text-xs text-blue-900 flex items-start gap-2">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-blue-600" />
                      <span className="line-clamp-2">{st.best_match_reasons[0]}</span>
                    </div>
                  )}

                  {lead && (
                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                      <div className="font-semibold text-slate-800">{lead.full_name}</div>
                      <div className="text-slate-500">{lead.designation}</div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  {st.website ? (
                    <a
                      href={st.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-blue-600"
                    >
                      Website <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveStartup(st)}
                    >
                      Details
                    </Button>
                    {lead && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onGenerateEmail(lead)}
                      >
                        Email
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Startup Detail Modal */}
      <Modal
        open={Boolean(activeStartup)}
        onClose={() => setActiveStartup(null)}
        title={activeStartup?.name || ""}
        subtitle={
          activeStartup
            ? `${activeStartup.industry} · ${activeStartup.headquarters} · ${activeStartup.company_stage || "Startup"}`
            : ""
        }
        maxWidth="max-w-3xl"
      >
        {activeStartup && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="emerald">
                  <CheckCircle2 className="h-3 w-3" />
                  {activeStartup.verification_status}
                </Badge>
                {activeStartup.founded_year && (
                  <Badge variant="slate">Founded {activeStartup.founded_year}</Badge>
                )}
                <span className="text-xs text-slate-500">
                  Verified: {activeStartup.date_last_verified}
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={activeStartup.is_saved ? "violet" : "outline"}
                  size="sm"
                  onClick={() => handleToggleSave(activeStartup.id)}
                >
                  <Bookmark className="h-4 w-4" />
                  {activeStartup.is_saved ? "Saved" : "Save"}
                </Button>
                {activeStartup.website && (
                  <a
                    href={activeStartup.website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Visit Website <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-700">
              {activeStartup.description}
            </p>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Technologies &amp; Focus Areas
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {activeStartup.technologies.map((t) => (
                  <Badge key={t} variant="slate">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                Sourced Founders &amp; Contacts ({activeStartup.contacts.length})
              </h4>
              <div className="space-y-3">
                {activeStartup.contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{c.full_name}</span>
                        <Badge variant="blue">
                          {Math.round(c.match_score ?? 0)}% Match
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-600">{c.designation}</div>
                      {c.background && (
                        <p className="text-xs text-slate-500">{c.background}</p>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveStartup(null);
                          onSelectContact(c);
                        }}
                      >
                        View Profile
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setActiveStartup(null);
                          onGenerateEmail(c);
                        }}
                      >
                        Generate Email
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {activeStartup.source_url && (
              <div className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                Source Reference:{" "}
                <a
                  href={activeStartup.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  {activeStartup.source_url}
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Indian Startups via CSV"
        subtitle="Add verified startup and founder records without duplicating existing entries."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Required columns: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">startup_name</code>,{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">industry</code>. Optional columns include{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">website</code>,{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">headquarters</code>,{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">founder_name</code>,{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">public_email</code>, and{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">source_url</code>.
          </p>

          <Button variant="outline" size="sm" onClick={downloadSampleCsv}>
            Download CSV Template
          </Button>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center hover:border-blue-500">
            <Upload className="h-6 w-6 text-blue-600" />
            <span className="mt-2 text-sm font-medium text-slate-800">
              {importing ? "Importing CSV..." : "Choose .csv file to upload"}
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvUpload}
              disabled={importing}
            />
          </label>
        </div>
      </Modal>
    </div>
  );
}
