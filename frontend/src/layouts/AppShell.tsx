import React, { useState } from "react";
import {
  Bell,
  Building2,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/Badge";

export type NavTab =
  | "overview"
  | "profile"
  | "startups"
  | "matches"
  | "campaigns"
  | "tracker"
  | "settings";

interface AppShellProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  pendingFollowUps?: number;
  profileCompletion?: number;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "profile", label: "My Profile", icon: UserCheck },
  { id: "startups", label: "Discover Startups", icon: Building2 },
  { id: "matches", label: "People & Matches", icon: Users },
  { id: "campaigns", label: "Email Campaigns", icon: Mail },
  { id: "tracker", label: "Outreach Tracker", icon: Radar },
  { id: "settings", label: "Settings", icon: Settings },
];

export function AppShell({
  activeTab,
  onNavigate,
  globalSearch,
  onGlobalSearchChange,
  pendingFollowUps = 0,
  profileCompletion = 0,
  children,
}: AppShellProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const initials = (user?.full_name || "OI")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && globalSearch.trim()) {
      if (activeTab !== "startups" && activeTab !== "matches") {
        onNavigate("startups");
      }
    }
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200/80 px-3 py-5">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-3 pb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-violet-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-base font-bold text-slate-900 leading-none">
              OutreachIQ
            </div>
            <p className="mt-1 text-[11px] font-medium text-indigo-600/80">
              Indian Startup Outreach
            </p>
          </div>
        </div>

        {/* Nav */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50/70 text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:bg-slate-100/70 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-indigo-600" : "text-slate-400"
                    }`}
                  />
                  {item.label}
                </span>
                {item.id === "tracker" && pendingFollowUps > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                    {pendingFollowUps}
                  </span>
                )}
                {item.id === "profile" && profileCompletion < 100 && (
                  <span className="text-[11px] font-semibold text-slate-400">
                    {profileCompletion}%
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Safe Guardrail Card */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Safe Mode Active
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Test sends are locked exclusively to your own verified email address. Real founders are never contacted automatically.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full bg-white">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Nav */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => onGlobalSearchChange(e.target.value)}
                onKeyDown={handleSearchKey}
                placeholder="Search startups, founders, skills (e.g. Sarvam, PyTorch)..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user?.is_demo && (
              <Badge variant="violet" className="hidden sm:inline-flex">
                Demo Workspace
              </Badge>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileMenuOpen(false);
                }}
                className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {(pendingFollowUps > 0 || profileCompletion < 70) && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-blue-600" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-elevated z-40">
                  <div className="text-xs font-semibold text-slate-900 px-1 pb-2 border-b border-slate-100">
                    Notifications
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    {profileCompletion < 100 && (
                      <button
                        onClick={() => {
                          onNavigate("profile");
                          setNotifOpen(false);
                        }}
                        className="w-full rounded-lg bg-blue-50/70 p-2.5 text-left hover:bg-blue-50"
                      >
                        <div className="font-medium text-blue-900">
                          Profile is {profileCompletion}% complete
                        </div>
                        <div className="text-blue-700 mt-0.5">
                          Upload a PDF resume or add projects to sharpen match rankings.
                        </div>
                      </button>
                    )}
                    {pendingFollowUps > 0 ? (
                      <button
                        onClick={() => {
                          onNavigate("tracker");
                          setNotifOpen(false);
                        }}
                        className="w-full rounded-lg bg-amber-50/80 p-2.5 text-left hover:bg-amber-50"
                      >
                        <div className="font-medium text-amber-900">
                          {pendingFollowUps} follow-up(s) marked pending
                        </div>
                        <div className="text-amber-700 mt-0.5">
                          Open Outreach Tracker to review dates and notes.
                        </div>
                      </button>
                    ) : (
                      <div className="rounded-lg bg-slate-50 p-2.5 text-slate-600">
                        All outreach threads are up to date.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => onNavigate("settings")}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>

            {/* User menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-semibold text-white">
                  {initials}
                </div>
                <span className="hidden text-xs font-medium text-slate-800 sm:inline">
                  {user?.full_name}
                </span>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-elevated z-40">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {user?.full_name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {user?.email}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      onNavigate("profile");
                      setProfileMenuOpen(false);
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <UserCheck className="h-4 w-4 text-slate-400" />
                    My Profile ({profileCompletion}%)
                  </button>
                  <button
                    onClick={() => {
                      onNavigate("settings");
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Settings className="h-4 w-4 text-slate-400" />
                    Settings
                  </button>
                  <button
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
