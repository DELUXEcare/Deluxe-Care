import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  FileText,
  LogOut,
  PhoneCall,
  Plus,
  Search,
} from 'lucide-react';
import { api, type RequestTokens } from '../lib/api';
import { copyPhoneAndDial, formatTelUri } from '../lib/dialer';
import type { CaseItem, CaseStatus, CaseUrgency, PublicInfo, User } from '../types';
import { CaseChatPanel } from './CaseChatPanel';

interface ClientPortalProps {
  user: User;
  tokens: RequestTokens;
  publicInfo: PublicInfo;
  onViewPublicSite: () => void;
  onSignOut: () => void;
}

const CATEGORIES = [
  'Out-of-Court Dispute Settlement',
  'Contract & Asset Recovery',
  'Urgent Crisis Intervention',
  'Private Mediation & Negotiation',
  'Executive & Family Shielding',
];

const URGENCIES: CaseUrgency[] = ['Standard', 'Priority', 'Critical'];

function statusTextStyle(status: CaseStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-400';
    case 'Active Resolution':
      return 'text-amber-300';
    case 'Awaiting Client':
      return 'text-orange-400';
    case 'Under Review':
      return 'text-amber-200';
    default:
      return 'text-[#D6C9B8]';
  }
}

export function ClientPortal({
  user,
  tokens,
  publicInfo,
  onViewPublicSite,
  onSignOut,
}: ClientPortalProps) {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Open' | 'Resolved'>('All');

  // New Case Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [urgency, setUrgency] = useState<CaseUrgency>('Priority');
  const [callbackPhone, setCallbackPhone] = useState(user.phone);
  const [description, setDescription] = useState('');
  const [desiredOutcome, setDesiredOutcome] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [callCopied, setCallCopied] = useState(false);
  const telHref = formatTelUri(publicInfo.hotlinePhone);

  function handleCallHelp() {
    copyPhoneAndDial(publicInfo.hotlinePhone);
    setCallCopied(true);
    window.setTimeout(() => setCallCopied(false), 4000);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listCases(tokens)
      .then((res) => {
        if (!active) return;
        setCases(res.cases);
        if (res.cases.length > 0) {
          setSelectedId((prev) => prev ?? res.cases[0].id);
        } else {
          setShowNewForm(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load your cases.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tokens.authToken, tokens.gateToken]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (statusFilter === 'Open' && c.status === 'Resolved') return false;
      if (statusFilter === 'Resolved' && c.status !== 'Resolved') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.case_code.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cases, statusFilter, searchQuery]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedId) ?? null,
    [cases, selectedId]
  );

  async function handleCreateCase(e: FormEvent) {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const res = await api.createCase(tokens, {
        title,
        category,
        urgency,
        callbackPhone,
        description,
        desiredOutcome,
      });
      setCases((prev) => [res.caseItem, ...prev]);
      setSelectedId(res.caseItem.id);
      setShowNewForm(false);
      setTitle('');
      setDescription('');
      setDesiredOutcome('');
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to submit help request.');
    } finally {
      setCreating(false);
    }
  }

  function handleMessageCountChange(caseId: string, count: number) {
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, message_count: count } : c))
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6] flex flex-col">
      {/* Workspace Header */}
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
              Client Portal · {user.fullName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={telHref}
              onClick={handleCallHelp}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-500/25 bg-[#17120D] text-xs font-medium text-amber-300 hover:border-amber-400 transition-colors whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5 text-orange-400" />
              <span>{callCopied ? 'Copied · Dialing:' : 'Call for Help:'}</span>
              <span className="font-mono tabular-nums">{publicInfo.hotlinePhone}</span>
            </a>

            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Help Request</span>
            </button>

            <button
              type="button"
              onClick={onViewPublicSite}
              className="px-3 py-2 text-xs font-medium text-[#D6C9B8] hover:text-amber-300 transition-colors whitespace-nowrap"
            >
              Public Page
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B8AA99] hover:text-red-300 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Existing Cases List */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-lg font-semibold text-[#F5EFE6]">
                  My Cases ({cases.length})
                </h1>
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap"
                >
                  + Submit Case
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#8C7E6E] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by code or title..."
                  aria-label="Search your cases"
                  className="w-full rounded-lg bg-[#0B0907] border border-amber-500/15 pl-9 pr-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0907] border border-amber-500/15">
                {(['All', 'Open', 'Resolved'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === tab
                        ? 'bg-[#241A10] text-amber-300'
                        : 'text-[#9E8F7D] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-red-950/60 border border-red-500/40 p-4 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
                <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
              </div>
            ) : filteredCases.length === 0 ? (
              <div className="bg-[#14100B] border border-amber-500/15 rounded-xl p-6 text-center space-y-3">
                <FileText className="w-7 h-7 text-amber-400/70 mx-auto" />
                <div>
                  <p className="text-sm font-medium text-[#F5EFE6]">
                    {cases.length === 0 ? 'No cases submitted yet' : 'No matching cases'}
                  </p>
                  <p className="text-xs text-[#8C7E6E] mt-1">
                    {cases.length === 0
                      ? 'Submit your first help request to start a private Case Chat with our team.'
                      : 'Try clearing your search or status filter.'}
                  </p>
                </div>
                {cases.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowNewForm(true)}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold"
                  >
                    Submit First Request
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredCases.map((c) => {
                  const isSelected = !showNewForm && selectedId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setShowNewForm(false);
                      }}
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
                        <span className={`font-medium ${statusTextStyle(c.status)}`}>
                          {c.status}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-[#F5EFE6] line-clamp-1">
                        {c.title}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-xs text-[#9E8F7D]">
                        <span>Urgency: {c.urgency}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{c.message_count ?? 0} messages</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Column: New Request Form OR Case Details + Private Case Chat */}
          <section className="lg:col-span-8">
            {showNewForm ? (
              <div className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/15 pb-4">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                      Submit a New Help Request
                    </h2>
                    <p className="text-xs text-[#B8AA99] mt-1">
                      DON&apos;T CRY, WE WILL DO IT FOR YOU. Every request gets its own private Case
                      Chat thread.
                    </p>
                  </div>
                  {cases.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowNewForm(false)}
                      className="text-xs font-medium text-[#B8AA99] hover:text-amber-300"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <form onSubmit={handleCreateCase} className="space-y-4">
                  <div>
                    <label
                      htmlFor="case-title"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Case Title
                    </label>
                    <input
                      id="case-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Short summary of the dispute or assistance needed"
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="case-category"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Service Category
                      </label>
                      <select
                        id="case-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="case-urgency"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Urgency Level
                      </label>
                      <select
                        id="case-urgency"
                        value={urgency}
                        onChange={(e) => setUrgency(e.target.value as CaseUrgency)}
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        {URGENCIES.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="case-phone"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Callback Phone
                      </label>
                      <input
                        id="case-phone"
                        type="tel"
                        value={callbackPhone}
                        onChange={(e) => setCallbackPhone(e.target.value)}
                        required
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="case-description"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Situation Details (What happened &amp; what stalled in court/standard channels?)
                    </label>
                    <textarea
                      id="case-description"
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Explain the full background, parties involved, and current bottleneck..."
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="case-outcome"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Desired Outcome
                    </label>
                    <input
                      id="case-outcome"
                      type="text"
                      value={desiredOutcome}
                      onChange={(e) => setDesiredOutcome(e.target.value)}
                      placeholder="What specific resolution do you want DELUXE CARE to achieve?"
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>

                  {createError && (
                    <div
                      role="alert"
                      className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                    >
                      {createError}
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-3">
                    {cases.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowNewForm(false)}
                        className="px-4 py-2.5 rounded-lg border border-amber-500/20 text-xs font-medium text-[#D6C9B8] hover:text-[#F5EFE6]"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={creating}
                      className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-sm font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                    >
                      {creating ? 'Submitting Request...' : 'Submit Case & Open Case Chat'}
                    </button>
                  </div>
                </form>
              </div>
            ) : selectedCase ? (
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
                      <h2 className="font-display text-2xl font-semibold text-[#F5EFE6] mt-1.5">
                        {selectedCase.title}
                      </h2>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-[#9E8F7D]">Current Status</p>
                      <p className={`text-sm font-semibold mt-0.5 ${statusTextStyle(selectedCase.status)}`}>
                        {selectedCase.status}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                    <div>
                      <p className="text-xs font-medium text-orange-400 mb-1">Situation Summary</p>
                      <p className="text-[#D6C9B8] leading-relaxed whitespace-pre-wrap">
                        {selectedCase.description}
                      </p>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <p className="text-xs font-medium text-orange-400 mb-1">Desired Outcome</p>
                        <p className="text-[#D6C9B8] leading-relaxed">
                          {selectedCase.desired_outcome}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-orange-400 mb-1">
                          Registered Callback Phone
                        </p>
                        <p className="text-[#F5EFE6] font-mono tabular-nums text-xs">
                          {selectedCase.callback_phone}
                        </p>
                      </div>
                    </div>
                  </div>

                  {selectedCase.team_note && (
                    <div className="rounded-xl bg-[#1B140C] border border-amber-500/25 p-4">
                      <p className="text-xs font-semibold text-amber-300">
                        Update from Deluxe Care Team
                      </p>
                      <p className="text-sm text-[#F5EFE6] mt-1 whitespace-pre-wrap">
                        {selectedCase.team_note}
                      </p>
                    </div>
                  )}
                </div>

                {/* Private Case Chat */}
                <CaseChatPanel
                  caseId={selectedCase.id}
                  caseCode={selectedCase.case_code}
                  tokens={tokens}
                  currentUser={user}
                  onMessageCountChange={handleMessageCountChange}
                />
              </div>
            ) : (
              <div className="bg-[#14100B] border border-amber-500/15 rounded-2xl p-10 text-center">
                <p className="text-sm text-[#B8AA99]">
                  Select a case on the left or submit a new help request.
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
