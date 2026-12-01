import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Lock, Mail, PhoneCall, Scale } from 'lucide-react';
import { api } from '../lib/api';
import { copyPhoneAndDial, formatTelUri } from '../lib/dialer';
import type { PublicInfo, User } from '../types';

interface PublicSiteProps {
  publicInfo: PublicInfo;
  gateToken: string;
  user: User | null;
  onOpenAuth: (initialTab?: 'login' | 'signup') => void;
  onOpenWorkspace: () => void;
  onLockSite: () => void;
  onOpenAdminControl?: () => void;
}

const SERVICES = [
  {
    number: '01',
    title: 'Out-of-Court Dispute Settlement',
    summary:
      'Resolving stalled civil, commercial, and private conflicts directly between parties without years of courtroom adjournments or procedural gridlock.',
    span: 'lg:col-span-2',
  },
  {
    number: '02',
    title: 'Contract & Asset Recovery',
    summary:
      'Recovering withheld funds, enforcing broken agreements, and securing rightful ownership through structured private leverage.',
    span: 'lg:col-span-1',
  },
  {
    number: '03',
    title: 'Urgent Crisis Intervention',
    summary:
      'Immediate 24-hour strategic mobilization when sudden financial, reputational, or personal disputes cannot wait for next month’s docket.',
    span: 'lg:col-span-1',
  },
  {
    number: '04',
    title: 'Private Mediation & Negotiation',
    summary:
      'Firm, results-oriented negotiation led by dedicated case handlers who bring reluctant counterparts to signed, enforceable terms.',
    span: 'lg:col-span-1',
  },
  {
    number: '05',
    title: 'Executive & Family Shielding',
    summary:
      'Confidential representation for sensitive family, inheritance, and business matters handled off the public record from start to finish.',
    span: 'lg:col-span-1',
  },
];

export function PublicSite({
  publicInfo,
  gateToken,
  user,
  onOpenAuth,
  onOpenWorkspace,
  onLockSite,
  onOpenAdminControl,
}: PublicSiteProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [serviceImgFailed, setServiceImgFailed] = useState(false);
  const [aboutImgFailed, setAboutImgFailed] = useState(false);

  const [cbName, setCbName] = useState('');
  const [cbPhone, setCbPhone] = useState('');
  const [cbEmail, setCbEmail] = useState('');
  const [cbSummary, setCbSummary] = useState('');
  const [cbSubmitting, setCbSubmitting] = useState(false);
  const [cbError, setCbError] = useState('');
  const [cbSuccess, setCbSuccess] = useState('');
  const [callCopied, setCallCopied] = useState(false);
  const callTimerRef = useRef<number | null>(null);

  const telHref = formatTelUri(publicInfo.hotlinePhone);

  useEffect(() => {
    return () => {
      if (callTimerRef.current !== null) {
        window.clearTimeout(callTimerRef.current);
      }
    };
  }, []);

  function handleCallNow() {
    copyPhoneAndDial(publicInfo.hotlinePhone);
    setCallCopied(true);
    if (callTimerRef.current !== null) {
      window.clearTimeout(callTimerRef.current);
    }
    callTimerRef.current = window.setTimeout(() => {
      setCallCopied(false);
    }, 4500);
  }

  async function handleCallbackSubmit(e: FormEvent) {
    e.preventDefault();
    setCbError('');
    setCbSuccess('');
    setCbSubmitting(true);
    try {
      const res = await api.submitCallback(gateToken, {
        name: cbName,
        phone: cbPhone,
        email: cbEmail,
        summary: cbSummary,
      });
      setCbSuccess(res.message);
      setCbName('');
      setCbPhone('');
      setCbEmail('');
      setCbSummary('');
    } catch (err) {
      setCbError(err instanceof Error ? err.message : 'Unable to send callback request.');
    } finally {
      setCbSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0907] text-[#F5EFE6]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B0907]/90 backdrop-blur-md border-b border-amber-500/15">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-semibold tracking-tight text-amber-400 whitespace-nowrap shrink-0"
          >
            DELUXE CARE
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D6C9B8]">
            <a
              href="#services"
              className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#about"
              className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About Us
            </a>
            <a
              href="#approach"
              className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Approach
            </a>
            <a
              href="#contact"
              className="hover:text-amber-300 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                {user.role === 'admin' ? 'Admin Console' : 'Client Portal'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-xs font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap shrink-0"
              >
                Client Portal
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-amber-500/15">
        <div className="absolute -top-32 right-0 w-[640px] h-[420px] rounded-full bg-orange-600/10 blur-[120px] pointer-events-none" />
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-orange-400 tracking-wide">
                Private Resolution &amp; Client Advocacy
              </p>

              <h1
                className="font-display font-semibold tracking-tight text-[#F5EFE6] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                {publicInfo.topic}
              </h1>

              <p className="font-display italic text-2xl sm:text-3xl text-amber-300 leading-snug">
                &ldquo;{publicInfo.quote}&rdquo;
              </p>

              <p className="text-base text-[#C4B7A6] leading-relaxed max-w-2xl">
                When formal courtrooms stall in technicalities, endless postponements, and rigid
                bureaucracy, DELUXE CARE steps in with decisive private advocacy. Open your own
                confidential account, call our desk directly, and work with our team inside a
                dedicated Case Chat until the matter is resolved.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {user ? (
                  <button
                    type="button"
                    onClick={onOpenWorkspace}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-sm font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap"
                  >
                    <span>
                      {user.role === 'admin' ? 'Open Admin Console' : 'Go to My Case Portal'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-sm font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors whitespace-nowrap"
                    >
                      <span>Create Client Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-amber-500/30 bg-[#17120D] text-[#F5EFE6] text-sm font-medium hover:border-amber-400/60 hover:text-amber-300 transition-colors whitespace-nowrap"
                    >
                      Client Sign In
                    </button>
                  </>
                )}

                <a
                  href={telHref}
                  onClick={handleCallNow}
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-4 h-4 text-orange-400" />
                  <span className="font-mono tabular-nums">{publicInfo.hotlinePhone}</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[320px] rounded-2xl overflow-hidden border border-amber-500/20 bg-[#17120D]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_deluxe_chamber_1795765310172.jpg"
                    alt="DELUXE CARE private executive resolution room"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#1C140D] to-[#0B0907]">
                    <Scale className="w-10 h-10 text-amber-400 mb-3" />
                    <span className="font-display text-lg text-[#F5EFE6]">DELUXE CARE</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0907]/90 via-[#0B0907]/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6">
                  <p className="text-xs text-amber-300 font-medium">
                    Private Consultation &amp; Direct Intervention
                  </p>
                  <p className="text-sm text-[#E5D9C8] mt-1">
                    Separate confidential workspace and direct team chat for every client case.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Structured Commitment Strip Below Hero Split */}
          <div className="mt-12 pt-8 border-t border-amber-500/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-medium text-orange-400">Direct Telephone Desk</p>
              <p className="mt-1 text-sm font-semibold text-[#F5EFE6] font-mono tabular-nums">
                {publicInfo.hotlinePhone}
              </p>
              <p className="mt-1 text-xs text-[#A89A88]">{publicInfo.hotlineHours}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-orange-400">Private Client Accounts</p>
              <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">
                Self-Service Sign Up &amp; Login
              </p>
              <p className="mt-1 text-xs text-[#A89A88]">
                Every client manages their own private case vault.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-orange-400">Dedicated Case Chat</p>
              <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">
                1-on-1 Private Request Thread
              </p>
              <p className="mt-1 text-xs text-[#A89A88]">
                Communicate directly with our resolution team per case.
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-orange-400">Discreet Mandate</p>
              <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">
                Action Beyond Court Delays
              </p>
              <p className="mt-1 text-xs text-[#A89A88]">
                Practical out-of-court settlements and urgent support.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="max-w-7xl mx-auto px-6 py-20 border-b border-amber-500/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-12">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-medium text-orange-400">Our Capabilities</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F5EFE6]"
              style={{ textWrap: 'balance' }}
            >
              Built for situations where standard channels fall short.
            </h2>
            <p className="text-sm sm:text-base text-[#B8AA99] max-w-2xl leading-relaxed">
              We focus on practical resolution, decisive pressure, and continuous personal support
              so you never feel stranded fighting an overwhelming problem alone.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-amber-500/20 bg-[#17120D]">
              {!serviceImgFailed ? (
                <img
                  src="/src/assets/images/service_confidential_desk_1795765310995.jpg"
                  alt="Deluxe Care private case desk"
                  referrerPolicy="no-referrer"
                  onError={() => setServiceImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#17120D] text-amber-400 text-sm">
                  Private Case Desk
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {SERVICES.map((service) => (
            <div
              key={service.number}
              className={`${service.span} bg-[#14100B] border border-amber-500/15 rounded-xl p-7 flex flex-col justify-between hover:border-amber-400/40 transition-colors`}
            >
              <div>
                <p className="font-mono text-xs text-amber-400 tabular-nums mb-3">
                  {service.number}. Service Pillar
                </p>
                <h3 className="font-display text-xl font-semibold text-[#F5EFE6]">
                  {service.title}
                </h3>
                <p className="mt-3 text-sm text-[#B8AA99] leading-relaxed">{service.summary}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-amber-500/10 flex items-center justify-between text-xs text-amber-300">
                <span>Private Case Thread Included</span>
                <button
                  type="button"
                  onClick={() => (user ? onOpenWorkspace() : onOpenAuth('signup'))}
                  className="font-medium hover:underline underline-offset-4 whitespace-nowrap"
                >
                  Request Help
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* About Us & Approach Section */}
      <section id="about" className="max-w-7xl mx-auto px-6 py-20 border-b border-amber-500/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[300px] aspect-[4/3] lg:aspect-auto rounded-2xl overflow-hidden border border-amber-500/20 bg-[#17120D]">
              {!aboutImgFailed ? (
                <img
                  src="/src/assets/images/about_justice_scales_1795765309981.jpg"
                  alt="Bronze balance sculpture representing Deluxe Care resolution"
                  referrerPolicy="no-referrer"
                  onError={() => setAboutImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#17120D] text-amber-400">
                  <Scale className="w-10 h-10" />
                </div>
              )}
            </div>
          </div>

          <div id="approach" className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-orange-400">About DELUXE CARE</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F5EFE6]"
              style={{ textWrap: 'balance' }}
            >
              Why clients come to us after the system wears them down.
            </h2>
            <p className="text-sm sm:text-base text-[#C4B7A6] leading-relaxed">
              Traditional courts are built for slow paper trails, rigid technicalities, and public
              hearings that drag on for years while real lives and businesses suffer. DELUXE CARE
              was created around a simple promise:{' '}
              <span className="text-amber-300 font-medium">
                &ldquo;DON&apos;T CRY, WE WILL DO IT FOR YOU.&rdquo;
              </span>
            </p>
            <p className="text-sm sm:text-base text-[#B8AA99] leading-relaxed">
              Every client receives an independent account, direct telephone access to our support
              team, and a private Case Chat thread tied to each request—so every update, action
              step, and settlement milestone stays transparent and confidential.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-amber-500/15">
              <div>
                <p className="text-xs text-orange-400 font-medium">Step 01</p>
                <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">Sign Up or Call</p>
                <p className="mt-1 text-xs text-[#A89A88]">
                  Create your private client login or call our help desk directly.
                </p>
              </div>
              <div>
                <p className="text-xs text-orange-400 font-medium">Step 02</p>
                <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">Submit Your Case</p>
                <p className="mt-1 text-xs text-[#A89A88]">
                  Outline the issue, urgency, and desired outcome inside your portal.
                </p>
              </div>
              <div>
                <p className="text-xs text-orange-400 font-medium">Step 03</p>
                <p className="mt-1 text-sm font-semibold text-[#F5EFE6]">Live Case Chat</p>
                <p className="mt-1 text-xs text-[#A89A88]">
                  Message our team privately on your case thread while we take action.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Direct Help Call Desk */}
      <section id="contact" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs font-medium text-orange-400">Contact &amp; Immediate Help</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F5EFE6]"
              style={{ textWrap: 'balance' }}
            >
              Speak directly with our help desk or open your case online.
            </h2>
            <p className="text-sm text-[#B8AA99] leading-relaxed">
              Need immediate assistance? Call our response line directly or submit a callback
              request. Existing and new clients can also sign up for their own portal account to
              open a case and start a private Case Chat right away.
            </p>

            <div className="space-y-4 pt-2">
              <a
                href={telHref}
                onClick={handleCallNow}
                className="flex items-center justify-between p-4 rounded-xl bg-[#16110B] border border-amber-500/25 hover:border-amber-400 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400 shrink-0">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs text-[#B8AA99]">Direct Client Help Line</p>
                    <p className="text-base font-semibold text-amber-300 font-mono tabular-nums">
                      {publicInfo.hotlinePhone}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#0B0907] bg-amber-400 px-3 py-1.5 rounded-md whitespace-nowrap">
                  {callCopied ? 'Copied · Dialing' : 'Call Now'}
                </span>
              </a>

              {callCopied && (
                <p role="status" className="text-xs text-amber-300 px-1">
                  Copied <span className="font-mono tabular-nums">{publicInfo.hotlinePhone}</span>{' '}
                  and opened your dial pad with the number filled in.
                </p>
              )}

              <div className="p-4 rounded-xl bg-[#14100B] border border-amber-500/15 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[#1F1710] border border-amber-500/20 flex items-center justify-center text-orange-400 shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-[#B8AA99]">Official Advisory Email</p>
                  <p className="text-sm font-medium text-[#F5EFE6]">{publicInfo.supportEmail}</p>
                  <p className="text-xs text-[#8C7E6E] mt-0.5">{publicInfo.hotlineHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleCallbackSubmit}
              className="bg-[#14100B] border border-amber-500/20 rounded-2xl p-8 space-y-5"
            >
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                  Request a Private Callback
                </h3>
                <p className="text-xs text-[#B8AA99] mt-1">
                  Leave your number and summary — our team will call you directly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cb-name" className="block text-xs font-medium text-[#E5D9C8] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="cb-name"
                    type="text"
                    value={cbName}
                    onChange={(e) => setCbName(e.target.value)}
                    placeholder="Your name"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>
                <div>
                  <label htmlFor="cb-phone" className="block text-xs font-medium text-[#E5D9C8] mb-1.5">
                    Phone Number
                  </label>
                  <input
                    id="cb-phone"
                    type="tel"
                    value={cbPhone}
                    onChange={(e) => setCbPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    required
                    className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cb-email" className="block text-xs font-medium text-[#E5D9C8] mb-1.5">
                  Email Address
                </label>
                <input
                  id="cb-email"
                  type="email"
                  value={cbEmail}
                  onChange={(e) => setCbEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>

              <div>
                <label htmlFor="cb-summary" className="block text-xs font-medium text-[#E5D9C8] mb-1.5">
                  How Can We Help?
                </label>
                <textarea
                  id="cb-summary"
                  rows={4}
                  value={cbSummary}
                  onChange={(e) => setCbSummary(e.target.value)}
                  placeholder="Briefly explain your situation and when is best to call..."
                  required
                  className="w-full rounded-lg bg-[#0B0907] border border-amber-500/20 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#786B5D] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                />
              </div>

              {cbError && (
                <div
                  role="alert"
                  className="rounded-lg bg-red-950/60 border border-red-500/40 px-4 py-2.5 text-xs text-red-200"
                >
                  {cbError}
                </div>
              )}

              {cbSuccess && (
                <div
                  role="status"
                  className="rounded-lg bg-emerald-950/60 border border-emerald-500/40 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{cbSuccess}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <button
                  type="submit"
                  disabled={cbSubmitting}
                  className="px-6 py-3 rounded-lg bg-gradient-to-r from-orange-500 to-amber-400 text-[#0B0907] text-sm font-semibold hover:from-orange-400 hover:to-amber-300 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {cbSubmitting ? 'Submitting Request...' : 'Request Help Callback'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200 underline underline-offset-4"
                >
                  Or sign up for full Case Chat portal
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-amber-500/15 bg-[#090705]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap items-center justify-between gap-6 text-xs text-[#8C7E6E]">
          <div className="space-y-1">
            <p className="font-display text-sm font-semibold text-amber-400">DELUXE CARE</p>
            <p>DON&apos;T CRY, WE WILL DO IT FOR YOU.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#services" className="hover:text-[#E5D9C8]">
              Services
            </a>
            <a href="#about" className="hover:text-[#E5D9C8]">
              About Us
            </a>
            <a href="#contact" className="hover:text-[#E5D9C8]">
              Contact
            </a>
            <button
              type="button"
              onClick={onLockSite}
              className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Website</span>
            </button>
            {onOpenAdminControl && (
              <button
                type="button"
                onClick={onOpenAdminControl}
                className="text-[#B8AA99] hover:text-amber-300 transition-colors"
              >
                Admin Control
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
