import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Mail, Radar, Search, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Contact, OutreachEvent } from "@/types";

const STATUS_OPTIONS: OutreachEvent["status"][] = [
  "Not Contacted",
  "Draft",
  "Ready",
  "Sent to Self",
  "Sent",
  "Replied",
  "Follow-up Required",
  "Archived",
];

function statusBadgeVariant(status: string) {
  switch (status) {
    case "Replied":
      return "emerald";
    case "Sent to Self":
    case "Ready":
      return "blue";
    case "Follow-up Required":
      return "amber";
    case "Sent":
      return "violet";
    default:
      return "slate";
  }
}

function isoToDisplay(iso: string | null): string {
  if (!iso) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function parseDisplayToIso(raw: string): string | null | "invalid" {
  const val = raw.trim();
  if (!val) return null;

  let day: number;
  let month: number;
  let year: number;

  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(val);
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(val);

  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else {
    return "invalid";
  }

  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return "invalid";
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return "invalid";
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function FollowUpDateInput({
  value,
  onCommit,
}: {
  value: string | null;
  onCommit: (isoDate: string | null) => void;
}) {
  const [text, setText] = useState(() => isoToDisplay(value));
  const pickerRef = useRef<HTMLInputElement | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    setText(isoToDisplay(value));
  }, [value]);

  const commitText = () => {
    const parsed = parseDisplayToIso(text);
    if (parsed === "invalid") {
      showToast("Enter a valid date as DD-MM-YYYY (e.g. 15-12-2026) or pick from calendar.", "error");
      setText(isoToDisplay(value));
      return;
    }
    if (parsed !== value) {
      onCommit(parsed);
    }
  };

  const openCalendar = () => {
    const el = pickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className="relative flex items-center w-36">
      <input
        type="text"
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commitText}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commitText();
          }
        }}
        placeholder="DD-MM-YYYY"
        title="Type DD-MM-YYYY or click calendar icon"
        className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-2.5 pr-12 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText("");
            if (value !== null) onCommit(null);
          }}
          className="absolute right-7 rounded p-0.5 text-slate-400 hover:text-slate-600"
          title="Clear date"
        >
          <X className="h-3 w-3" />
        </button>
      )}
      <button
        type="button"
        onClick={openCalendar}
        className="absolute right-1.5 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
        title="Open calendar picker"
      >
        <Calendar className="h-3.5 w-3.5" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        min="2020-01-01"
        max="2099-12-31"
        value={value || ""}
        onChange={(e) => {
          const picked = e.target.value || null;
          setText(isoToDisplay(picked));
          if (picked !== value) {
            onCommit(picked);
          }
        }}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-8 w-8 opacity-0"
      />
    </div>
  );
}

export function OutreachTrackerPage({
  globalSearch,
  onSelectContact,
  onGenerateEmail,
}: {
  globalSearch: string;
  onSelectContact: (contact: Contact) => void;
  onGenerateEmail: (contact: Contact) => void;
}) {
  const { showToast } = useToast();
  const [events, setEvents] = useState<OutreachEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [editingNotes, setEditingNotes] = useState<Record<number, string>>({});

  const effectiveQ = (query || globalSearch).trim();

  const loadOutreach = async () => {
    setLoading(true);
    try {
      const data = await api.listOutreach({
        status: statusFilter,
        q: effectiveQ || undefined,
      });
      setEvents(data);
      const map: Record<number, string> = {};
      data.forEach((ev) => {
        map[ev.id] = ev.notes;
      });
      setEditingNotes(map);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load outreach tracker", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOutreach();
  }, [statusFilter, effectiveQ]);

  const handleUpdate = async (
    id: number,
    patch: { status?: string; follow_up_date?: string | null; notes?: string }
  ) => {
    try {
      const updated = await api.updateOutreach(id, patch);
      setEvents((prev) => prev.map((ev) => (ev.id === id ? updated : ev)));
      showToast("Outreach status updated.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    }
  };

  const chartData = useMemo(() => {
    const counts: Record<string, number> = {};
    events.forEach((ev) => {
      counts[ev.status] = (counts[ev.status] || 0) + 1;
    });
    return STATUS_OPTIONS.filter((s) => counts[s]).map((s) => ({
      status: s,
      count: counts[s],
    }));
  }, [events]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Outreach Tracker
        </h1>
        <p className="text-sm text-slate-500">
          Monitor every startup founder thread, record manual replies, schedule follow-ups, and keep notes organized.
        </p>
      </div>

      {/* Funnel Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: -16, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4F46E5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3">
          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contact, startup, subject, or notes..."
              className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["All", ...STATUS_OPTIONS].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === st
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Tracker Table */}
      {loading ? (
        <div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />
      ) : events.length === 0 ? (
        <Card className="p-12 text-center">
          <Radar className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 font-semibold text-slate-900">No outreach activity recorded yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Generate an email draft or click &quot;Track Outreach&quot; on any founder profile to start tracking.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-3">Contact &amp; Company</th>
                  <th className="px-3 py-3">Subject &amp; Campaign</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Follow-up</th>
                  <th className="px-3 py-3">Notes</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 align-top">
                      <button
                        onClick={() => onSelectContact(ev.contact)}
                        className="font-semibold text-slate-900 hover:text-blue-600 text-left"
                      >
                        {ev.contact.full_name}
                      </button>
                      <div className="text-xs text-slate-500">
                        {ev.contact.startup.name} · {ev.contact.public_email || "No public email"}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top max-w-[200px]">
                      <div className="text-xs font-medium text-slate-800 truncate" title={ev.email_subject}>
                        {ev.email_subject || "—"}
                      </div>
                      {ev.campaign_name && (
                        <Badge variant="violet" className="mt-1">
                          {ev.campaign_name}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-col items-start gap-1.5">
                        <Badge variant={statusBadgeVariant(ev.status)}>{ev.status}</Badge>
                        <select
                          value={ev.status}
                          onChange={(e) => handleUpdate(ev.id, { status: e.target.value })}
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <FollowUpDateInput
                        value={ev.follow_up_date}
                        onCommit={(isoDate) =>
                          handleUpdate(ev.id, { follow_up_date: isoDate })
                        }
                      />
                    </td>
                    <td className="px-3 py-3 align-top min-w-[180px]">
                      <div className="flex gap-1.5">
                        <input
                          value={editingNotes[ev.id] ?? ""}
                          onChange={(e) =>
                            setEditingNotes({ ...editingNotes, [ev.id]: e.target.value })
                          }
                          placeholder="Add follow-up note..."
                          className="h-8 flex-1 rounded-lg border border-slate-200 px-2.5 text-xs"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            handleUpdate(ev.id, { notes: editingNotes[ev.id] || "" })
                          }
                        >
                          Save
                        </Button>
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onGenerateEmail(ev.contact)}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Draft
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
