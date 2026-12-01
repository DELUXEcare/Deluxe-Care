import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, PhoneCall, Shield } from 'lucide-react';
import { api } from '../lib/api';
import type { PublicInfo, User } from '../types';

interface AuthViewProps {
  gateToken: string;
  publicInfo: PublicInfo;
  initialTab?: 'login' | 'signup';
  onBackToSite: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

export function AuthView({
  gateToken,
  publicInfo,
  initialTab = 'login',
  onBackToSite,
  onAuthenticated,
}: AuthViewProps) {
  const [tab, setTab] = useState<'login' | 'signup'>(initialTab);
  const [showPassword, setShowPassword] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Signup state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(gateToken, {
        email: loginEmail,
        password: loginPassword,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.signupClient(gateToken, {
        fullName,
        email: signupEmail,
        phone,
        password: signupPassword,
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create client account.');
    } finally {
      setLoading(false);
    }
  }

  const telHref = `tel:${publicInfo.hotlinePhone.replace(/[^+\d]/g, '')}`;

  return (
    <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6] flex flex-col">
      <header className="border-b border-amber-500/15 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#D6C9B8] hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to DELUXE CARE</span>
          </button>

          <a
            href={telHref}
            className="inline-flex items-center gap-2 text-xs font-medium text-amber-300 hover:text-amber-200 whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5 text-orange-400" />
            <span className="font-mono tabular-nums">{publicInfo.hotlinePhone}</span>
          </a>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <p className="font-display text-2xl font-semibold text-amber-400">DELUXE CARE</p>
            <h1 className="font-display text-3xl font-semibold text-[#F5EFE6]">
              {tab === 'login' ? 'Client & Team Sign In' : 'Create Your Client Account'}
            </h1>
            <p className="text-xs text-[#B8AA99]">
              {tab === 'login'
                ? 'Access your submitted help requests, live status updates, and private Case Chat.'
                : 'Register your private client login to open requests and chat with our team.'}
            </p>
          </div>

          {/* Segmented Control */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#16110B] border border-amber-500/20">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907]'
                  : 'text-[#B8AA99] hover:text-[#F5EFE6]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === 'signup'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907]'
                  : 'text-[#B8AA99] hover:text-[#F5EFE6]'
              }`}
            >
              Client Sign Up
            </button>
          </div>

          <div className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-7">
            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="client@example.com"
                    autoComplete="email"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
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
                  className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In to Portal'}
                </button>

                <div className="pt-3 border-t border-amber-500/10 flex items-center gap-2 text-xs text-[#8C7E6E]">
                  <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Admin access for <span className="text-[#D6C9B8]">deluxecare047@gmail.com</span>{' '}
                    uses this same sign-in form.
                  </span>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Email Address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-phone"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Phone Number (so our team can call you)
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    autoComplete="tel"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-medium text-[#E5D9C8] mb-1.5"
                  >
                    Create Password (min 8 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      autoComplete="new-password"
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
                  className="w-full rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] font-semibold text-sm py-3 px-6 hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60"
                >
                  {loading ? 'Creating Account...' : 'Create Client Account & Enter Portal'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
