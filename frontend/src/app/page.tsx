import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Download,
  Link2,
  MonitorSmartphone,
  Network,
  Palette,
  Plus,
} from 'lucide-react';
import { Logo, LogoMark } from '@/components/Logo';
import HeroCrawlForm from '@/components/landing/HeroCrawlForm';
import FlowMapPreview from '@/components/landing/FlowMapPreview';

export const metadata: Metadata = {
  title: 'fishcrawl: Paste a URL. Get every screen.',
  description:
    'fishcrawl crawls any website, captures every reachable screen and draws the user flow between them. Built for designers, product managers and engineers.',
};

const FEATURES = [
  {
    icon: Camera,
    title: 'Every screen, captured',
    body: 'Full-page screenshots of each reachable page, so you can see the whole screen, not just what fits above the fold.',
  },
  {
    icon: Network,
    title: 'A flow map, drawn for you',
    body: 'Pages become nodes, links become edges. Pan, zoom and trace how users get from the homepage to checkout.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Desktop, tablet, mobile',
    body: 'Crawl at the viewport you care about and compare how navigation changes from one breakpoint to the next.',
  },
  {
    icon: Link2,
    title: 'Link graph and depth',
    body: 'For each screen, see where it came from and where it leads, then filter by crawl depth or page state.',
  },
  {
    icon: Palette,
    title: 'Brand theme extraction',
    body: 'Pull the colours and type a site actually uses, so your audit starts from real tokens instead of guesses.',
  },
  {
    icon: Download,
    title: 'Export anywhere',
    body: 'Download every screenshot as a ZIP, the full crawl as JSON, or a printable report for the team.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Paste a URL',
    body: 'Drop in any public site, then pick a viewport and how many pages to crawl.',
  },
  {
    n: '02',
    title: 'Let the fish swim',
    body: 'A headless browser follows every internal link, screenshots each page and records how they connect. Progress streams in live.',
  },
  {
    n: '03',
    title: 'Explore and share',
    body: 'Browse the screen gallery, trace paths on the flow map, and export what you need.',
  },
];

const AUDIENCES = [
  { who: 'Designers', what: 'Audit a whole product, not one screen at a time.' },
  { who: 'Product managers', what: 'Map competitor onboarding and checkout flows in minutes.' },
  { who: 'Engineers', what: 'Spot dead ends, orphan pages and broken navigation before users do.' },
];

const FAQ = [
  {
    q: 'What does fishcrawl actually crawl?',
    a: 'Starting from the URL you paste, it follows internal links on the same domain, up to the page limit you set. Each page is rendered in a real Chromium browser, so JavaScript-heavy sites work too.',
  },
  {
    q: 'Can it crawl pages behind a login?',
    a: 'Not yet. Today fishcrawl crawls publicly reachable pages.',
  },
  {
    q: 'What can I export?',
    a: 'A ZIP of every screenshot, the crawl metadata as JSON (pages, links, depth) and a printable PDF report.',
  },
  {
    q: 'Is it free?',
    a: 'Yes. fishcrawl is free while in beta. Create an account and start crawling.',
  },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-500">
      <span className="h-px w-5 bg-zinc-300" />
      {children}
    </span>
  );
}

export default function LandingPage() {
  return (
    <div className="landing min-h-screen bg-white text-zinc-950">
      {/* ── Nav ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="fishcrawl home">
            <Logo size={30} />
          </Link>
          <div className="hidden items-center gap-7 text-[13px] text-zinc-600 md:flex">
            <a href="#features" className="transition-colors hover:text-zinc-950">Features</a>
            <a href="#how" className="transition-colors hover:text-zinc-950">How it works</a>
            <a href="#faq" className="transition-colors hover:text-zinc-950">FAQ</a>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/signin" className="rounded-lg px-3 py-1.5 text-[13px] text-zinc-600 transition-colors hover:text-zinc-950">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-zinc-950 px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-zinc-800"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main>
        {/* ── Hero ──────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="landing-grid pointer-events-none absolute inset-0" />
          <div className="relative mx-auto flex max-w-6xl flex-col items-center px-5 pt-20 pb-16 text-center md:pt-28">
            <Link
              href="/signup"
              className="fade-up mb-7 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-3 text-xs text-zinc-600 transition-colors hover:border-zinc-300"
            >
              <span className="rounded-full bg-zinc-950 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white">
                Beta
              </span>
              Free while in beta
              <ArrowRight className="h-3 w-3" aria-hidden />
            </Link>

            <h1 className="fade-up max-w-3xl text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] md:text-[72px]" style={{ animationDelay: '60ms' }}>
              Paste a URL.
              <br />
              <span className="text-zinc-400">Get every screen.</span>
            </h1>

            <p className="fade-up mt-6 max-w-[520px] text-[15px] leading-relaxed text-zinc-600 md:text-base" style={{ animationDelay: '120ms' }}>
              fishcrawl crawls any website, captures every reachable screen and maps the user flow between them.
              No more afternoons spent screenshotting.
            </p>

            <div className="fade-up mt-9 flex w-full justify-center" style={{ animationDelay: '180ms' }}>
              <HeroCrawlForm />
            </div>
            <p className="fade-up mt-3 font-mono text-[11px] text-zinc-400" style={{ animationDelay: '220ms' }}>
              Real Chromium rendering · full-page screenshots · flow graph
            </p>
          </div>

          <div className="fade-up relative mx-auto max-w-6xl px-5 pb-24" style={{ animationDelay: '280ms' }}>
            <FlowMapPreview />
          </div>
        </section>

        {/* ── Audiences strip ───────────────────────────── */}
        <section className="border-y border-zinc-200 bg-zinc-50/60">
          <div className="mx-auto grid max-w-6xl divide-y divide-zinc-200 px-5 md:grid-cols-3 md:divide-x md:divide-y-0">
            {AUDIENCES.map((a) => (
              <div key={a.who} className="py-7 md:px-8 md:first:pl-0 md:last:pr-0">
                <div className="text-sm font-medium text-zinc-950">{a.who}</div>
                <div className="mt-1 text-sm text-zinc-500">{a.what}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Features ──────────────────────────────────── */}
        <section id="features" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
            <div className="mb-14 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <SectionLabel>Features</SectionLabel>
                <h2 className="mt-4 max-w-xl text-3xl font-semibold tracking-[-0.03em] md:text-[44px] md:leading-[1.05]">
                  Everything a UX audit needs, from a single URL.
                </h2>
              </div>
              <p className="max-w-sm text-[15px] text-zinc-500">
                One crawl gives you a screen library, a navigation map and a data export, all in one workspace.
              </p>
            </div>

            <div className="grid gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => (
                <div
                  key={f.title}
                  className="group relative bg-white p-7 transition-colors hover:bg-zinc-50"
                >
                  <div className="mb-10 flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-900">
                      <f.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400">F/{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="text-[17px] font-medium tracking-tight">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-500">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── How it works ──────────────────────────────── */}
        <section id="how" className="scroll-mt-20 border-t border-zinc-200 bg-zinc-50/60">
          <div className="mx-auto max-w-6xl px-5 py-24 md:py-32">
            <SectionLabel>How it works</SectionLabel>
            <h2 className="mt-4 max-w-xl text-3xl font-semibold tracking-[-0.03em] md:text-[44px] md:leading-[1.05]">
              From URL to flow map in three steps.
            </h2>

            <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-200 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.n} className="relative bg-white p-7">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-zinc-400">{s.n}</span>
                    <span className="h-px flex-1 bg-zinc-200" />
                    {i < STEPS.length - 1 && <ArrowRight className="hidden h-3.5 w-3.5 text-zinc-300 md:block" aria-hidden />}
                  </div>
                  <StepVisual step={i} />
                  <h3 className="text-[17px] font-medium tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-500">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── FAQ ───────────────────────────────────────── */}
        <section id="faq" className="scroll-mt-20 border-t border-zinc-200">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-24 md:grid-cols-[1fr_1.4fr] md:py-32">
            <div>
              <SectionLabel>FAQ</SectionLabel>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] md:text-[44px] md:leading-[1.05]">
                Questions, answered.
              </h2>
            </div>
            <div className="divide-y divide-zinc-200 border-y border-zinc-200">
              {FAQ.map((f) => (
                <details key={f.q} className="faq group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[15px] font-medium text-zinc-900">
                    {f.q}
                    <Plus className="h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-45" aria-hidden />
                  </summary>
                  <p className="mt-3 pr-10 text-sm leading-relaxed text-zinc-500">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Final CTA ─────────────────────────────────── */}
        <section className="px-5 pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-zinc-950 px-8 py-16 text-center md:py-24">
            <div aria-hidden className="landing-grid-dark pointer-events-none absolute inset-0" />
            <div className="relative flex flex-col items-center">
              <LogoMark size={56} tone="light" />
              <h2 className="mt-8 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-white md:text-5xl md:leading-[1.05]">
                Stop screenshotting.
                <br />
                <span className="text-zinc-500">Start crawling.</span>
              </h2>
              <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-medium text-zinc-300 ring-1 ring-zinc-800 transition-colors hover:text-white hover:ring-zinc-600"
                >
                  Open the app
                  <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────── */}
      <footer className="border-t border-zinc-200">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-10 text-[13px] text-zinc-500 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <Logo size={26} />
            <span className="text-zinc-300">·</span>
            <span>Map any website, screen by screen.</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#features" className="hover:text-zinc-950">Features</a>
            <a href="#faq" className="hover:text-zinc-950">FAQ</a>
            <Link href="/signin" className="hover:text-zinc-950">Sign in</Link>
            <span className="font-mono text-[11px] text-zinc-400">© {new Date().getFullYear()} fishcrawl</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/** Small, quiet illustrations for each step. */
function StepVisual({ step }: { step: number }) {
  return (
    <div className="my-7 flex h-32 items-center justify-center rounded-xl border border-zinc-100 bg-zinc-50">
      {step === 0 && (
        <div className="flex w-[78%] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-zinc-300" />
          <span className="font-mono text-[11px] text-zinc-500">acme.com</span>
          <span className="caret ml-px h-3.5 w-px bg-zinc-900" />
          <span className="ml-auto rounded-md bg-zinc-950 px-2 py-0.5 text-[10px] font-medium text-white">Crawl</span>
        </div>
      )}
      {step === 1 && (
        <div className="w-[78%] space-y-2">
          {['/', '/pricing', '/checkout'].map((p, i) => (
            <div key={p} className="flex items-center gap-2 font-mono text-[11px]">
              <span className={`h-1.5 w-1.5 rounded-full ${i < 2 ? 'bg-zinc-900' : 'animate-pulse bg-zinc-400'}`} />
              <span className="text-zinc-600">{p}</span>
              <span className="ml-auto text-zinc-400">{i < 2 ? 'captured' : 'crawling…'}</span>
            </div>
          ))}
          <div className="h-1 overflow-hidden rounded-full bg-zinc-200">
            <div className="progress h-full rounded-full bg-zinc-900" />
          </div>
        </div>
      )}
      {step === 2 && (
        <svg viewBox="0 0 200 90" className="h-24 w-[80%]" aria-hidden>
          <path d="M44 45 C70 45 70 18 96 18 M44 45 C70 45 70 72 96 72 M124 18 C140 18 140 45 156 45" stroke="#D4D4D8" strokeWidth="1.5" fill="none" strokeDasharray="3 3" />
          <path d="M44 45 C70 45 70 72 96 72" stroke="#18181B" strokeWidth="1.5" fill="none" />
          {[
            [16, 33],
            [96, 6],
            [96, 60],
            [156, 33],
          ].map(([x, y], i) => (
            <g key={i}>
              <rect x={x} y={y} width="28" height="24" rx="4" fill="#fff" stroke={i === 2 ? '#18181B' : '#E4E4E7'} />
              <rect x={x + 5} y={y + 6} width="18" height="3" rx="1.5" fill="#E4E4E7" />
              <rect x={x + 5} y={y + 13} width="12" height="3" rx="1.5" fill="#F4F4F5" />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
