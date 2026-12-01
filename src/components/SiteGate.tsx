import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { GateStatus, User } from '../types';

interface SiteGateProps {
  gateStatus: GateStatus;
  onUnlocked: (gateToken: string, authResult?: { token: string; user: User }) => void;
  onOpenAdminControl?: () => void;
}

export function SiteGate({ gateStatus, onUnlocked, onOpenAdminControl }: SiteGateProps) {
  const [sitePassword, setSitePassword] = useState('');
  const [setupSitePassword, setSetupSitePassword] = useState('');
  const [setupAdminPassword, setSetupAdminPassword] = useState('');
  const [setupAdminPhone, setSetupAdminPhone] = useState('+91 80 3588 9513');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleVerifyGate(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!sitePassword) {
      setError('Please enter the website access password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.verifySiteGate(sitePassword);
      onUnlocked(res.gateToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleFirstRunSetup(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!gateStatus.siteGateConfigured && setupSitePassword.length < 4) {
      setError('Website access password must be at least 4 characters.');
      return;
    }
    if (!gateStatus.adminClaimed && setupAdminPassword.length < 8) {
      setError('Admin password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.initializeSetup({
        sitePassword: setupSitePassword,
        adminPassword: setupAdminPassword,
        adminPhone: setupAdminPhone,
      });
      onUnlocked(
        res.gateToken,
        res.token && res.user ? { token: res.token, user: res.user } : undefined
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete initial setup.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-[#0B0907] text-[#F5EFE6] flex flex-col justify-between overflow-hidden">
      {/* Subtle architectural backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/hero_deluxe_chamber_1795765310172.jpg"
          alt="Deluxe Care private advisory chamber"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0907]/90 via-[#0B0907]/85 to-[#0B0907]" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[380px] rounded-full bg-orange-600/12 blur-[120px]" />
      </div>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between border-b border-amber-500/15">
        <span className="font-display text-xl font-semibold tracking-tight text-amber-400 whitespace-nowrap shrink-0">
          DELUXE CARE
        </span>
        <span className="text-xs text-[#B8AA99] whitespace-nowrap shrink-0">
          Private Client Access Gate
        </span>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Editorial Statement */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium tracking-wider text-orange-400">
              Confidential Resolution Advisory
            </p>
            <h1
              className="font-display font-semibold tracking-tight text-[#F5EFE6] leading-[1.12]"
              style={{ fontSize: 'clamp(2rem, 3.6vw, 3.15rem)', textWrap: 'balance' }}
            >
              WE CAN DO WHAT COURT COULDN&apos;T DO.
            </h1>
            <p className="font-display italic text-xl text-amber-300">
              &ldquo;DON&apos;T CRY, WE WILL DO IT FOR YOU.&rdquo;
            </p>
            <p className="text-sm text-[#B8AA99] leading-relaxed max-w-md">
              Access to DELUXE CARE is protected by a private site password. Enter the current
              entry password to view our services, call our help desk, or sign in to your private
              client case portal.
            </p>
          </div>

          {/* Gate Card */}
          <div className="lg:col-span-6">
            <div className="bg-[#15100B]/95 border border-amber-500/20 rounded-2xl p-8">
              {!gateStatus.initialized ? (
                <form onSubmit={handleFirstRunSetup} className="space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        First-Run Owner Setup
                      </h2>
                      <p className="text-xs text-[#B8AA99]">
                        Claim access for {gateStatus.adminEmail}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-[#B8AA99] leading-relaxed">
                    Set your initial website entry password and admin login password below. You can
                    change the website password anytime inside your Admin Settings.
                  </p>

                  {!gateStatus.siteGateConfigured && (
                    <div>
                      <label
                        htmlFor="setup-site-password"
                        className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                      >
                        Website Entry Password (min 4 characters)
                      </label>
                      <div className="relative">
                        <input
                          id="setup-site-password"
                          type={showPassword ? 'text' : 'password'}
                          value={setupSitePassword}
                          onChange={(e) => setSetupSitePassword(e.target.value)}
                          placeholder="Create site access password"
                          autoComplete="new-password"
                          required
                          className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-4 py-2.5 pr-11 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B8AA99] hover:text-amber-300"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {!gateStatus.adminClaimed && (
                    <>
                      <div>
                        <label
                          htmlFor="setup-admin-password"
                          className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                        >
                          Admin Password for {gateStatus.adminEmail} (min 8 characters)
                        </label>
                        <input
                          id="setup-admin-password"
                          type={showPassword ? 'text' : 'password'}
                          value={setupAdminPassword}
                          onChange={(e) => setSetupAdminPassword(e.target.value)}
                          placeholder="Create admin account password"
                          autoComplete="new-password"
                          required
                          className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-4 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="setup-admin-phone"
                          className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                        >
                          Client Help Desk Phone Number
                        </label>
                        <input
                          id="setup-admin-phone"
                          type="tel"
                          value={setupAdminPhone}
                          onChange={(e) => setSetupAdminPhone(e.target.value)}
                          placeholder="+91 80 3588 9513"
                          required
                          className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-4 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        />
                      </div>
                    </>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {loading ? 'Saving Credentials...' : 'Initialize & Enter DELUXE CARE'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyGate} className="space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#F5EFE6]">
                        Enter Website Password
                      </h2>
                      <p className="text-xs text-[#B8AA99]">
                        Private authorization required to continue
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="site-gate-password"
                      className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                    >
                      Site Access Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-amber-400/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="site-gate-password"
                        type={showPassword ? 'text' : 'password'}
                        value={sitePassword}
                        onChange={(e) => setSitePassword(e.target.value)}
                        placeholder="Enter password to unlock website"
                        autoComplete="current-password"
                        autoFocus
                        required
                        className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 pl-10 pr-11 py-3 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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

                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                    >
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    {loading ? 'Verifying...' : 'Unlock Website'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 border-t border-amber-500/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8C7E6E]">
        <span>DELUXE CARE · Private Resolution Advisory</span>
        <div className="flex items-center gap-5">
          <span>Authorized Access Only</span>
          {onOpenAdminControl && (
            <button
              type="button"
              onClick={onOpenAdminControl}
              className="text-amber-400/80 hover:text-amber-300 transition-colors"
            >
              Admin Control Center
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
