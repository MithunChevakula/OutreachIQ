import { useCallback, useEffect, useState } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ToastProvider, useToast } from "@/hooks/useToast";
import { AppShell, type NavTab } from "@/layouts/AppShell";
import { api } from "@/services/api";
import { AuthPage } from "@/pages/AuthPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { DiscoverStartupsPage } from "@/pages/DiscoverStartupsPage";
import { PeopleMatchesPage } from "@/pages/PeopleMatchesPage";
import { CampaignsPage } from "@/pages/CampaignsPage";
import { OutreachTrackerPage } from "@/pages/OutreachTrackerPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ContactProfileModal } from "@/components/ContactProfileModal";
import type { Contact, DashboardStats } from "@/types";

function Workspace() {
  const { user, loading } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [globalSearch, setGlobalSearch] = useState("");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [preselectedEmailContact, setPreselectedEmailContact] = useState<Contact | null>(null);
  const [selectedStartupId, setSelectedStartupId] = useState<number | null>(null);

  const loadStats = useCallback(async () => {
    if (!user) return;
    setStatsLoading(true);
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch {
      // handled gracefully
    } finally {
      setStatsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user, activeTab, loadStats]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">Loading OutreachIQ...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  const handleGenerateEmail = (contact: Contact) => {
    setPreselectedEmailContact(contact);
    setActiveTab("campaigns");
  };

  const handleToggleSaveContact = async (contactId: number) => {
    try {
      const res = await api.toggleSaveContact(contactId);
      if (selectedContact?.id === contactId) {
        setSelectedContact({ ...selectedContact, is_saved: res.saved });
      }
      showToast(res.saved ? "Contact saved." : "Removed from saved contacts.", "info");
      loadStats();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save contact", "error");
    }
  };

  const handleTrackOutreach = async (contactId: number) => {
    try {
      await api.trackContact(contactId);
      showToast("Added to Outreach Tracker.", "success");
      setSelectedContact(null);
      setActiveTab("tracker");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to track contact", "error");
    }
  };

  return (
    <AppShell
      activeTab={activeTab}
      onNavigate={setActiveTab}
      globalSearch={globalSearch}
      onGlobalSearchChange={setGlobalSearch}
      pendingFollowUps={stats?.follow_ups_pending ?? 0}
      profileCompletion={stats?.profile_completion ?? 0}
    >
      {activeTab === "overview" && (
        <OverviewPage
          stats={stats}
          loading={statsLoading}
          onNavigate={setActiveTab}
          onSelectContact={setSelectedContact}
          onGenerateEmail={handleGenerateEmail}
        />
      )}

      {activeTab === "profile" && (
        <ProfilePage
          onProfileSaved={() => {
            loadStats();
          }}
        />
      )}

      {activeTab === "startups" && (
        <DiscoverStartupsPage
          globalSearch={globalSearch}
          selectedStartupId={selectedStartupId}
          onClearSelectedStartup={() => setSelectedStartupId(null)}
          onSelectContact={setSelectedContact}
          onGenerateEmail={handleGenerateEmail}
        />
      )}

      {activeTab === "matches" && (
        <PeopleMatchesPage
          globalSearch={globalSearch}
          onSelectContact={setSelectedContact}
          onGenerateEmail={handleGenerateEmail}
        />
      )}

      {activeTab === "campaigns" && (
        <CampaignsPage
          preselectedContact={preselectedEmailContact}
          onClearPreselectedContact={() => setPreselectedEmailContact(null)}
          smtpConfigured={stats?.smtp_configured ?? false}
        />
      )}

      {activeTab === "tracker" && (
        <OutreachTrackerPage
          globalSearch={globalSearch}
          onSelectContact={setSelectedContact}
          onGenerateEmail={handleGenerateEmail}
        />
      )}

      {activeTab === "settings" && <SettingsPage stats={stats} />}

      <ContactProfileModal
        contact={selectedContact}
        open={Boolean(selectedContact)}
        onClose={() => setSelectedContact(null)}
        onToggleSave={handleToggleSaveContact}
        onGenerateEmail={handleGenerateEmail}
        onTrackOutreach={handleTrackOutreach}
        onViewCompany={(startupId) => {
          setSelectedStartupId(startupId);
          setActiveTab("startups");
        }}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Workspace />
      </AuthProvider>
    </ToastProvider>
  );
}
