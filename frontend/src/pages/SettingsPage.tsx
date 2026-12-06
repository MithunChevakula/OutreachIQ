import React, { useState } from "react";
import { Cpu, ShieldCheck, User } from "lucide-react";
import { api } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { DashboardStats } from "@/types";

export function SettingsPage({ stats }: { stats: DashboardStats | null }) {
  const { user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [saving, setSaving] = useState(false);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMe({ full_name: fullName });
      await refreshUser();
      showToast("Account details updated.", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your OutreachIQ account, inspect local AI engine availability, and review safety rules.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveAccount} className="space-y-4 max-w-md">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Verified Account Email</label>
              <input
                disabled
                value={user?.email || ""}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Account"}
              </Button>
              <Button type="button" variant="outline" onClick={logout}>
                Sign Out
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-violet-600" />
            Open-Source AI &amp; Matching Runtime
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
            <div>
              <div className="font-medium text-slate-900">Ollama Local LLM Inference</div>
              <div className="text-xs text-slate-500">
                Used for resume structuring and email generation when running locally; deterministic templates activate automatically if offline.
              </div>
            </div>
            <Badge variant={stats?.ollama_available ? "emerald" : "slate"}>
              {stats?.ollama_available ? "Connected" : "Fallback Active"}
            </Badge>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
            <div>
              <div className="font-medium text-slate-900">Semantic Similarity Engine</div>
              <div className="text-xs text-slate-500">
                Uses Scikit-learn TF-IDF + weighted feature matching by default, or Sentence Transformers when enabled.
              </div>
            </div>
            <Badge variant={stats?.embeddings_enabled ? "emerald" : "blue"}>
              {stats?.embeddings_enabled ? "SentenceTransformers" : "TF-IDF + Weighted"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Outreach Safety &amp; Data Integrity Policy
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-600">
          <p>• Test emails are strictly restricted to your own authenticated email address ({user?.email}).</p>
          <p>• Founder emails are never guessed or fabricated; only published company contacts with recorded source URLs are stored.</p>
          <p>• Your resume, profile, drafts, and outreach history are isolated to your account.</p>
        </CardContent>
      </Card>
    </div>
  );
}
