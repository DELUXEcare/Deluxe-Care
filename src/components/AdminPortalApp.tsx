import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Search,
  Shield,
  Sliders,
} from 'lucide-react';
import { api } from '../lib/api';
import { copyPhoneAndDial, formatTelUri } from '../lib/dialer';
import type {
  AdminOverviewData,
  CallbackRequest,
  CaseItem,
  CaseStatus,
  GateStatus,
  PublicInfo,
  User,
} from '../types';
import { CaseChatPanel } from './CaseChatPanel';

interface AdminPortalAppProps {
  gateStatus: GateStatus;
  initialUser?: User | null;
  initialAuthToken?: string | null;
  initialPublicInfo?: PublicInfo;
  onOpenPublicSite: (newGateToken?: string | null) => void;
  onSetupCompleted?: (gateToken: string, token: string | null, user: User | null) => void;
}

type AdminSection = 'overview' | 'requests' | 'messages' | 'callbacks' | 'security';

const CASE_STATUSES: CaseStatus[] = [
  'Submitted',
  'Under Review',
  'Active Resolution',
  'Awaiting Client',
  'Resolved',
];

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminPortalApp({
  gateStatus,
  initialUser = null,
  initialAuthToken = null,
  initialPublicInfo,
  onOpenPublicSite,
  onSetupCompleted,
}: AdminPortalAppProps) {
  const [authToken, setAuthToken] = useState<string | null>(initialAuthToken);
  const [user, setUser] = useState<User | null>(
    initialUser && initialUser.role === 'admin' ? initialUser : null
  );
  const [publicInfo, setPublicInfo] = useState<PublicInfo>(
    initialPublicInfo ?? {
      brandName: 'DELUXE CARE',
      quote: "DON'T CRY, WE WILL DO IT FOR YOU.",
      topic: "WE CAN DO WHAT COURT COULDN'T DO.",
      hotlinePhone: '+91 80 3588 9513',
      hotlineHours: '24/7 Urgent Dispatch · Mon–Sun',
      supportEmail: 'deluxecare047@gmail.com',
    }
  );
  const [latestGateToken, setLatestGateToken] = useState<string | null>(null);

  // Login Form State
  const [loginEmail, setLoginEmail] = useState(gateStatus.adminEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // First-run setup form if admin not claimed yet
  const [setupSitePassword, setSetupSitePassword] = useState('');
  const [setupAdminPassword, setSetupAdminPassword] = useState('');
  const [setupAdminPhone, setSetupAdminPhone] = useState('+91 80 3588 9513');

  // Workspace State
  const [section, setSection] = useState<AdminSection>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [callbacks, setCallbacks] = useState<CallbackRequest[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | CaseStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [editStatus, setEditStatus] = useState<CaseStatus>('Submitted');
  const [editNote, setEditNote] = useState('');
  const [savingCase, setSavingCase] = useState(false);
  const [caseSavedMsg, setCaseSavedMsg] = useState('');

  // Website Entry Password Form
  const [currentAdminForSite, setCurrentAdminForSite] = useState('');
  const [newSitePassword, setNewSitePassword] = useState('');
  const [confirmSitePassword, setConfirmSitePassword] = useState('');
  const [sitePassLoading, setSitePassLoading] = useState(false);
  const [sitePassError, setSitePassError] = useState('');
  const [sitePassSuccess, setSitePassSuccess] = useState('');

  // Hotline Form
  const [hotlinePhone, setHotlinePhone] = useState(publicInfo.hotlinePhone);
  const [hotlineHours, setHotlineHours] = useState(publicInfo.hotlineHours);
  const [supportEmail, setSupportEmail] = useState(publicInfo.supportEmail);
  const [hotlineSaving, setHotlineSaving] = useState(false);
  const [hotlineMsg, setHotlineMsg] = useState('');
  const [hotlineErr, setHotlineErr] = useState('');

  // Admin Password Form
  const [currAdminPass, setCurrAdminPass] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [adminPassLoading, setAdminPassLoading] = useState(false);
  const [adminPassMsg, setAdminPassMsg] = useState('');
  const [adminPassErr, setAdminPassErr] = useState('');

  useEffect(() => {
    setHotlinePhone(publicInfo.hotlinePhone);
    setHotlineHours(publicInfo.hotlineHours);
    setSupportEmail(publicInfo.supportEmail);
  }, [publicInfo.hotlinePhone, publicInfo.hotlineHours, publicInfo.supportEmail]);

  async function loadAllData(token: string, isInitial: boolean) {
    if (isInitial) setLoadingData(true);
    else setRefreshing(true);
    try {
      const tokens = { gateToken: latestGateToken, authToken: token };
      const [overviewRes, casesRes, cbRes, infoRes] = await Promise.all([
        api.getAdminOverview(token),
        api.listCases(tokens),
        api.listCallbacks(tokens),
        api.getAdminPublicInfo(token),
      ]);
      setOverview(overviewRes);
      setCases(casesRes.cases);
      setCallbacks(cbRes.callbacks);
      setPublicInfo(infoRes);
      setWorkspaceError('');
      if (casesRes.cases.length > 0) {
        setSelectedCaseId((prev) => prev ?? casesRes.cases[0].id);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to sync control data.');
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!authToken || !user) return;
    void loadAllData(authToken, true);

    const interval = window.setInterval(() => {
      void loadAllData(authToken, false);
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [authToken, user?.id]);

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

  const casesWithMessages = useMemo(() => {
    return [...cases].sort((a, b) => {
      const aTime = a.last_message_at ?? a.updated_at;
      const bTime = b.last_message_at ?? b.updated_at;
      return bTime.localeCompare(aTime);
    });
  }, [cases]);

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await api.adminLogin({
        email: loginEmail,
        password: loginPassword,
      });
      setAuthToken(res.token);
      setUser(res.user);
      setPublicInfo(res.publicInfo);
      if (res.gateToken) {
        setLatestGateToken(res.gateToken);
      }
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleFirstRunSetup(e: FormEvent) {
    e.preventDefault();
    setLoginError('');
    if (!gateStatus.siteGateConfigured && setupSitePassword.length < 4) {
      setLoginError('Website entry password must be at least 4 characters.');
      return;
    }
    if (!gateStatus.adminClaimed && setupAdminPassword.length < 8) {
      setLoginError('Admin password must be at least 8 characters.');
      return;
    }
    setLoginLoading(true);
    try {
      const res = await api.initializeSetup({
        sitePassword: setupSitePassword,
        adminPassword: setupAdminPassword,
        adminPhone: setupAdminPhone,
      });
      setLatestGateToken(res.gateToken);
      if (res.token && res.user) {
        setAuthToken(res.token);
        setUser(res.user);
      }
      onSetupCompleted?.(res.gateToken, res.token, res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleSaveCaseUpdate(e: FormEvent) {
    e.preventDefault();
    if (!selectedCase || !authToken) return;
    setSavingCase(true);
    setCaseSavedMsg('');
    try {
      const res = await api.updateAdminCase(
        { gateToken: latestGateToken, authToken },
        selectedCase.id,
        { status: editStatus, teamNote: editNote }
      );
      setCases((prev) =>
        prev.map((c) => (c.id === selectedCase.id ? { ...c, ...res.caseItem } : c))
      );
      setCaseSavedMsg('Case status & note updated.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to save case update.');
    } finally {
      setSavingCase(false);
    }
  }

  async function handleCallbackStatus(id: string, status: 'Pending' | 'Contacted' | 'Closed') {
    if (!authToken) return;
    try {
      await api.updateCallbackStatus({ gateToken: latestGateToken, authToken }, id, status);
      setCallbacks((prev) => prev.map((cb) => (cb.id === id ? { ...cb, status } : cb)));
      void loadAllData(authToken, false);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to update callback status.');
    }
  }

  async function handleChangeSitePassword(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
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
      const res = await api.changeSitePassword(
        { gateToken: latestGateToken, authToken },
        {
          currentAdminPassword: currentAdminForSite,
          newSitePassword,
        }
      );
      setLatestGateToken(res.gateToken);
      setSitePassSuccess(res.message);
      setCurrentAdminForSite('');
      setNewSitePassword('');
      setConfirmSitePassword('');
    } catch (err) {
      setSitePassError(err instanceof Error ? err.message : 'Unable to update website password.');
    } finally {
      setSitePassLoading(false);
    }
  }

  async function handleUpdateHotline(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setHotlineErr('');
    setHotlineMsg('');
    setHotlineSaving(true);
    try {
      const res = await api.updateHotline(
        { gateToken: latestGateToken, authToken },
        { hotlinePhone, hotlineHours, supportEmail }
      );
      setPublicInfo((prev) => ({
        ...prev,
        hotlinePhone: res.hotlinePhone,
        hotlineHours: res.hotlineHours,
        supportEmail: res.supportEmail,
      }));
      setHotlineMsg('Help desk phone & details updated on DELUXE CARE.');
    } catch (err) {
      setHotlineErr(err instanceof Error ? err.message : 'Unable to update hotline details.');
    } finally {
      setHotlineSaving(false);
    }
  }

  async function handleChangeAdminPassword(e: FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setAdminPassErr('');
    setAdminPassMsg('');
    if (newAdminPass.length < 8) {
      setAdminPassErr('New admin password must be at least 8 characters.');
      return;
    }
    setAdminPassLoading(true);
    try {
      const res = await api.changeAdminPassword(
        { gateToken: latestGateToken, authToken },
        { currentPassword: currAdminPass, newPassword: newAdminPass }
      );
      setAdminPassMsg(res.message);
      setCurrAdminPass('');
      setNewAdminPass('');
    } catch (err) {
      setAdminPassErr(err instanceof Error ? err.message : 'Unable to update admin password.');
    } finally {
      setAdminPassLoading(false);
    }
  }

  // Dedicated Control Center Login Screen (independent from public site gate)
  if (!authToken || !user) {
    return (
      <div className="min-h-screen bg-[#090705] text-[#F5EFE6] flex flex-col justify-between">
        <header className="border-b border-amber-500/15 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-6">
            <span className="font-display text-xl font-semibold text-amber-400 whitespace-nowrap">
              DELUXE CARE · Control Center
            </span>
            <button
              type="button"
              onClick={() => onOpenPublicSite(latestGateToken)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6C9B8] hover:text-amber-300 whitespace-nowrap"
            >
              <span>Open Public Website</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-md bg-[#14100B] border border-amber-500/20 rounded-2xl p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  {!gateStatus.initialized ? 'Claim Admin Control' : 'Admin Control Sign In'}
                </h1>
                <p className="text-xs text-[#B8AA99]">
                  Manage requests, Case Chat messages, and website password
                </p>
              </div>
            </div>

            {!gateStatus.initialized ? (
              <form onSubmit={handleFirstRunSetup} className="space-y-4">
                {!gateStatus.siteGateConfigured && (
                  <div>
                    <label
                      htmlFor="ctrl-setup-site-pass"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      DELUXE CARE Website Password (min 4 characters)
                    </label>
                    <input
                      id="ctrl-setup-site-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={setupSitePassword}
                      onChange={(e) => setSetupSitePassword(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="ctrl-setup-admin-pass"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Admin Password for {gateStatus.adminEmail} (min 8 characters)
                  </label>
                  <input
                    id="ctrl-setup-admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={setupAdminPassword}
                    onChange={(e) => setSetupAdminPassword(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ctrl-setup-phone"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Help Desk Phone Number
                  </label>
                  <input
                    id="ctrl-setup-phone"
                    type="tel"
                    value={setupAdminPhone}
                    onChange={(e) => setSetupAdminPhone(e.target.value)}
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                  >
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                >
                  {loginLoading ? 'Initializing...' : 'Initialize & Open Control Center'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="ctrl-login-email"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Admin Email
                  </label>
                  <input
                    id="ctrl-login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    autoComplete="email"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ctrl-login-password"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Admin Password
                  </label>
                  <div className="relative">
                    <input
                      id="ctrl-login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your admin password"
                      autoComplete="current-password"
                      autoFocus
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 pr-11 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B8AA99] hover:text-amber-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                  >
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                >
                  {loginLoading ? 'Signing In...' : 'Enter Control Center'}
                </button>
              </form>
            )}
          </div>
        </main>

        <footer className="border-t border-amber-500/10 px-6 py-4 text-center text-xs text-[#8C7E6E]">
          DELUXE CARE Private Operations Portal · {gateStatus.adminEmail}
        </footer>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'requests',
      label: 'Client Requests',
      icon: FileText,
      count: overview?.counts.open_cases ?? cases.filter((c) => c.status !== 'Resolved').length,
    },
    {
      id: 'messages',
      label: 'Case Messages',
      icon: MessageSquare,
      count: overview?.counts.total_messages,
    },
    {
      id: 'callbacks',
      label: 'Callbacks',
      icon: PhoneCall,
      count: overview?.counts.pending_callbacks ?? callbacks.filter((c) => c.status === 'Pending').length,
    },
    { id: 'security', label: 'Website Password', icon: KeyRound },
  ];

  const tokens = { gateToken: latestGateToken, authToken };

  return (
    <div className="min-h-screen bg-[#090705] text-[#F5EFE6] flex flex-col lg:flex-row">
      {/* Left Operations Sidebar */}
      <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-amber-500/15 bg-[#0E0B08] flex flex-col justify-between">
        <div className="p-5 space-y-6">
          <div>
            <p className="font-display text-xl font-semibold text-amber-400 whitespace-nowrap">
              DELUXE CARE
            </p>
            <p className="text-xs text-[#9E8F7D] mt-0.5">Command Center</p>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#22180E] text-amber-300 border border-amber-500/30'
                      : 'text-[#C4B7A6] hover:bg-[#16110B] hover:text-[#F5EFE6] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono tabular-nums text-[11px] text-[#9E8F7D]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-5 border-t border-amber-500/10 space-y-3">
          <div className="text-xs">
            <p className="text-[#9E8F7D]">Signed in as</p>
            <p className="text-[#F5EFE6] font-medium truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenPublicSite(latestGateToken)}
            className="w-full inline-flex items-center justify-between px-3 py-2 rounded-lg bg-[#16110B] border border-amber-500/20 text-xs text-amber-300 hover:border-amber-400 transition-colors"
          >
            <span>Open Public Site</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthToken(null);
              setUser(null);
            }}
            className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-[#B8AA99] hover:text-red-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Command Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-amber-500/15 bg-[#0C0907] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#9E8F7D]">
            <span>DELUXE CARE Control</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#F5EFE6] font-medium capitalize">
              {navItems.find((n) => n.id === section)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAllData(authToken, false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/20 bg-[#14100B] text-xs text-[#D6C9B8] hover:text-amber-300 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync Now</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('security')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Site Password</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthToken(null);
                setUser(null);
              }}
              className="lg:hidden inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#B8AA99] hover:text-red-300"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
          {workspaceError && (
            <div
              role="alert"
              className="rounded-xl bg-red-950/60 border border-red-500/40 px-4 py-3 text-xs text-red-200"
            >
              {workspaceError}
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-8">
              {/* Metrics Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-5">
                  <p className="text-xs text-[#9E8F7D]">Open Client Cases</p>
                  <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-amber-300">
                    {overview?.counts.open_cases ?? 0}
                  </p>
                </div>
                <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-5">
                  <p className="text-xs text-[#9E8F7D]">Pending Callbacks</p>
                  <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-orange-400">
                    {overview?.counts.pending_callbacks ?? 0}
                  </p>
                </div>
                <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-5">
                  <p className="text-xs text-[#9E8F7D]">Case Chat Messages</p>
                  <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#F5EFE6]">
                    {overview?.counts.total_messages ?? 0}
                  </p>
                </div>
                <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-5">
                  <p className="text-xs text-[#9E8F7D]">Registered Clients</p>
                  <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#F5EFE6]">
                    {overview?.counts.total_clients ?? 0}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Latest Client Requests */}
                <div className="lg:col-span-6 bg-[#14100B] border border-amber-500/20 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-amber-500/15 flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold text-[#F5EFE6]">
                      Latest Client Requests
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('requests')}
                      className="text-xs font-medium text-amber-300 hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  {cases.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#8C7E6E]">
                      No client requests submitted yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-amber-500/10">
                      {cases.slice(0, 6).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(c.id);
                            setSection('requests');
                          }}
                          className="w-full text-left px-6 py-4 hover:bg-[#1B140C] transition-colors flex items-start justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-[#9E8F7D]">
                              <span className="font-mono tabular-nums text-amber-400">
                                {c.case_code}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{c.client_name}</span>
                            </div>
                            <p className="text-sm font-semibold text-[#F5EFE6] mt-1 truncate">
                              {c.title}
                            </p>
                          </div>
                          <span className="text-xs text-amber-300 font-medium shrink-0">
                            {c.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Case Chat Activity */}
                <div className="lg:col-span-6 bg-[#14100B] border border-amber-500/20 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-amber-500/15 flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold text-[#F5EFE6]">
                      Recent Case Messages
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('messages')}
                      className="text-xs font-medium text-amber-300 hover:underline"
                    >
                      Open Inbox
                    </button>
                  </div>
                  {!overview || overview.recentMessages.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#8C7E6E]">
                      No Case Chat messages yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-amber-500/10">
                      {overview.recentMessages.slice(0, 6).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(m.case_id);
                            setSection('messages');
                          }}
                          className="w-full text-left px-6 py-4 hover:bg-[#1B140C] transition-colors space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-[#9E8F7D]">
                            <span>
                              <span className="font-mono tabular-nums text-amber-400">
                                {m.case_code}
                              </span>{' '}
                              · {m.sender_role === 'admin' ? 'Deluxe Care Team' : m.client_name}
                            </span>
                            <span className="font-mono tabular-nums">
                              {formatDateTime(m.created_at)}
                            </span>
                          </div>
                          <p className="text-sm text-[#E5D9C8] line-clamp-2">{m.body}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {(section === 'requests' || section === 'messages') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <aside className="lg:col-span-4 space-y-4">
                <div className="bg-[#14100B] border border-amber-500/20 rounded-xl p-4 space-y-3">
                  <h1 className="font-display text-lg font-semibold text-[#F5EFE6]">
                    {section === 'messages'
                      ? `Case Threads (${casesWithMessages.length})`
                      : `Client Requests (${filteredCases.length})`}
                  </h1>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8C7E6E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search client, code, or title..."
                      aria-label="Search client requests"
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/15 pl-9 pr-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                  {section === 'requests' && (
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'All' | CaseStatus)}
                      aria-label="Filter requests by status"
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/15 px-3 py-2 text-xs text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <option value="All">All Statuses</option>
                      {CASE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {loadingData ? (
                  <div className="space-y-3">
                    <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
                    <div className="h-24 rounded-xl bg-[#14100B] animate-pulse" />
                  </div>
                ) : (section === 'messages' ? casesWithMessages : filteredCases).length === 0 ? (
                  <div className="bg-[#14100B] border border-amber-500/15 rounded-xl p-6 text-center text-xs text-[#8C7E6E]">
                    No client requests found.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(section === 'messages' ? casesWithMessages : filteredCases).map((c) => {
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
                            <span className="tabular-nums shrink-0">
                              {c.message_count ?? 0} msgs
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </aside>

              <section className="lg:col-span-8 space-y-6">
                {selectedCase ? (
                  <>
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
                            href={formatTelUri(
                              selectedCase.callback_phone || selectedCase.client_phone || ''
                            )}
                            onClick={() =>
                              copyPhoneAndDial(
                                selectedCase.callback_phone || selectedCase.client_phone || ''
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-mono tabular-nums"
                          >
                            <PhoneCall className="w-3 h-3" />
                            <span>{selectedCase.callback_phone || selectedCase.client_phone}</span>
                          </a>
                        </div>
                      </div>

                      {section === 'requests' && (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                            <div>
                              <p className="text-xs font-medium text-orange-400 mb-1">
                                Client Situation
                              </p>
                              <p className="text-[#D6C9B8] leading-relaxed whitespace-pre-wrap">
                                {selectedCase.description}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-orange-400 mb-1">
                                Desired Outcome
                              </p>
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
                                  htmlFor="ctrl-case-status"
                                  className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                                >
                                  Case Status
                                </label>
                                <select
                                  id="ctrl-case-status"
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
                                  htmlFor="ctrl-team-note"
                                  className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                                >
                                  Visible Progress Note for Client
                                </label>
                                <input
                                  id="ctrl-team-note"
                                  type="text"
                                  value={editNote}
                                  onChange={(e) => setEditNote(e.target.value)}
                                  placeholder="Update note shown to the client..."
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
                                  Updates sync immediately to the client&apos;s portal.
                                </span>
                              )}
                              <button
                                type="submit"
                                disabled={savingCase}
                                className="px-5 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                              >
                                {savingCase ? 'Saving...' : 'Save Update'}
                              </button>
                            </div>
                          </form>
                        </>
                      )}
                    </div>

                    <CaseChatPanel
                      caseId={selectedCase.id}
                      caseCode={selectedCase.case_code}
                      tokens={tokens}
                      currentUser={user}
                      onMessageCountChange={(caseId, count) => {
                        setCases((prev) =>
                          prev.map((c) => (c.id === caseId ? { ...c, message_count: count } : c))
                        );
                      }}
                    />
                  </>
                ) : (
                  <div className="bg-[#14100B] border border-amber-500/15 rounded-2xl p-10 text-center text-sm text-[#8C7E6E]">
                    Select a client request on the left to manage its status and Case Chat.
                  </div>
                )}
              </section>
            </div>
          )}

          {section === 'callbacks' && (
            <div className="bg-[#14100B] border border-amber-500/20 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-amber-500/15">
                <h1 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  Callback Desk Requests ({callbacks.length})
                </h1>
                <p className="text-xs text-[#B8AA99] mt-1">
                  Click any client phone number to copy it and open your dial pad.
                </p>
              </div>
              {callbacks.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#8C7E6E]">
                  No callback requests submitted yet.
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
                            href={formatTelUri(cb.phone)}
                            onClick={() => copyPhoneAndDial(cb.phone)}
                            className="font-mono tabular-nums text-amber-300 hover:underline"
                          >
                            {cb.phone}
                          </a>
                          <span aria-hidden="true">·</span>
                          <span>{cb.email}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDateTime(cb.created_at)}
                          </span>
                        </div>
                        <p className="text-sm text-[#D6C9B8] leading-relaxed">{cb.summary}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {(['Pending', 'Contacted', 'Closed'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void handleCallbackStatus(cb.id, st)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              cb.status === st
                                ? 'bg-amber-400 text-[#0B0907] border-amber-400 font-semibold'
                                : 'bg-[#0B0907] text-[#B8AA99] border-amber-500/20 hover:text-[#F5EFE6]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'security' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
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
                      Change DELUXE CARE Website Password
                    </h2>
                    <p className="text-xs text-[#B8AA99]">
                      Immediately updates the password required when visitors open DELUXE CARE.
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
                        htmlFor="ctrl-curr-admin-site"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Your Admin Password ({user.email})
                      </label>
                      <input
                        id="ctrl-curr-admin-site"
                        type="password"
                        value={currentAdminForSite}
                        onChange={(e) => setCurrentAdminForSite(e.target.value)}
                        required
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ctrl-new-site-pass"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        New DELUXE CARE Website Password (min 4 characters)
                      </label>
                      <input
                        id="ctrl-new-site-pass"
                        type="password"
                        value={newSitePassword}
                        onChange={(e) => setNewSitePassword(e.target.value)}
                        required
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ctrl-confirm-site-pass"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Confirm New Website Password
                      </label>
                      <input
                        id="ctrl-confirm-site-pass"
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
                <form
                  onSubmit={handleUpdateHotline}
                  className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-4"
                >
                  <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                    Public Help Desk Contact Info
                  </h2>
                  <div>
                    <label
                      htmlFor="ctrl-hotline-phone"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Help Desk Phone Number
                    </label>
                    <input
                      id="ctrl-hotline-phone"
                      type="tel"
                      value={hotlinePhone}
                      onChange={(e) => setHotlinePhone(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ctrl-hotline-hours"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Desk Hours
                    </label>
                    <input
                      id="ctrl-hotline-hours"
                      type="text"
                      value={hotlineHours}
                      onChange={(e) => setHotlineHours(e.target.value)}
                      required
                      className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ctrl-support-email"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Support Email
                    </label>
                    <input
                      id="ctrl-support-email"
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

                {!gateStatus.envAdminManaged && (
                  <form
                    onSubmit={handleChangeAdminPassword}
                    className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7 space-y-4"
                  >
                    <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                      Change Admin Control Password
                    </h2>
                    <div>
                      <label
                        htmlFor="ctrl-curr-admin-pass"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Current Admin Password
                      </label>
                      <input
                        id="ctrl-curr-admin-pass"
                        type="password"
                        value={currAdminPass}
                        onChange={(e) => setCurrAdminPass(e.target.value)}
                        required
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ctrl-new-admin-pass"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        New Admin Password (min 8 characters)
                      </label>
                      <input
                        id="ctrl-new-admin-pass"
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
    </div>
  );
}
