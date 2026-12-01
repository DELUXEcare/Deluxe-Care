import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  PhoneCall,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { api, type RequestTokens } from '../lib/api';
import type {
  CallbackRequest,
  CaseItem,
  CaseStatus,
  GateStatus,
  PublicInfo,
  User,
} from '../types';
import { CaseChatPanel } from './CaseChatPanel';

interface AdminConsoleProps {
  user: User;
  tokens: RequestTokens;
  gateStatus: GateStatus;
  publicInfo: PublicInfo;
  onGateTokenRefreshed: (newGateToken: string) => void;
  onPublicInfoUpdated: (info: PublicInfo) => void;
  onViewPublicSite: () => void;
  onSignOut: () => void;
}

const CASE_STATUSES: CaseStatus[] = [
  'Submitted',
  'Under Review',
  'Active Resolution',
  'Awaiting Client',
  'Resolved',
];

export function AdminConsole({
  user,
  tokens,
  gateStatus,
  publicInfo,
  onGateTokenRefreshed,
  onPublicInfoUpdated,
  onViewPublicSite,
  onSignOut,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<'cases' | 'callbacks' | 'settings'>('cases');

  // Cases State
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [callbacks, setCallbacks] = useState<CallbackRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | CaseStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editStatus, setEditStatus] = useState<CaseStatus>('Submitted');
  const [editNote, setEditNote] = useState('');
  const [savingCase, setSavingCase] = useState(false);
  const [caseSavedMsg, setCaseSavedMsg] = useState('');

  // Settings State: Change Site Password
  const [currentAdminForSite, setCurrentAdminForSite] = useState('');
  const [newSitePassword, setNewSitePassword] = useState('');
  const [confirmSitePassword, setConfirmSitePassword] = useState('');
  const [sitePassLoading, setSitePassLoading] = useState(false);
  const [sitePassError, setSitePassError] = useState('');
  const [sitePassSuccess, setSitePassSuccess] = useState('');

  // Settings State: Hotline
  const [hotlinePhone, setHotlinePhone] = useState(publicInfo.hotlinePhone);
  const [hotlineHours, setHotlineHours] = useState(publicInfo.hotlineHours);
  const [supportEmail, setSupportEmail] = useState(publicInfo.supportEmail);
  const [hotlineSaving, setHotlineSaving] = useState(false);
  const [hotlineMsg, setHotlineMsg] = useState('');
  const [hotlineErr, setHotlineErr] = useState('');

  // Settings State: Change Admin Password
  const [currAdminPass, setCurrAdminPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [adminPassLoading, setAdminPassLoading] = useState(false);
  const [adminPassMsg, setAdminPassMsg] = useState('');
  const [adminPassErr, setAdminPassErr] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.listCases(tokens), api.listCallbacks(tokens)])
      .then(([casesRes, cbRes]) => {
        if (!active) return;
        setCases(casesRes.cases);
        setCallbacks(cbRes.callbacks);
        if (casesRes.cases.length > 0) {
          const first = casesRes.cases[0];
          setSelectedCaseId((prev) => prev ?? first.id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load admin data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tokens.authToken, tokens.gateToken]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  useEffect(() => {
    if (selectedCase) {
      setEditStatus(selectedCase.status);
      setEditNote(selectedCase.team_note);
      setCaseSavedMsg('');
    }
  }, [selectedCase?.id]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.case_code.toLowerCase().includes(q) ||
          (c.client_name ?? '').toLowerCase().includes(q) ||
          (c.client_email ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cases, statusFilter, searchQuery]);

  async function handleSaveCaseUpdate(e: FormEvent) {
    e.preventDefault();
    if (!selectedCase) return;
    setSavingCase(true);
    setCaseSavedMsg('');
    try {
      const res = await api.updateAdminCase(tokens, selectedCase.id, {
        status: editStatus,
        teamNote: editNote,
      });
      setCases((prev) =>
        prev.map((c) => (c.id === selectedCase.id ? { ...c, ...res.caseItem } : c))
      );
      setCaseSavedMsg('Case status and team note saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update case.');
    } finally {
      setSavingCase(false);
    }
  }

  async function handleCallbackStatus(id: string, status: 'Pending' | 'Contacted' | 'Closed') {
    try {
      await api.updateCallbackStatus(tokens, id, status);
      setCallbacks((prev) => prev.map((cb) => (cb.id === id ? { ...cb, status } : cb)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update callback status.');
    }
  }

  async function handleChangeSitePassword(e: FormEvent) {
    e.preventDefault();
    setSitePassError('');
    setSitePassSuccess('');
    if (newSitePassword.length < 4) {
      setSitePassError('New website password must be at least 4 characters.');
      return;
    }
    if (newSitePassword !== confirmSitePassword) {
      setSitePassError('New passwords do not match.');
      return;
    }

    setSitePassLoading(true);
    try {
      const res = await api.changeSitePassword(tokens, {
        currentAdminPassword: currentAdminForSite,
        newSitePassword,
      });
      onGateTokenRefreshed(res.gateToken);
      setSitePassSuccess(res.message);
      setCurrentAdminForSite('');
      setNewSitePassword('');
      setConfirmSitePassword('');
    } catch (err) {
      setSitePassError(err instanceof Error ? err.message : 'Unable to update site password.');
    } finally {
      setSitePassLoading(false);
    }
  }

  async function handleUpdateHotline(e: FormEvent) {
    e.preventDefault();
    setHotlineErr('');
    setHotlineMsg('');
    setHotlineSaving(true);
    try {
      const res = await api.updateHotline(tokens, {
        hotlinePhone,
        hotlineHours,
        supportEmail,
      });
      onPublicInfoUpdated({
        ...publicInfo,
        hotlinePhone: res.hotlinePhone,
        hotlineHours: res.hotlineHours,
        supportEmail: res.supportEmail,
      });
      setHotlineMsg('Public help desk phone and details updated.');
    } catch (err) {
      setHotlineErr(err instanceof Error ? err.message : 'Unable to update hotline details.');
    } finally {
      setHotlineSaving(false);
    }
  }

  async function handleChangeAdminPassword(e: FormEvent) {
    e.preventDefault();
    setAdminPassErr('');
    setAdminPassMsg('');
    if (newAdminPass.length < 8) {
      setAdminPassErr('New admin password must be at least 8 characters.');
      return;
    }

    setAdminPassLoading(true);
    try {
      const res = await api.changeAdminPassword(tokens, {
        currentPassword: currAdminPass,
        newPassword: newAdminPass,
      });
      setAdminPassMsg(res.message);
      setCurrAdminPass('');
      setNewAdminPass('');
    } catch (err) {
      setAdminPassErr(err instanceof Error ? err.message : 'Unable to update admin password.');
    } finally {
      setAdminPassLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6] flex flex-col">
      <header className="border-b border-amber-500/15 bg-[#0E0B08]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onViewPublicSite}
              className="font-display text-xl font-semibold text-amber-400 whitespace-nowrap shrink-0"
            >
              DELUXE CARE
            </button>
            <span className="hidden sm:inline text-xs text-[#9E8F7D] whitespace-nowrap">
              Admin Command · {user.email}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#16110B] border border-amber-500/20">
              <button
                type="button"
                onClick={() => setActiveTab('cases')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'cases'
                    ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold'
                    : 'text-[#B8AA99] hover:text-[#F5EFE6]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Cases ({cases.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('callbacks')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'callbacks'
                    ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold'
                    : 'text-[#B8AA99] hover:text-[#F5EFE6]'
                }`}
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Callbacks ({callbacks.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'settings'
                    ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold'
                    : 'text-[#B8AA99] hover:text-[#F5EFE6]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Site Password &amp; Settings</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onViewPublicSite}
              className="px-3 py-2 text-xs font-medium text-[#D6C9B8] hover:text-amber-300 whitespace-nowrap"
            >
              Public Page
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B8AA99] hover:text-red-300 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-red-950/60 border border-red-500/40 px-4 py-3 text-xs text-red-200"
          >
            {error}
          </div>
        )}

        {activeTab === 'cases' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-4 space-y-3">
                <h1 className="font-display text-lg font-semibold text-[#F5EFE6]">
                  Client Requests ({filteredCases.length})
                </h1>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#8C7E6E] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search client, code, or title..."
                    aria-label="Search client cases"
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/15 pl-9 pr-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | CaseStatus)}
                  aria-label="Filter by case status"
                  className="w-full rounded-lg bg-[#0B0907] border border-amber-500/15 px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <option value="All">All Statuses</option>
                  {CASE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="space-y-3">
                  <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
                  <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
                </div>
              ) : filteredCases.length === 0 ? (
                <div className="bg-[#14100B] border border-amber-500/15 rounded-xl p-6 text-center text-xs text-[#8C7E6E]">
                  No client cases match your current filter.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredCases.map((c) => {
                    const isSelected = selectedCaseId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCaseId(c.id)}
                        className={`w-full text-left rounded-xl p-4 border transition-colors ${
                          isSelected
                            ? 'bg-[#1C140C] border-amber-400/60'
                            : 'bg-[#14100B] border-amber-500/15 hover:border-amber-500/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono tabular-nums text-amber-400 font-medium">
                            {c.case_code}
                          </span>
                          <span className="text-[#E5D9C8] font-medium">{c.status}</span>
                        </div>
                        <p className="mt-1.5 text-sm font-semibold text-[#F5EFE6] line-clamp-1">
                          {c.title}
                        </p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-[#9E8F7D]">
                          <span className="truncate">{c.client_name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{c.urgency}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>

            <section className="lg:col-span-8">
              {selectedCase ? (
                <div className="space-y-6">
                  <div className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-500/15 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9E8F7D]">
                          <span className="font-mono tabular-nums text-amber-400 font-medium">
                            {selectedCase.case_code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{selectedCase.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>Urgency: {selectedCase.urgency}</span>
                        </div>
                        <h2 className="font-display text-2xl font-semibold text-[#F5EFE6] mt-1">
                          {selectedCase.title}
                        </h2>
                      </div>

                      <div className="text-right text-xs space-y-1">
                        <p className="text-[#F5EFE6] font-semibold">{selectedCase.client_name}</p>
                        <p className="text-[#9E8F7D]">{selectedCase.client_email}</p>
                        <a
                          href={`tel:${(selectedCase.callback_phone || selectedCase.client_phone || '').replace(/[^+\d]/g, '')}`}
                          className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-mono tabular-nums"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>{selectedCase.callback_phone || selectedCase.client_phone}</span>
                        </a>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                      <div>
                        <p className="text-xs font-medium text-orange-400 mb-1">Client Situation</p>
                        <p className="text-[#D6C9B8] leading-relaxed whitespace-pre-wrap">
                          {selectedCase.description}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-orange-400 mb-1">Desired Outcome</p>
                        <p className="text-[#D6C9B8] leading-relaxed">
                          {selectedCase.desired_outcome}
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveCaseUpdate}
                      className="pt-4 border-t border-amber-500/15 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label
                            htmlFor="admin-case-status"
                            className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                          >
                            Update Case Status
                          </label>
                          <select
                            id="admin-case-status"
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as CaseStatus)}
                            className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3 py-2 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          >
                            {CASE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="admin-team-note"
                            className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                          >
                            Visible Client Status Note
                          </label>
                          <input
                            id="admin-team-note"
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Write an official progress note visible on the client's case card..."
                            className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {caseSavedMsg ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{caseSavedMsg}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-[#8C7E6E]">
                            Client receives status updates immediately.
                          </span>
                        )}
                        <button
                          type="submit"
                          disabled={savingCase}
                          className="px-5 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                        >
                          {savingCase ? 'Saving...' : 'Save Status Update'}
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Private Case Chat */}
                  <CaseChatPanel
                    caseId={selectedCase.id}
                    caseCode={selectedCase.case_code}
                    tokens={tokens}
                    currentUser={user}
                  />
                </div>
              ) : (
                <div className="bg-[#14100B] border border-amber-500/15 rounded-2xl p-10 text-center text-sm text-[#8C7E6E]">
                  Select a client case on the left to review details and reply in Case Chat.
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'callbacks' && (
          <div className="bg-[#14100B] border border-amber-500/20 rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-amber-500/15">
              <h1 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                Public Callback Desk Requests
              </h1>
              <p className="text-xs text-[#B8AA99] mt-1">
                Visitors who requested a telephone call from the DELUXE CARE public page.
              </p>
            </div>

            {callbacks.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#8C7E6E]">
                No callback requests yet.
              </div>
            ) : (
              <div className="divide-y divide-amber-500/10">
                {callbacks.map((cb) => (
                  <div
                    key={cb.id}
                    className="p-6 flex flex-wrap items-start justify-between gap-6"
                  >
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#9E8F7D]">
                        <span className="text-sm font-semibold text-[#F5EFE6]">{cb.name}</span>
                        <span aria-hidden="true">·</span>
                        <a
                          href={`tel:${cb.phone.replace(/[^+\d]/g, '')}`}
                          className="font-mono tabular-nums text-amber-300 hover:underline"
                        >
                          {cb.phone}
                        </a>
                        <span aria-hidden="true">·</span>
                        <span>{cb.email}</span>
                      </div>
                      <p className="text-sm text-[#D6C9B8] leading-relaxed">{cb.summary}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(['Pending', 'Contacted', 'Closed'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => handleCallbackStatus(cb.id, status)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            cb.status === status
                              ? 'bg-amber-400 text-[#0B0907] border-amber-400 font-semibold'
                              : 'bg-[#0B0907] text-[#B8AA99] border-amber-500/20 hover:text-[#F5EFE6]'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Change Website Entry Password */}
            <form
              onSubmit={handleChangeSitePassword}
              className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-5"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                    Change Website Entry Password
                  </h2>
                  <p className="text-xs text-[#B8AA99]">
                    Update the password required whenever someone opens the DELUXE CARE website.
                  </p>
                </div>
              </div>

              {gateStatus.envGateManaged ? (
                <div className="rounded-lg bg-amber-950/50 border border-amber-500/30 p-4 text-xs text-amber-200">
                  The website entry password is currently managed by the{' '}
                  <span className="font-mono">SITE_GATE_PASSWORD</span> server secret.
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="curr-admin-for-site"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Current Admin Password ({user.email})
                    </label>
                    <input
                      id="curr-admin-for-site"
                      type="password"
                      value={currentAdminForSite}
                      onChange={(e) => setCurrentAdminForSite(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-site-pass"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      New Website Entry Password (min 4 characters)
                    </label>
                    <input
                      id="new-site-pass"
                      type="password"
                      value={newSitePassword}
                      onChange={(e) => setNewSitePassword(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-site-pass"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Confirm New Website Entry Password
                    </label>
                    <input
                      id="confirm-site-pass"
                      type="password"
                      value={confirmSitePassword}
                      onChange={(e) => setConfirmSitePassword(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  {sitePassError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                    >
                      {sitePassError}
                    </div>
                  )}

                  {sitePassSuccess && (
                    <div
                      role="status"
                      className="rounded-lg bg-emerald-950/60 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200"
                    >
                      {sitePassSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={sitePassLoading}
                    className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-2.5 px-5 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                  >
                    {sitePassLoading ? 'Updating...' : 'Update Website Entry Password'}
                  </button>
                </>
              )}
            </form>

            <div className="space-y-8">
              {/* Public Help Desk Contact Settings */}
              <form
                onSubmit={handleUpdateHotline}
                className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-4"
              >
                <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                  Client Help Desk Contact Info
                </h2>
                <div>
                  <label
                    htmlFor="hotline-phone"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Help Desk Phone Number
                  </label>
                  <input
                    id="hotline-phone"
                    type="tel"
                    value={hotlinePhone}
                    onChange={(e) => setHotlinePhone(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="hotline-hours"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Desk Hours
                  </label>
                  <input
                    id="hotline-hours"
                    type="text"
                    value={hotlineHours}
                    onChange={(e) => setHotlineHours(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="support-email"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Support Email
                  </label>
                  <input
                    id="support-email"
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                {hotlineErr && (
                  <p role="alert" className="text-xs text-red-300">
                    {hotlineErr}
                  </p>
                )}
                {hotlineMsg && (
                  <p role="status" className="text-xs text-emerald-300">
                    {hotlineMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={hotlineSaving}
                  className="px-5 py-2.5 rounded-lg bg-[#241A10] border border-amber-500/30 text-amber-300 text-xs font-semibold hover:border-amber-400 transition-colors"
                >
                  {hotlineSaving ? 'Saving...' : 'Save Contact Details'}
                </button>
              </form>

              {/* Change Admin Password */}
              {!gateStatus.envAdminManaged && (
                <form
                  onSubmit={handleChangeAdminPassword}
                  className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-4"
                >
                  <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                    Change Admin Login Password
                  </h2>
                  <div>
                    <label
                      htmlFor="curr-admin-pass"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Current Admin Password
                    </label>
                    <input
                      id="curr-admin-pass"
                      type="password"
                      value={currAdminPass}
                      onChange={(e) => setCurrAdminPass(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-admin-pass"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      New Admin Password (min 8 characters)
                    </label>
                    <input
                      id="new-admin-pass"
                      type="password"
                      value={newAdminPass}
                      onChange={(e) => setNewAdminPass(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                  {adminPassErr && (
                    <p role="alert" className="text-xs text-red-300">
                      {adminPassErr}
                    </p>
                  )}
                  {adminPassMsg && (
                    <p role="status" className="text-xs text-emerald-300">
                      {adminPassMsg}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={adminPassLoading}
                    className="px-5 py-2.5 rounded-lg bg-[#241A10] border border-amber-500/30 text-amber-300 text-xs font-semibold hover:border-amber-400 transition-colors"
                  >
                    {adminPassLoading ? 'Updating...' : 'Update Admin Password'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
