import type {
  Campaign,
  Contact,
  DashboardStats,
  EmailDraft,
  MatchItem,
  OutreachEvent,
  Profile,
  ResumeExtractResponse,
  Startup,
  TestSendResponse,
  User,
} from "@/types";

const API_BASE = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "outreachiq_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.message || detail;
    } catch {
      // ignore parse failure
    }
    if (res.status === 401 && path !== "/auth/login" && path !== "/auth/register") {
      setStoredToken(null);
      window.dispatchEvent(new Event("outreachiq:unauthorized"));
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  register: (payload: { full_name: string; email: string; password: string }) =>
    request<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  demoLogin: () =>
    request<{ access_token: string; user: User }>("/auth/demo", {
      method: "POST",
    }),

  getMe: () => request<User>("/auth/me"),

  updateMe: (payload: { full_name: string }) =>
    request<User>("/auth/me", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Profile
  getProfile: () => request<Profile>("/profile"),

  updateProfile: (payload: Partial<Profile>) =>
    request<Profile>("/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  uploadResume: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<ResumeExtractResponse>("/profile/resume", {
      method: "POST",
      body: formData,
    });
  },

  // Startups
  listStartups: (params?: Record<string, string | boolean | undefined>) => {
    const search = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== false) {
          search.set(k, String(v));
        }
      });
    }
    const qs = search.toString();
    return request<Startup[]>(`/startups${qs ? `?${qs}` : ""}`);
  },

  getStartup: (id: number) => request<Startup>(`/startups/${id}`),

  toggleSaveStartup: (id: number) =>
    request<{ saved: boolean; startup_id: number }>(`/startups/${id}/save`, {
      method: "POST",
    }),

  importStartupsCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<{
      startups_added: number;
      startups_updated: number;
      contacts_added: number;
      rows_skipped: number;
      errors: string[];
    }>("/startups/import", {
      method: "POST",
      body: formData,
    });
  },

  // Contacts
  listContacts: (params?: Record<string, string | boolean | undefined>) => {
    const search = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== false) {
          search.set(k, String(v));
        }
      });
    }
    const qs = search.toString();
    return request<Contact[]>(`/contacts${qs ? `?${qs}` : ""}`);
  },

  getContact: (id: number) => request<Contact>(`/contacts/${id}`),

  toggleSaveContact: (id: number) =>
    request<{ saved: boolean; contact_id: number }>(`/contacts/${id}/save`, {
      method: "POST",
    }),

  // Matches
  listMatches: () => request<MatchItem[]>("/matches"),

  recalculateMatches: () =>
    request<{ matches_updated: number; engine_mode: string; top_score: number }>(
      "/matches/recalculate",
      { method: "POST" }
    ),

  // Emails
  generateEmail: (payload: {
    contact_id: number;
    campaign_id?: number | null;
    tone: string;
    custom_angle?: string;
  }) =>
    request<EmailDraft>("/emails/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listDrafts: (params?: { contact_id?: number; campaign_id?: number }) => {
    const search = new URLSearchParams();
    if (params?.contact_id) search.set("contact_id", String(params.contact_id));
    if (params?.campaign_id) search.set("campaign_id", String(params.campaign_id));
    const qs = search.toString();
    return request<EmailDraft[]>(`/emails${qs ? `?${qs}` : ""}`);
  },

  updateDraft: (
    id: number,
    payload: { subject?: string; body?: string; tone?: string; status?: string; campaign_id?: number | null }
  ) =>
    request<EmailDraft>(`/emails/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteDraft: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/emails/${id}`, {
      method: "DELETE",
    }),

  testSendDraft: (id: number) =>
    request<TestSendResponse>(`/emails/${id}/test-send`, {
      method: "POST",
    }),

  // Campaigns
  listCampaigns: () => request<Campaign[]>("/campaigns"),

  createCampaign: (payload: {
    name: string;
    goal: string;
    target_role: string;
    tone: string;
    contact_ids: number[];
  }) =>
    request<Campaign>("/campaigns", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateCampaign: (
    id: number,
    payload: {
      name?: string;
      goal?: string;
      target_role?: string;
      tone?: string;
      status?: string;
      add_contact_ids?: number[];
      remove_contact_id?: number;
    }
  ) =>
    request<Campaign>(`/campaigns/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteCampaign: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/campaigns/${id}`, {
      method: "DELETE",
    }),

  // Outreach Tracker
  listOutreach: (params?: { status?: string; q?: string; campaign_id?: number }) => {
    const search = new URLSearchParams();
    if (params?.status && params.status !== "All") search.set("status", params.status);
    if (params?.q) search.set("q", params.q);
    if (params?.campaign_id) search.set("campaign_id", String(params.campaign_id));
    const qs = search.toString();
    return request<OutreachEvent[]>(`/outreach${qs ? `?${qs}` : ""}`);
  },

  trackContact: (contactId: number) =>
    request<OutreachEvent>(`/outreach/track/${contactId}`, {
      method: "POST",
    }),

  updateOutreach: (
    id: number,
    payload: { status?: string; follow_up_date?: string | null; notes?: string; email_subject?: string }
  ) =>
    request<OutreachEvent>(`/outreach/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Dashboard
  getDashboardStats: () => request<DashboardStats>("/dashboard/stats"),
};
