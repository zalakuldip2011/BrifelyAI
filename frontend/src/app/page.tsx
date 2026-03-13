import { Button } from '@/components/ui/button'
import {
  ArrowRight,
  Sparkles,
  Video,
  Brain,
  Target,
  Users,
  Zap,
  Shield,
  CheckCircle2,
  Star,
  Clock,
  TrendingUp,
} from 'lucide-react'
import Link from 'next/link'

const tickerItems = [
  '10,000+ meetings analyzed',
  '2.5 hrs saved per meeting',
  '94% extraction accuracy',
  '500+ teams trust BrieflyAI',
  'Works with Zoom & Google Meet',
  'Results in under 60 seconds',
  'SOC 2 type II compliant',
  'No credit card required',
]

const steps = [
  {
    num: '01',
    title: 'Connect Your Meeting',
    desc: "Paste a Zoom or Google Meet link — BrieflyAI's recorder joins automatically. No downloads required.",
    icon: Video,
  },
  {
    num: '02',
    title: 'AI Processes Everything',
    desc: 'Transcription, analysis, and insight extraction happen automatically while you stay in the conversation.',
    icon: Zap,
  },
  {
    num: '03',
    title: 'Act on What Matters',
    desc: 'Summaries, action items with owners, and decisions logged directly to your project — ready to share.',
    icon: TrendingUp,
  },
]

const testimonials = [
  {
    quote: 'BrieflyAI cut our post-meeting overhead by 70%. Our PMs no longer chase people for action items — the AI just handles it.',
    name: 'Sarah Mitchell',
    role: 'Head of Product, Streamflow',
    initials: 'SM',
  },
  {
    quote: 'First meeting tool that actually understands context. Decisions are linked to projects automatically. We shipped 2x faster this quarter.',
    name: 'Alex Kowalski',
    role: 'CTO, Arknode',
    initials: 'AK',
  },
  {
    quote: 'Our standups are 20 minutes. BrieflyAI summarizes them in under 30 seconds. The ROI was immediate from day one.',
    name: 'Priya Raghavan',
    role: 'Engineering Lead, Cadence',
    initials: 'PR',
  },
]

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#030d14] text-white overflow-x-hidden">
      {/* Ambient layers */}
      <div className="fixed inset-0 dot-grid pointer-events-none opacity-[0.35]" />
      <div className="fixed top-[-10%] left-[15%] w-[700px] h-[700px] rounded-full bg-[#4fd1c7]/[0.045] blur-[130px] pointer-events-none" />
      <div className="fixed top-[40%] right-[5%] w-[500px] h-[500px] rounded-full bg-[#38bdf8]/[0.03] blur-[110px] pointer-events-none" />
      <div className="fixed bottom-[10%] left-[5%] w-[400px] h-[400px] rounded-full bg-[#818cf8]/[0.03] blur-[100px] pointer-events-none" />

      {/* ── NAVBAR ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-10 h-16">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4fd1c7] to-[#38bdf8] flex items-center justify-center shadow-lg shadow-[#4fd1c7]/25">
            <Sparkles className="w-4 h-4 text-[#030d14]" />
          </div>
          <span className="text-base font-bold tracking-tight text-white">brieflyAI</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/auth/login">
            <Button
              variant="ghost"
              size="sm"
              className="text-white/50 hover:text-white hover:bg-white/[0.06]"
            >
              Sign In
            </Button>
          </Link>
          <Link href="/auth/register">
            <Button
              size="sm"
              className="bg-[#4fd1c7] text-[#030d14] hover:bg-[#4fd1c7]/90 font-semibold shadow-lg shadow-[#4fd1c7]/20 group"
            >
              Start Free
              <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </Link>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-6 pt-16 text-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#4fd1c7]/20 bg-[#4fd1c7]/[0.06] text-[#4fd1c7] text-sm mb-10 reveal reveal-delay-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="font-medium">AI Meeting Intelligence</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#4fd1c7] animate-pulse" />
        </div>

        {/* Headline */}
        <h1 className="max-w-4xl mx-auto mb-6 reveal reveal-delay-2">
          <span className="block text-[2.6rem] leading-[1.08] md:text-[4.5rem] lg:text-[6rem] font-black tracking-tight text-white">
            The meeting&apos;s over.
          </span>
          <span className="block text-[2.6rem] leading-[1.08] md:text-[4.5rem] lg:text-[6rem] font-black tracking-tight shimmer-text mt-1">
            Your work already began.
          </span>
        </h1>

        {/* Subtext */}
        <p className="max-w-lg text-lg text-white/45 mb-10 reveal reveal-delay-3 leading-relaxed">
          BrieflyAI automatically captures action items, decisions, and summaries from every conversation — delivered before you close the tab.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mb-5 reveal reveal-delay-4">
          <Link href="/auth/register">
            <Button
              size="lg"
              className="h-12 px-8 text-base bg-[#4fd1c7] text-[#030d14] hover:bg-[#4fd1c7]/90 font-semibold shadow-xl shadow-[#4fd1c7]/20 group"
            >
              Start for Free
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
            </Button>
          </Link>
          <Link href="/auth/login">
            <Button
              size="lg"
              variant="ghost"
              className="h-12 px-8 text-base text-white/60 hover:text-white hover:bg-white/[0.06]"
            >
              Sign In
            </Button>
          </Link>
        </div>
        <p className="text-sm text-white/25 reveal reveal-delay-5">No credit card · Free forever for small teams</p>

        {/* Product mockup */}
        <div className="w-full max-w-2xl mt-16 reveal reveal-delay-5">
          <div className="relative">
            <div className="absolute -inset-6 -inset-y-4 bg-[#4fd1c7]/[0.05] blur-3xl rounded-3xl pointer-events-none" />
            <div className="relative bento-card overflow-hidden">
              {/* Browser chrome */}
              <div className="flex items-center gap-2 px-5 py-3 border-b border-white/[0.05] bg-white/[0.02]">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                  <div className="w-2.5 h-2.5 rounded-full bg-white/[0.08]" />
                </div>
                <div className="flex-1 flex justify-center">
                  <span className="text-xs text-white/20 font-mono">brieflyai.app / meetings / q4-strategy-review</span>
                </div>
              </div>
              {/* Content */}
              <div className="p-5 md:p-7">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <div className="text-base font-semibold text-white">Q4 Strategy Review</div>
                    <div className="text-xs text-white/35 mt-1">47 min · 6 participants · Nov 28, 2025</div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-[#4fd1c7]/[0.1] border border-[#4fd1c7]/20 text-[#4fd1c7] text-xs font-medium">
                    ✓ Analyzed
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 mb-5">
                  {[
                    { label: 'Action Items', val: '8' },
                    { label: 'Decisions', val: '3' },
                    { label: 'Risks', val: '2' },
                  ].map((s) => (
                    <div key={s.label} className="bg-white/[0.03] border border-white/[0.05] rounded-xl p-3 text-center">
                      <div className="text-2xl font-black text-white">{s.val}</div>
                      <div className="text-xs text-white/35 mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
                <div className="text-xs font-medium text-white/25 uppercase tracking-wider mb-3">Top Action Items</div>
                {[
                  { text: 'Finalize API specifications', owner: 'sarah', due: 'Dec 15' },
                  { text: 'Review security audit report', owner: 'alex', due: 'Dec 12' },
                  { text: 'Update product roadmap Q1', owner: 'priya', due: 'Dec 20' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 py-2.5 border-b border-white/[0.04] last:border-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#4fd1c7] flex-shrink-0" />
                    <span className="flex-1 text-sm text-white/65 truncate">{item.text}</span>
                    <span className="text-xs text-white/25">@{item.owner}</span>
                    <span className="text-xs text-white/15 hidden sm:block">{item.due}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TICKER ── */}
      <div className="relative py-5 border-y border-white/[0.05] overflow-hidden">
        <div className="marquee-wrapper select-none" aria-hidden="true">
          <div className="marquee-track">
            {[...tickerItems, ...tickerItems].map((item, i) => (
              <span key={i} className="flex items-center gap-3 px-6 text-sm text-white/35 whitespace-nowrap">
                <span className="w-1 h-1 rounded-full bg-[#4fd1c7]/50 inline-block" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── BENTO FEATURES ── */}
      <section className="relative py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-14 section-reveal">
            <p className="text-[#4fd1c7] text-xs font-semibold uppercase tracking-[0.2em] mb-4">Capabilities</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white max-w-md leading-tight">
              What happens while you meet.
            </h2>
          </div>

          {/* Asymmetric bento grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Big featured card */}
            <div className="bento-card md:col-span-2 p-8 section-reveal" style={{ animationDelay: '0.05s' }}>
              <div className="flex items-start justify-between mb-6">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#4fd1c7] to-[#38bdf8] flex items-center justify-center shadow-lg shadow-[#4fd1c7]/20">
                  <Brain className="w-6 h-6 text-[#030d14]" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#4fd1c7]/[0.1] border border-[#4fd1c7]/20 text-[#4fd1c7] text-xs font-medium">
                  Most Used
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3">Smart Summaries</h3>
              <p className="text-white/45 leading-relaxed mb-7 max-w-md">
                Executive-level summaries with key insights, blockers, and context — generated in under 60 seconds after your meeting ends.
              </p>
              <div className="bg-white/[0.03] border border-white/[0.05] rounded-xl p-4">
                <div className="text-xs text-white/25 uppercase tracking-wider mb-2">Auto-generated summary</div>
                <p className="text-sm text-white/60 leading-relaxed">
                  Team aligned on Q1 roadmap priorities. Agreed to complete API docs before new feature work. Security audit scheduled Dec 12. Infrastructure budget approved — $40K.
                </p>
                <div className="flex items-center mt-3 pt-3 border-t border-white/[0.05]">
                  <span className="text-xs text-white/25">3 decisions · 8 actions · 2 risks flagged</span>
                  <span className="text-xs text-[#4fd1c7] ml-auto">Generated in 42s</span>
                </div>
              </div>
            </div>

            {/* Stacked right cards */}
            <div className="flex flex-col gap-4">
              <div className="bento-card p-6 flex-1 section-reveal" style={{ animationDelay: '0.1s' }}>
                <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4">
                  <Target className="w-5 h-5 text-[#4fd1c7]" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Auto Action Items</h3>
                <p className="text-sm text-white/45 leading-relaxed">
                  Every task captured with an owner and deadline. Nothing slips through.
                </p>
              </div>
              <div className="bento-card p-6 flex-1 section-reveal" style={{ animationDelay: '0.15s' }}>
                <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-5 h-5 text-[#4fd1c7]" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Decision Registry</h3>
                <p className="text-sm text-white/45 leading-relaxed">
                  Searchable audit trail of every decision — across every project.
                </p>
              </div>
            </div>

            {/* Bottom row */}
            <div className="bento-card p-6 section-reveal" style={{ animationDelay: '0.2s' }}>
              <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4">
                <Clock className="w-5 h-5 text-[#4fd1c7]" />
              </div>
              <div className="text-4xl font-black text-white mb-1 tabular-nums">&lt;60s</div>
              <h3 className="text-sm font-semibold text-white/80 mb-1">Instant Processing</h3>
              <p className="text-sm text-white/40">Results before you close the tab.</p>
            </div>
            <div className="bento-card p-6 section-reveal" style={{ animationDelay: '0.25s' }}>
              <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4">
                <Users className="w-5 h-5 text-[#4fd1c7]" />
              </div>
              <h3 className="text-sm font-semibold text-white/80 mb-2">Speaker Analytics</h3>
              <p className="text-sm text-white/40">Participation, talk time, and topic ownership in one view.</p>
            </div>
            <div className="bento-card p-6 section-reveal" style={{ animationDelay: '0.3s' }}>
              <div className="w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4">
                <Shield className="w-5 h-5 text-[#4fd1c7]" />
              </div>
              <h3 className="text-sm font-semibold text-white/80 mb-2">Enterprise Ready</h3>
              <p className="text-sm text-white/40">End-to-end encryption. Role-based access. SOC 2.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="relative py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-14 section-reveal">
            <p className="text-[#4fd1c7] text-xs font-semibold uppercase tracking-[0.2em] mb-4">Process</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">Up in 3 steps.</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {steps.map((s, i) => (
              <div key={s.num} className="relative section-reveal" style={{ animationDelay: `${i * 0.12}s` }}>
                <div
                  className="text-[7rem] font-black leading-none select-none tabular-nums mb-3"
                  style={{ color: 'rgba(255,255,255,0.03)' }}
                >
                  {s.num}
                </div>
                <div className="bento-card p-7 -mt-12">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.05] flex items-center justify-center mb-5">
                    <s.icon className="w-5 h-5 text-[#4fd1c7]" />
                  </div>
                  <h3 className="text-lg font-bold text-white mb-3">{s.title}</h3>
                  <p className="text-sm text-white/45 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ── */}
      <section className="relative py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="mb-14 text-center section-reveal">
            <p className="text-[#4fd1c7] text-xs font-semibold uppercase tracking-[0.2em] mb-4">Social Proof</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white">Loved by 500+ teams.</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {testimonials.map((t, i) => (
              <div
                key={t.name}
                className="bento-card p-7 section-reveal"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="flex gap-0.5 mb-5">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Star key={j} className="w-3.5 h-3.5" style={{ fill: '#4fd1c7', color: '#4fd1c7' }} />
                  ))}
                </div>
                <p className="text-sm text-white/55 leading-relaxed mb-6">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4fd1c7] to-[#38bdf8] flex items-center justify-center text-[#030d14] text-xs font-bold flex-shrink-0">
                    {t.initials}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{t.name}</div>
                    <div className="text-xs text-white/35">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <div className="relative overflow-hidden rounded-3xl border border-[#4fd1c7]/10 bg-gradient-to-br from-[#4fd1c7]/[0.07] via-transparent to-[#38bdf8]/[0.04] p-14 md:p-20 text-center section-reveal">
            <div className="absolute inset-0 dot-grid opacity-[0.18] pointer-events-none" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[400px] h-[200px] bg-[#4fd1c7]/[0.08] blur-3xl pointer-events-none" />
            <div className="relative z-10">
              <p className="text-[#4fd1c7] text-xs font-semibold uppercase tracking-[0.2em] mb-6">Start today</p>
              <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white mb-6">
                Make every meeting<br />count.
              </h2>
              <p className="text-white/45 text-xl mb-10 max-w-md mx-auto">
                Join 500+ teams running smarter, more accountable meetings.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link href="/auth/register">
                  <Button
                    size="lg"
                    className="h-12 px-10 text-base bg-[#4fd1c7] text-[#030d14] hover:bg-[#4fd1c7]/90 font-semibold shadow-xl shadow-[#4fd1c7]/20 group"
                  >
                    Get Started Free
                    <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-0.5 transition-transform" />
                  </Button>
                </Link>
                <Link href="/auth/login">
                  <Button
                    size="lg"
                    variant="ghost"
                    className="h-12 px-10 text-base text-white/60 hover:text-white hover:bg-white/[0.06]"
                  >
                    Sign In
                  </Button>
                </Link>
              </div>
              <p className="text-sm text-white/20 mt-6">No credit card required.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="py-10 px-6 border-t border-white/[0.05]">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#4fd1c7] to-[#38bdf8] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-[#030d14]" />
            </div>
            <span className="text-sm font-bold text-white">brieflyAI</span>
          </Link>
          <div className="flex items-center gap-6 text-sm text-white/30">
            <Link href="/auth/login" className="hover:text-white/70 transition-colors">Sign In</Link>
            <Link href="/auth/register" className="hover:text-white/70 transition-colors">Get Started</Link>
          </div>
          <p className="text-sm text-white/20">© 2026 BrieflyAI.</p>
        </div>
      </footer>
    </div>
  )
}
