import React, { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Mail,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { Campaign, Contact, EmailDraft, TestSendResponse } from "@/types";

const TONES = ["Professional", "Friendly", "Concise", "Technical"] as const;

export function CampaignsPage({
  preselectedContact,
  onClearPreselectedContact,
  smtpConfigured = false,
}: {
  preselectedContact: Contact | null;
  onClearPreselectedContact: () => void;
  smtpConfigured?: boolean;
}) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [drafts, setDrafts] = useState<EmailDraft[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [selectedContactId, setSelectedContactId] = useState<number | "">("");
  const [tone, setTone] = useState<(typeof TONES)[number]>("Professional");
  const [customAngle, setCustomAngle] = useState("");
  const [generating, setGenerating] = useState(false);

  const [activeDraft, setActiveDraft] = useState<EmailDraft | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingDraft, setSavingDraft] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGoal, setNewGoal] = useState("");
  const [newTargetRole, setNewTargetRole] = useState("Founding Engineer / Intern");
  const [newTone, setNewTone] = useState<(typeof TONES)[number]>("Professional");
  const [newContactIds, setNewContactIds] = useState<number[]>([]);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<TestSendResponse | null>(null);
  const lastPreselectedRef = useRef<number | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cList, ctList, dList] = await Promise.all([
        api.listCampaigns(),
        api.listContacts(),
        api.listDrafts(),
      ]);
      setCampaigns(cList);
      setContacts(ctList);
      setDrafts(dList);
      if (dList.length > 0 && !activeDraft) {
        setActiveDraft(dList[0]);
        setEditSubject(dList[0].subject);
        setEditBody(dList[0].body);
        setSelectedContactId(dList[0].contact_id);
      } else if (ctList.length > 0 && !selectedContactId) {
        setSelectedContactId(ctList[0].id);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load campaigns", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (preselectedContact && lastPreselectedRef.current !== preselectedContact.id) {
      lastPreselectedRef.current = preselectedContact.id;
      setSelectedContactId(preselectedContact.id);
      onClearPreselectedContact();
      handleGenerate(preselectedContact.id, selectedCampaignId, tone, "");
    }
  }, [preselectedContact]);

  const selectDraft = (draft: EmailDraft) => {
    setActiveDraft(draft);
    setEditSubject(draft.subject);
    setEditBody(draft.body);
    setSelectedContactId(draft.contact_id);
    setTone(draft.tone);
  };

  const handleGenerate = async (
    contactIdArg?: number,
    campaignIdArg?: number | null,
    toneArg?: (typeof TONES)[number],
    angleArg?: string
  ) => {
    const cid = contactIdArg ?? Number(selectedContactId);
    if (!cid) {
      showToast("Please select a founder/contact first.", "error");
      return;
    }
    setGenerating(true);
    try {
      const created = await api.generateEmail({
        contact_id: cid,
        campaign_id: campaignIdArg !== undefined ? campaignIdArg : selectedCampaignId,
        tone: toneArg ?? tone,
        custom_angle: angleArg !== undefined ? angleArg : customAngle,
      });
      setDrafts((prev) => [created, ...prev]);
      selectDraft(created);
      showToast("Personalized email draft generated from verified facts.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate email", "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async (nextStatus?: "Draft" | "Ready") => {
    if (!activeDraft) return;
    setSavingDraft(true);
    try {
      const updated = await api.updateDraft(activeDraft.id, {
        subject: editSubject,
        body: editBody,
        tone,
        status: nextStatus || activeDraft.status,
      });
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setActiveDraft(updated);
      showToast(
        nextStatus === "Ready" ? "Draft marked Ready for review." : "Draft changes saved.",
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save draft", "error");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteDraft = async (id: number) => {
    try {
      await api.deleteDraft(id);
      const remaining = drafts.filter((d) => d.id !== id);
      setDrafts(remaining);
      if (activeDraft?.id === id) {
        if (remaining[0]) {
          selectDraft(remaining[0]);
        } else {
          setActiveDraft(null);
          setEditSubject("");
          setEditBody("");
        }
      }
      showToast("Draft discarded.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  const handleCopy = async () => {
    const full = `Subject: ${editSubject}\n\n${editBody}`;
    await navigator.clipboard.writeText(full);
    showToast("Subject and body copied to clipboard.", "success");
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createCampaign({
        name: newName,
        goal: newGoal,
        target_role: newTargetRole,
        tone: newTone,
        contact_ids: newContactIds,
      });
      setCampaigns((prev) => [created, ...prev]);
      setSelectedCampaignId(created.id);
      setCreateOpen(false);
      setNewName("");
      setNewGoal("");
      setNewContactIds([]);
      showToast("Campaign created.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create campaign", "error");
    }
  };

  const handleCampaignStatus = async (c: Campaign, status: "Active" | "Paused" | "Archived") => {
    try {
      const updated = await api.updateCampaign(c.id, { status });
      setCampaigns((prev) => prev.map((item) => (item.id === c.id ? updated : item)));
      showToast(`Campaign "${c.name}" marked ${status}.`, "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update campaign", "error");
    }
  };

  const handleTestSend = async () => {
    if (!activeDraft) return;
    setTestSending(true);
    try {
      await api.updateDraft(activeDraft.id, { subject: editSubject, body: editBody });
      const res = await api.testSendDraft(activeDraft.id);
      setTestResult(res);
      setDrafts((prev) => prev.map((d) => (d.id === res.draft.id ? res.draft : d)));
      setActiveDraft(res.draft);
      showToast(
        res.delivered_via === "smtp"
          ? `Test email sent to ${res.recipient_email}.`
          : `Test email recorded for ${res.recipient_email} (.EML ready).`,
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Test send failed", "error");
    } finally {
      setTestSending(false);
    }
  };

  const downloadEml = (emlText: string, filename = "outreach_test.eml") => {
    const blob = new Blob([emlText], { type: "message/rfc822;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = editBody.trim() ? editBody.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Email Campaigns &amp; AI Draft Studio
          </h1>
          <p className="text-sm text-slate-500">
            Generate factual, 80–150 word personalized cold emails, manage campaigns, and test-send safely to your own inbox.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Campaign
        </Button>
      </div>

      {/* Campaigns Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {campaigns.length === 0 ? (
          <Card className="p-5 md:col-span-3 flex items-center justify-between">
            <div className="text-sm text-slate-600">
              No campaigns created yet. Create a campaign to organize target contacts, or generate standalone drafts below.
            </div>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(true)}>
              Create First Campaign
            </Button>
          </Card>
        ) : (
          campaigns.map((c) => (
            <Card
              key={c.id}
              className={`p-4 cursor-pointer transition ${
                selectedCampaignId === c.id ? "ring-2 ring-blue-600" : ""
              }`}
              onClick={() =>
                setSelectedCampaignId((prev) => (prev === c.id ? null : c.id))
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {c.contacts.length} contact(s) · {c.draft_count} draft(s)
                  </div>
                </div>
                <Badge
                  variant={
                    c.status === "Active"
                      ? "emerald"
                      : c.status === "Paused"
                      ? "amber"
                      : "slate"
                  }
                >
                  {c.status}
                </Badge>
              </div>
              {c.goal && (
                <p className="mt-2 text-xs text-slate-600 line-clamp-2">{c.goal}</p>
              )}
              <div
                className="mt-3 flex gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {c.status !== "Active" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCampaignStatus(c, "Active")}
                  >
                    <Play className="h-3 w-3" />
                    Activate
                  </Button>
                )}
                {c.status === "Active" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCampaignStatus(c, "Paused")}
                  >
                    <Pause className="h-3 w-3" />
                    Pause
                  </Button>
                )}
                {c.status !== "Archived" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCampaignStatus(c, "Archived")}
                  >
                    <Archive className="h-3 w-3" />
                    Archive
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Main Split: Left Drafts/Generator Controls, Right Editor */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Generator & Saved Drafts */}
        <div className="space-y-5 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-600" />
                AI Cold Email Generator
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Target Founder / Contact
                </label>
                <select
                  value={selectedContactId}
                  onChange={(e) => setSelectedContactId(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Select a contact...</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} — {c.startup.name} ({Math.round(c.match_score ?? 0)}%)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Tone</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTone(t)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        tone === t
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  Optional Custom Angle
                </label>
                <input
                  value={customAngle}
                  onChange={(e) => setCustomAngle(e.target.value)}
                  placeholder="e.g. Mention interest in Indic speech models"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-xs"
                />
              </div>

              <Button
                className="w-full"
                onClick={() => handleGenerate()}
                disabled={generating || !selectedContactId}
              >
                {generating ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {activeDraft ? "Generate / Regenerate Draft" : "Generate Personalized Email"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Saved Email Drafts ({drafts.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 max-h-96 overflow-y-auto">
              {loading ? (
                <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
              ) : drafts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No drafts yet. Select a contact above and click Generate.
                </p>
              ) : (
                drafts.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => selectDraft(d)}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      activeDraft?.id === d.id
                        ? "border-blue-600 bg-blue-50/40"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {d.contact?.full_name} · {d.contact?.startup.name}
                      </span>
                      <Badge
                        variant={
                          d.status === "Sent to Self"
                            ? "emerald"
                            : d.status === "Ready"
                            ? "blue"
                            : "slate"
                        }
                      >
                        {d.status}
                      </Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 truncate">
                      {d.subject}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Editor & Fact Attribution */}
        <div className="lg:col-span-8">
          {!activeDraft ? (
            <Card className="flex h-full min-h-[420px] flex-col items-center justify-center p-12 text-center">
              <Mail className="h-12 w-12 text-slate-300" />
              <h3 className="mt-4 font-display text-lg font-semibold text-slate-900">
                Select or generate an email draft
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Choose a startup founder on the left to generate a grounded, personalized cold email and test-send it safely to your own inbox.
              </p>
            </Card>
          ) : (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Draft for {activeDraft.contact?.full_name}
                    </h2>
                    <Badge variant="violet">{activeDraft.tone}</Badge>
                    <Badge variant="slate">{activeDraft.generation_mode}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeDraft.contact?.designation} at {activeDraft.contact?.startup.name}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      wordCount >= 80 && wordCount <= 150 ? "emerald" : "amber"
                    }
                  >
                    {wordCount} words {wordCount >= 80 && wordCount <= 150 ? "(Ideal)" : "(Target 80–150)"}
                  </Badge>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Subject</label>
                <input
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-medium focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Email Body</label>
                <textarea
                  rows={10}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-4 text-sm leading-relaxed focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handleSaveDraft("Draft")}
                    disabled={savingDraft}
                  >
                    <Save className="h-4 w-4" />
                    Save Draft
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleSaveDraft("Ready")}
                    disabled={savingDraft}
                  >
                    <Check className="h-4 w-4" />
                    Mark Ready
                  </Button>
                  <Button variant="outline" onClick={handleCopy}>
                    <Copy className="h-4 w-4" />
                    Copy
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => handleDeleteDraft(activeDraft.id)}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    Discard
                  </Button>
                </div>

                <Button
                  variant="primary"
                  onClick={() => {
                    setTestResult(null);
                    setPreviewOpen(true);
                  }}
                >
                  <Send className="h-4 w-4" />
                  Preview &amp; Test-Send to Self
                </Button>
              </div>

              {/* Personalization Grounding Facts */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Your Facts Used
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(activeDraft.personalization_facts?.user_facts_used || []).map(
                      (fact, i) => (
                        <li key={i}>• {fact}</li>
                      )
                    )}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Verified Recipient Facts Used
                  </h4>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {(activeDraft.personalization_facts?.recipient_facts_used || []).map(
                      (fact, i) => (
                        <li key={i}>• {fact}</li>
                      )
                    )}
                  </ul>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Create Campaign Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Outreach Campaign"
        subtitle="Group target founders and manage personalized drafts cleanly."
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Campaign Name</label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Bengaluru GenAI Startups — Summer 2027"
              className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Target Role</label>
              <input
                value={newTargetRole}
                onChange={(e) => setNewTargetRole(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Default Tone</label>
              <select
                value={newTone}
                onChange={(e) => setNewTone(e.target.value as (typeof TONES)[number])}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Campaign Goal</label>
            <textarea
              rows={2}
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              placeholder="Request 15-min informational chats with AI & SaaS founders..."
              className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Select Contacts ({newContactIds.length} selected)
            </label>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1">
              {contacts.map((c) => {
                const checked = newContactIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewContactIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                      />
                      <span className="font-medium text-slate-800">{c.full_name}</span>
                      <span className="text-slate-500">({c.startup.name})</span>
                    </span>
                    <Badge variant="blue">{Math.round(c.match_score ?? 0)}%</Badge>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Campaign</Button>
          </div>
        </form>
      </Modal>

      {/* Safe Test-Send Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Safe Email Preview & Test-Send"
        subtitle="For assignment safety, test sends only ever go to your own verified account email."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <div className="font-semibold">
                Safe Self-Test Mode · Recipient: {user?.email}
              </div>
              <div className="mt-0.5 text-emerald-800">
                {smtpConfigured
                  ? "External founders are never emailed. Clicking below will send a test email via SMTP to your own inbox."
                  : "External founders are never emailed. Clicking below marks the draft Sent to Self and saves a downloadable .EML copy addressed solely to your email."}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
            <div>
              <span className="text-xs font-semibold text-slate-500">TO (SELF ONLY): </span>
              <span className="font-mono text-xs text-slate-900">{user?.email}</span>
            </div>
            <div>
              <span className="text-xs font-semibold text-slate-500">SUBJECT: </span>
              <span className="font-medium text-slate-900">{editSubject}</span>
            </div>
            <div className="border-t border-slate-200 pt-2 whitespace-pre-wrap text-slate-700 leading-relaxed max-h-56 overflow-y-auto">
              {editBody}
            </div>
          </div>

          {testResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-emerald-950">
                    {testResult.delivered_via === "smtp"
                      ? `Test email sent to ${testResult.recipient_email}`
                      : `Test email recorded for ${testResult.recipient_email}`}
                  </div>
                  <div className="text-emerald-800">{testResult.safety_note}</div>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadEml(
                    testResult.eml_content,
                    `outreachiq_test_${activeDraft?.id || "draft"}.eml`
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                Download .EML File
              </Button>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPreviewOpen(false)}>
              {testResult ? "Done" : "Close"}
            </Button>
            {!testResult && (
              <Button onClick={handleTestSend} disabled={testSending}>
                <Send className="h-4 w-4" />
                {testSending
                  ? "Sending..."
                  : `Send Safe Test to ${user?.email}`}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
