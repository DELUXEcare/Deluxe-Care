import { useEffect, useState } from 'react';
import { AdminConsole } from './components/AdminConsole';
import { AdminPortalApp } from './components/AdminPortalApp';
import { AuthView } from './components/AuthView';
import { ClientPortal } from './components/ClientPortal';
import { PublicSite } from './components/PublicSite';
import { SiteGate } from './components/SiteGate';
import { api } from './lib/api';
import type { GateStatus, PublicInfo, User } from './types';

type ViewMode = 'public' | 'auth' | 'workspace';

const DEFAULT_PUBLIC_INFO: PublicInfo = {
  brandName: 'DELUXE CARE',
  quote: "DON'T CRY, WE WILL DO IT FOR YOU.",
  topic: "WE CAN DO WHAT COURT COULDN'T DO.",
  hotlinePhone: '+91 80 3588 9513',
  hotlineHours: '24/7 Urgent Dispatch · Mon–Sun',
  supportEmail: 'deluxecare047@gmail.com',
};

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/control';
}

export default function App() {
  const [routeMode, setRouteMode] = useState<'site' | 'admin'>(() =>
    typeof window !== 'undefined' && isAdminPath(window.location.pathname) ? 'admin' : 'site'
  );

  const [gateStatus, setGateStatus] = useState<GateStatus | null>(null);
  const [gateLoadError, setGateLoadError] = useState('');

  // In-memory tokens only (never stored in localStorage/sessionStorage)
  const [gateToken, setGateToken] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [publicInfo, setPublicInfo] = useState<PublicInfo>(DEFAULT_PUBLIC_INFO);
  const [view, setView] = useState<ViewMode>('public');
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'signup'>('login');

  useEffect(() => {
    function handlePopState() {
      setRouteMode(isAdminPath(window.location.pathname) ? 'admin' : 'site');
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title =
      routeMode === 'admin'
        ? 'DELUXE CARE — Control Center'
        : "DELUXE CARE — We Can Do What Court Couldn't Do";
  }, [routeMode]);

  function navigateToRoute(mode: 'site' | 'admin') {
    const targetPath = mode === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRouteMode(mode);
  }

  async function refreshGateStatus() {
    try {
      const status = await api.getGateStatus();
      setGateStatus(status);
      setGateLoadError('');
    } catch (err) {
      setGateLoadError(err instanceof Error ? err.message : 'Unable to reach DELUXE CARE server.');
    }
  }

  useEffect(() => {
    void refreshGateStatus();
  }, []);

  useEffect(() => {
    if (!gateToken) return;
    api
      .getPublicInfo(gateToken)
      .then((info) => setPublicInfo(info))
      .catch(() => {
        // Fallback keeps defaults if transient error occurs
      });
  }, [gateToken]);

  function handleUnlocked(newGateToken: string, authResult?: { token: string; user: User }) {
    setGateToken(newGateToken);
    setGateStatus((prev) =>
      prev
        ? {
            ...prev,
            initialized: true,
            siteGateConfigured: true,
            adminClaimed: true,
          }
        : prev
    );

    if (authResult) {
      setAuthToken(authResult.token);
      setUser(authResult.user);
      setView('workspace');
    } else {
      setView('public');
    }
  }

  function handleAuthenticated(token: string, loggedInUser: User) {
    setAuthToken(token);
    setUser(loggedInUser);
    setView('workspace');
  }

  function handleSignOut() {
    setAuthToken(null);
    setUser(null);
    setView('public');
  }

  function handleLockSite() {
    setAuthToken(null);
    setUser(null);
    setGateToken(null);
    setView('public');
    void refreshGateStatus();
  }

  if (gateLoadError) {
    return (
      <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#14100B] border border-red-500/30 rounded-2xl p-6 text-center space-y-4">
          <p className="font-display text-xl text-amber-400">DELUXE CARE</p>
          <p className="text-sm text-red-200">{gateLoadError}</p>
          <button
            type="button"
            onClick={() => void refreshGateStatus()}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!gateStatus) {
    return (
      <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6] flex items-center justify-center">
        <p className="font-display text-lg text-amber-400 tracking-wide animate-pulse">
          DELUXE CARE
        </p>
      </div>
    );
  }

  // Separate Admin Control Website (/admin or /control)
  if (routeMode === 'admin') {
    return (
      <AdminPortalApp
        gateStatus={gateStatus}
        initialUser={user?.role === 'admin' ? user : null}
        initialAuthToken={user?.role === 'admin' ? authToken : null}
        initialPublicInfo={publicInfo}
        onOpenPublicSite={(newGateToken) => {
          if (newGateToken) {
            setGateToken(newGateToken);
          }
          setView('public');
          navigateToRoute('site');
        }}
        onSetupCompleted={(newGateToken, token, adminUser) => {
          setGateToken(newGateToken);
          setGateStatus((prev) =>
            prev
              ? {
                  ...prev,
                  initialized: true,
                  siteGateConfigured: true,
                  adminClaimed: true,
                }
              : prev
          );
          if (token && adminUser) {
            setAuthToken(token);
            setUser(adminUser);
          }
        }}
      />
    );
  }

  if (!gateToken) {
    return (
      <SiteGate
        gateStatus={gateStatus}
        onUnlocked={handleUnlocked}
        onOpenAdminControl={() => navigateToRoute('admin')}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        gateToken={gateToken}
        publicInfo={publicInfo}
        initialTab={authInitialTab}
        onBackToSite={() => setView('public')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (view === 'workspace' && user && authToken) {
    const tokens = { gateToken, authToken };
    if (user.role === 'admin') {
      return (
        <AdminConsole
          user={user}
          tokens={tokens}
          gateStatus={gateStatus}
          publicInfo={publicInfo}
          onGateTokenRefreshed={(newToken) => setGateToken(newToken)}
          onPublicInfoUpdated={(info) => setPublicInfo(info)}
          onViewPublicSite={() => setView('public')}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <ClientPortal
        user={user}
        tokens={tokens}
        publicInfo={publicInfo}
        onViewPublicSite={() => setView('public')}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <PublicSite
      publicInfo={publicInfo}
      gateToken={gateToken}
      user={user}
      onOpenAuth={(tab = 'login') => {
        setAuthInitialTab(tab);
        setView('auth');
      }}
      onOpenWorkspace={() => setView('workspace')}
      onLockSite={handleLockSite}
      onOpenAdminControl={() => navigateToRoute('admin')}
    />
  );
}
