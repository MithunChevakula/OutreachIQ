import {
  ArrowRight,
  Bookmark,
  Building2,
  Cpu,
  Mail,
  Radar,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Progress } from "@/components/ui/Progress";
import type { NavTab } from "@/layouts/AppShell";
import type { Contact, DashboardStats } from "@/types";

const CHART_COLORS = ["#4F46E5", "#2563EB", "#7C3AED", "#0EA5E9", "#14B8A6", "#6366F1", "#8B5CF6", "#3B82F6"];

export function OverviewPage({
  stats,
  loading,
  onNavigate,
  onSelectContact,
  onGenerateEmail,
}: {
  stats: DashboardStats | null;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
  onSelectContact: (contact: Contact) => void;
  onGenerateEmail: (contact: Contact) => void;
}) {
  if (loading || !stats) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-slate-200/70" />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: "Indian Startups",
      value: stats.total_startups,
      sub: `${stats.saved_startups} saved`,
      icon: Building2,
      color: "text-indigo-600 bg-indigo-50 ring-1 ring-indigo-100",
    },
    {
      label: "Sourced Contacts",
      value: stats.total_contacts,
      sub: `${stats.saved_contacts} saved contacts`,
      icon: Users,
      color: "text-violet-600 bg-violet-50 ring-1 ring-violet-100",
    },
    {
      label: "Generated Drafts",
      value: stats.generated_drafts,
      sub: `${stats.test_emails_sent} test sent to self`,
      icon: Mail,
      color: "text-sky-600 bg-sky-50 ring-1 ring-sky-100",
    },
    {
      label: "Active Campaigns",
      value: stats.active_campaigns,
      sub: `${stats.follow_ups_pending} follow-ups pending`,
      icon: Radar,
      color: "text-teal-600 bg-teal-50 ring-1 ring-teal-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Profile Completion Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100/90 bg-gradient-to-br from-white via-indigo-50/35 to-violet-50/40 p-6 shadow-card md:flex-row md:items-center">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="blue">
              <Sparkles className="h-3 w-3" />
              OutreachIQ Workspace
            </Badge>
            <Badge variant={stats.ollama_available ? "emerald" : "slate"}>
              <Cpu className="h-3 w-3" />
              {stats.ollama_available
                ? "Ollama Local LLM Connected"
                : "Deterministic AI + TF-IDF Engine Active"}
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Find the right people. Build meaningful connections.
          </h1>
          <p className="text-sm text-slate-600">
            Your profile is <span className="font-semibold text-slate-900">{stats.profile_completion}% complete</span>. Refine your skills and projects or upload a PDF resume to improve startup founder match rankings.
          </p>
          <Progress value={stats.profile_completion} className="max-w-md pt-0.5" />
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Button variant="outline" onClick={() => onNavigate("profile")}>
            Edit Profile &amp; Resume
          </Button>
          <Button variant="primary" onClick={() => onNavigate("matches")}>
            Explore Top Matches
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">{item.label}</p>
                  <p className="mt-2 font-display text-3xl font-bold text-slate-900">
                    {item.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{item.sub}</p>
                </div>
                <div className={`rounded-xl p-2.5 ${item.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Indian Startup Pool by Industry</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.industry_breakdown}
                margin={{ top: 10, right: 16, left: -16, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="industry"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={50}
                />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {stats.industry_breakdown.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Outreach Activity Pipeline</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("tracker")}>
              Open Tracker
            </Button>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.status_breakdown}
                layout="vertical"
                margin={{ top: 10, right: 20, left: 20, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="status"
                  width={110}
                  tick={{ fontSize: 11, fill: "#334155" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" fill="#7C3AED" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Matched Founders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Top Matched Startup Founders</CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              Ranked using skills, industry, projects, experience, interests, and location preferences.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigate("matches")}>
            View All Matches
          </Button>
        </CardHeader>
        <CardContent>
          {stats.top_matches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No matches calculated yet. Complete your profile to rank Indian startup founders.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.top_matches.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-4 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => onSelectContact(m.contact)}
                        className="font-semibold text-slate-900 hover:text-blue-600 text-left"
                      >
                        {m.contact.full_name}
                      </button>
                      <span className="text-xs text-slate-500">
                        {m.contact.designation} · {m.contact.startup.name}
                      </span>
                      <Badge variant="blue">{Math.round(m.score)}% Match</Badge>
                      {m.contact.is_saved && (
                        <Badge variant="violet">
                          <Bookmark className="h-3 w-3" />
                          Saved
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {m.reasons[0] || m.contact.startup.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectContact(m.contact)}
                    >
                      Profile
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => onGenerateEmail(m.contact)}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Write Email
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
