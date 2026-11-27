import { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, AlertTriangle } from 'lucide-react';
import {
  CITY_WARDS,
  ISSUE_CATEGORIES,
  getSubDistricts,
} from './types';
import type {
  AuthUser,
  IssueStatus,
  PublicIssue,
  TamilNaduDistrict,
  UserRole,
} from './types';
import { Navbar } from './components/Navbar';
import type { ActiveTab } from './components/Navbar';
import { IssueCard } from './components/IssueCard';
import { DistrictMap } from './components/DistrictMap';
import { IssueDetailModal } from './components/IssueDetailModal';
import { ReportIssueModal } from './components/ReportIssueModal';
import { TriageDesk } from './components/TriageDesk';
import { TrackReportView } from './components/TrackReportView';
import { AuthModal } from './components/AuthModal';
import type { AuthMode } from './components/AuthModal';
import { fetchIssues, setAuthToken, toggleUpvote } from './utils/api';

type SortMode = 'upvotes' | 'newest' | 'priority';

const PRIORITY_RANK: Record<string, number> = {
  'Safety Hazard': 3,
  Elevated: 2,
  Routine: 1,
};

interface AuthModalState {
  open: boolean;
  mode: AuthMode;
  role: UserRole;
  notice?: string | null;
  pendingAction?: 'report' | null;
}

export default function App() {
  const [issues, setIssues] = useState<PublicIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authModal, setAuthModal] = useState<AuthModalState>({
    open: false,
    mode: 'login',
    role: 'citizen',
    notice: null,
    pendingAction: null,
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [statusFilter, setStatusFilter] = useState<'All' | IssueStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [wardFilter, setWardFilter] = useState<string>('All');
  const [subDistrictFilter, setSubDistrictFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('upvotes');

  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  const loadIssues = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchIssues();
      setIssues(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load neighborhood reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadIssues();
  }, []);

  const selectedIssue = useMemo(
    () => issues.find((item) => item.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const openAuthModal = (opts?: {
    mode?: AuthMode;
    role?: UserRole;
    notice?: string | null;
    pendingAction?: 'report' | null;
  }) => {
    setAuthModal({
      open: true,
      mode: opts?.mode ?? 'login',
      role: opts?.role ?? 'citizen',
      notice: opts?.notice ?? null,
      pendingAction: opts?.pendingAction ?? null,
    });
  };

  const handleOpenReport = () => {
    if (!currentUser) {
      openAuthModal({
        mode: 'login',
        role: 'citizen',
        notice: 'Sign in or create a Citizen or Employee account to submit a problem report.',
        pendingAction: 'report',
      });
      return;
    }
    setShowReportModal(true);
  };

  const handleAuthenticated = (user: AuthUser) => {
    const shouldOpenReport = authModal.pendingAction === 'report';
    setCurrentUser(user);
    setAuthModal((prev) => ({ ...prev, open: false, notice: null, pendingAction: null }));
    void loadIssues();
    if (shouldOpenReport) {
      setShowReportModal(true);
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setShowReportModal(false);
    void loadIssues();
  };

  const handleIssueUpdated = (updated: PublicIssue) => {
    setIssues((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleIssueCreated = (created: PublicIssue) => {
    setIssues((prev) => [created, ...prev]);
  };

  const handleToggleUpvote = async (issueId: string) => {
    if (!currentUser) {
      openAuthModal({
        mode: 'login',
        role: 'citizen',
        notice: 'Sign in as a Citizen or Municipal Employee to verify reported problems.',
      });
      return;
    }

    setIssues((prev) =>
      prev.map((item) => {
        if (item.id !== issueId) return item;
        const nextVoted = !item.hasUpvoted;
        return {
          ...item,
          hasUpvoted: nextVoted,
          upvotes: Math.max(0, item.upvotes + (nextVoted ? 1 : -1)),
        };
      })
    );
    try {
      const updated = await toggleUpvote(issueId);
      handleIssueUpdated(updated);
    } catch {
      void loadIssues();
    }
  };

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = issues.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (wardFilter !== 'All' && item.ward !== wardFilter) return false;
      if (subDistrictFilter !== 'All' && item.subDistrict !== subDistrictFilter) return false;
      if (q) {
        const hay = `${item.trackingId} ${item.title} ${item.description} ${item.address} ${item.ward} ${item.subDistrict ?? ''} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'upvotes') {
        return b.upvotes - a.upvotes;
      }
      if (sortMode === 'priority') {
        const pDiff = (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0);
        if (pDiff !== 0) return pDiff;
        return b.upvotes - a.upvotes;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [issues, statusFilter, categoryFilter, wardFilter, subDistrictFilter, searchQuery, sortMode]);

  const stats = useMemo(() => {
    const openCount = issues.filter((i) => i.status === 'Open').length;
    const inProgressCount = issues.filter((i) => i.status === 'In Progress').length;
    const resolvedItems = issues.filter((i) => i.status === 'Resolved');
    const resolvedCount = resolvedItems.length;

    let avgDays = '—';
    const durations = resolvedItems
      .map((i) => {
        if (!i.resolvedAt) return null;
        const ms = new Date(i.resolvedAt).getTime() - new Date(i.createdAt).getTime();
        return ms > 0 ? ms / 86400000 : null;
      })
      .filter((v): v is number => v !== null);

    if (durations.length > 0) {
      const mean = durations.reduce((acc, v) => acc + v, 0) / durations.length;
      avgDays = `${mean.toFixed(1)} days`;
    }

    return { openCount, inProgressCount, resolvedCount, avgDays };
  }, [issues]);

  const resetFilters = () => {
    setStatusFilter('All');
    setCategoryFilter('All');
    setWardFilter('All');
    setSubDistrictFilter('All');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        currentUser={currentUser}
        onSelectTab={setActiveTab}
        onOpenReport={handleOpenReport}
        onOpenAuth={() => openAuthModal({ mode: 'login', role: 'citizen' })}
        onSignOut={handleSignOut}
      />

      {/* Account Identity Strip (placed below header per Top Bar Contract) */}
      <div className="bg-slate-100 border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          {currentUser ? (
            <div className="flex flex-wrap items-center gap-2">
              <span>
                Signed in as <strong className="text-slate-900">{currentUser.name}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">
                {currentUser.role === 'employee'
                  ? `Municipal Employee (${currentUser.department})`
                  : `Citizen (${currentUser.ward || 'Tamil Nadu'}${
                      currentUser.subDistrict ? ` · ${currentUser.subDistrict}` : ''
                    })`}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span>Browsing public neighborhood ledger</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'login', role: 'citizen' })}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Citizen Sign In / Sign Up
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: 'login', role: 'employee' })}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Employee Sign In / Sign Up
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenReport}
            className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Report a Problem
          </button>
        </div>
      </div>

      <main className="flex-1">
        {/* Hero Split + 4-Column Summary Strip */}
        {activeTab === 'feed' && (
          <section className="bg-white border-b border-slate-200">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 lg:py-10 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Left Proposition */}
                <div className="lg:col-span-6 flex flex-col justify-center py-2">
                  <p className="text-xs font-semibold text-blue-700 tracking-wide mb-2.5">
                    Tamil Nadu Public Works &amp; Civic Ledger
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 leading-[1.12] tracking-tight text-balance">
                    Report local street, lighting, and drainage problems across all 38 districts of Tamil Nadu.
                  </h1>
                  <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                    Pin the exact district and street, attach a field photo, and follow every dispatch update from submission through repair. Citizens verify active hazards while municipal employees manage crew dispatch.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={handleOpenReport}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    >
                      Report a Problem
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('track')}
                      className="px-4 py-2.5 text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Look up tracking ID
                    </button>
                  </div>
                </div>

                {/* Right Editorial Visual */}
                <div className="lg:col-span-6">
                  <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    {!heroImgError ? (
                      <img
                        src="/src/assets/images/hero_civic_street_1795775227922.jpg"
                        alt="Urban street intersection in Tamil Nadu with crosswalks and street trees"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-200 to-slate-100 flex items-center justify-center text-slate-500 text-sm">
                        Tamil Nadu · 38 Districts Civic Network
                      </div>
                    )}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
                      <span className="font-medium">
                        Tamil Nadu Civic Portal · All 38 Districts Covered
                      </span>
                      <span className="font-mono text-white/90 tabular-nums">
                        Public Works Portal
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-column Summary Strip below hero split */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                <div className="py-2">
                  <div className="text-xs text-slate-500">Open Reports</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.openCount}
                  </div>
                </div>
                <div className="py-2">
                  <div className="text-xs text-slate-500">Crews In Progress</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.inProgressCount}
                  </div>
                </div>
                <div className="py-2">
                  <div className="text-xs text-slate-500">Resolved Issues</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.resolvedCount}
                  </div>
                </div>
                <div className="py-2">
                  <div className="text-xs text-slate-500">Average Turnaround</div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.avgDays}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Main Workspace Container */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
          {activeTab === 'feed' && (
            <div className="space-y-6">
              {/* Toolbar */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Interactive segmented status tabs */}
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                    {(['All', 'Open', 'In Progress', 'Resolved'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          statusFilter === tab
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab === 'All' ? 'All Reports' : tab}
                      </button>
                    ))}
                  </div>

                  {/* Search & Dropdown filters */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 sm:w-56">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search street or ID..."
                        aria-label="Search reports by keyword, street, or tracking ID"
                        className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                      />
                    </div>

                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      aria-label="Filter by category"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
                    >
                      <option value="All">All Categories</option>
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>

                    <select
                      value={wardFilter}
                      onChange={(e) => {
                        setWardFilter(e.target.value);
                        setSubDistrictFilter('All');
                      }}
                      aria-label="Filter by Tamil Nadu district"
                      className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
                    >
                      <option value="All">All Districts (TN)</option>
                      {CITY_WARDS.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>

                    {wardFilter !== 'All' && (
                      <select
                        value={subDistrictFilter}
                        onChange={(e) => setSubDistrictFilter(e.target.value)}
                        aria-label="Filter by sub-district"
                        className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
                      >
                        <option value="All">All Sub-Districts</option>
                        {getSubDistricts(wardFilter as TamilNaduDistrict).map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    )}

                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        aria-label="Sort reports"
                        className="text-xs bg-transparent text-slate-700 font-medium focus:outline-none cursor-pointer"
                      >
                        <option value="upvotes">Most Verified</option>
                        <option value="newest">Newest First</option>
                        <option value="priority">Safety Priority</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Error State */}
              {error && (
                <div className="bg-white border border-red-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 text-sm text-red-800">
                    <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadIssues()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Loading Skeletons */}
              {loading && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="bg-white border border-slate-200 rounded-xl p-5 h-52 animate-pulse"
                    >
                      <div className="h-3 w-40 bg-slate-200 rounded mb-4" />
                      <div className="h-5 w-3/4 bg-slate-200 rounded mb-2" />
                      <div className="h-4 w-full bg-slate-100 rounded mb-2" />
                      <div className="h-4 w-2/3 bg-slate-100 rounded" />
                    </div>
                  ))}
                </div>
              )}

              {/* Populated Feed */}
              {!loading && !error && filteredIssues.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredIssues.map((issue) => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      onSelect={(item) => setSelectedIssueId(item.id)}
                      onToggleUpvote={handleToggleUpvote}
                    />
                  ))}
                </div>
              )}

              {/* Empty State */}
              {!loading && !error && filteredIssues.length === 0 && (
                <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center max-w-xl mx-auto">
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {issues.length === 0
                      ? 'No problems reported yet'
                      : 'No matching reports found'}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {issues.length === 0
                      ? 'Be the first resident or crew member to log a local street, lighting, or park issue.'
                      : 'Adjust your district, category, or search filters, or submit a new local issue for municipal inspection.'}
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-3">
                    {issues.length > 0 && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleOpenReport}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                    >
                      Report a Problem
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'map' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Tamil Nadu District Problem Map
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Statewide overview of open, in-progress, and resolved local issues across all 38 districts of Tamil Nadu.
                  </p>
                </div>
              </div>
              <DistrictMap
                issues={issues}
                mode="explore"
                onSelectIssue={(item) => setSelectedIssueId(item.id)}
                onToggleUpvote={handleToggleUpvote}
                onRequestReport={handleOpenReport}
              />
            </div>
          )}

          {activeTab === 'track' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Track Your Report
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Check current dispatch status, crew assignments, and inspection logs by tracking ID.
                </p>
              </div>
              <TrackReportView
                allIssues={issues}
                onInspectIssue={(item) => setSelectedIssueId(item.id)}
              />
            </div>
          )}

          {activeTab === 'triage' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Municipal Triage Desk
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Assign public works departments, escalate safety hazards, and publish crew resolution updates.
                </p>
              </div>
              <TriageDesk
                issues={issues}
                currentUser={currentUser}
                onIssueUpdated={handleIssueUpdated}
                onInspectIssue={(item) => setSelectedIssueId(item.id)}
                onOpenEmployeeAuth={(mode) =>
                  openAuthModal({
                    mode,
                    role: 'employee',
                    notice: 'Sign in or register as a Municipal Employee to manage crew dispatch.',
                  })
                }
              />
            </div>
          )}
        </section>
      </main>

      {/* Quiet Civic Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display font-semibold text-slate-900">CivicLedger</span>
            <span aria-hidden="true">·</span>
            <span>Tamil Nadu Civic Problem Reporting Portal</span>
          </div>
          <p className="text-slate-600">
            For life-threatening emergencies, active gas leaks, or downed live wires, call 112 immediately.
          </p>
        </div>
      </footer>

      {selectedIssue && (
        <IssueDetailModal
          issue={selectedIssue}
          currentUser={currentUser}
          onClose={() => setSelectedIssueId(null)}
          onToggleUpvote={handleToggleUpvote}
          onIssueUpdated={handleIssueUpdated}
          onRequestAuth={(notice) =>
            openAuthModal({
              mode: 'login',
              role: 'citizen',
              notice,
            })
          }
        />
      )}

      {showReportModal && currentUser && (
        <ReportIssueModal
          currentUser={currentUser}
          onClose={() => setShowReportModal(false)}
          onCreated={handleIssueCreated}
        />
      )}

      {authModal.open && (
        <AuthModal
          initialMode={authModal.mode}
          initialRole={authModal.role}
          contextNotice={authModal.notice}
          onClose={() =>
            setAuthModal((prev) => ({ ...prev, open: false, notice: null, pendingAction: null }))
          }
          onAuthenticated={handleAuthenticated}
        />
      )}
    </div>
  );
}
