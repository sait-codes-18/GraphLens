import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Database,
  GitFork,
  Layers,
  Network,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { IsometricHeroBoard } from './IsometricHeroBoard.tsx';
import { ProductPreviewWidget } from './ProductPreviewWidget.tsx';
import LightRays from '../ui/LightRays.tsx';
import MaskedHeading from '../ui/MaskedHeading.tsx';
import SwarmCursor from '../ui/SwarmCursor.tsx';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Connect your data.',
    description:
      'Point GraphLens at a live Neo4j 5 knowledge graph via Bolt or upload a JSON dependency export. Schemas and labels are read dynamically.',
    icon: Database,
  },
  {
    step: '02',
    title: 'Explore relationships.',
    description:
      'Start from high-level application clusters, progressively expand programs, tables, fields, and rules, or ask questions in plain English.',
    icon: Network,
  },
  {
    step: '03',
    title: 'Analyze change impact.',
    description:
      'Run deterministic multi-hop traversals to reveal affected components, dependency paths, risk classifications, and AI explanations.',
    icon: GitFork,
  },
];

const CAPABILITIES = [
  {
    title: 'Interactive Knowledge Graph',
    description:
      'Progressive-disclosure Cytoscape explorer with fCoSE spatial clustering, restrained geometry, and clean path highlighting.',
    icon: Layers,
  },
  {
    title: 'Natural Language Queries',
    description:
      'Ask legacy questions in plain English. Server-side Claude converts schema context into validated read-only Cypher.',
    icon: Search,
  },
  {
    title: 'Dependency Mapping',
    description:
      'Trace program calls, table reads/writes, field lineage, and enforced business rules across every enterprise boundary.',
    icon: Network,
  },
  {
    title: 'Impact Analysis',
    description:
      'Deterministic 4-hop traversal separating downstream affected blast radius from upstream relied-on prerequisites.',
    icon: GitFork,
  },
  {
    title: 'Risk Classification',
    description:
      'Reproducible, transparent scoring classifying components cleanly into High (10+), Medium (4–9), and Low (< 4) risk.',
    icon: ShieldAlert,
  },
  {
    title: 'AI-powered Explanations',
    description:
      'Anthropic Claude translates deterministic traversal facts into clear engineering risks and rollout safeguards.',
    icon: Sparkles,
  },
];

export function LandingPage({
  onEnterWorkspace,
}: {
  onEnterWorkspace: (targetView?: 'explorer' | 'sources' | 'impact') => void;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function scrollToId(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div
      className="min-h-screen text-zinc-100 selection:bg-[#F5C542]/25 selection:text-[#F5C542]"
      style={{
        backgroundColor: '#121215',
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      {/* Left Architectural Margin Ruler Ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-16 bottom-0 z-10 hidden w-4 flex-col justify-between border-r border-white/[0.04] py-4 sm:flex"
      >
        {Array.from({ length: 28 }).map((_, i) => (
          <span
            key={i}
            className={`block h-px bg-white/[0.14] ${i % 4 === 0 ? 'w-3' : 'w-1.5'}`}
          />
        ))}
      </div>

      {/* Top Navbar (Beamy-inspired crisp horizontal bar) */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-200 ${
          scrolled
            ? 'border-b border-white/[0.08] bg-[#121215]/92 backdrop-blur-md'
            : 'border-b border-white/[0.05] bg-[#121215]/70 backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-10">
          <div className="flex items-center gap-8">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="/graphlens-logo.jpg"
                alt="GraphLens logo"
                className="h-7 w-7 rounded-lg object-cover"
              />
              <span className="text-base font-semibold tracking-tight text-white">
                GraphLens
              </span>
            </button>

            <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-400 md:flex">
              <button
                type="button"
                onClick={() => scrollToId('platform')}
                className="inline-flex items-center gap-1 transition hover:text-white"
              >
                Platform
                <ChevronDown className="h-3 w-3 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => scrollToId('capabilities')}
                className="inline-flex items-center gap-1 transition hover:text-white"
              >
                Capabilities
                <ChevronDown className="h-3 w-3 opacity-60" />
              </button>
              <button
                type="button"
                onClick={() => scrollToId('how-it-works')}
                className="transition hover:text-white"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => scrollToId('about')}
                className="transition hover:text-white"
              >
                About
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterWorkspace('sources')}
              className="hidden rounded-md border border-white/[0.12] bg-[#191A1F] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/25 sm:inline-flex"
            >
              Connect Data
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('explorer')}
              className="rounded-md bg-[#F5C542] px-4 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#F7D063]"
            >
              Launch Workspace
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION (Exact centered layout + LightRays backdrop + isometric live model + SwarmCursor) */}
      <section className="relative min-h-screen overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <LightRays
            raysOrigin="top-center"
            raysColor="#F5C542"
            raysSpeed={0.85}
            lightSpread={0.75}
            rayLength={2.4}
            rayDensity={1.05}
            glow={0.55}
            haze={0.28}
            atmosphere={0.65}
            intensity={0.92}
            opacity={0.72}
            followMouse
            mouseInfluence={0.12}
            cursorShadow
            clickPulse
          />
        </div>
        <SwarmCursor
          count={800}
          size={2.3}
          spread={90}
          swirl={0.6}
          color="#d4d4d8"
          accentColor="#F5C542"
          clickEffect="burst"
          idle="roam"
          className="relative z-10 min-h-screen"
        >
          <div className="flex min-h-screen flex-col items-center justify-center px-6 pb-10 pt-24 lg:px-10">
            <div className="mx-auto w-full max-w-4xl text-center">
              <MaskedHeading
                tag="h1"
                text="Understand Your Legacy Systems. Before You Change Them."
                mediaType="image"
                src="/hero-heading-texture.svg"
                fillScale={1.3}
                parallax={32}
                drift={18}
                brightness={1.12}
                reveal="scale"
                duration={0.95}
                stagger={0.055}
                trigger="mount"
                spotlight
                spotlightRadius={190}
                outline
                outlineColor="rgba(245, 197, 66, 0.36)"
                outlineWidth={1}
                textScale={0.058}
                weight={700}
                tracking={-0.028}
                lineHeight={1.12}
                className="text-zinc-100"
              />

              <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                GraphLens turns complex legacy dependencies into an interactive knowledge graph, helping engineering teams discover connections, trace dependencies and predict the impact of change.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('explorer')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#F5C542] px-4 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#F7D063]"
                >
                  Explore GraphLens
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToId('how-it-works')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.12] bg-[#18191F] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25"
                >
                  See How It Works
                  <ArrowDown className="h-3.5 w-3.5 text-zinc-400" />
                </button>
              </div>
            </div>

            {/* Isometric Living Knowledge Graph Board */}
            <div className="mt-4 w-full max-w-[1060px]">
              <IsometricHeroBoard onSelectNodeId={() => onEnterWorkspace('explorer')} />
            </div>
          </div>
        </SwarmCursor>
      </section>

      {/* SECTION 1: THE PROBLEM */}
      <section id="platform" className="border-t border-white/[0.07] bg-[#111216]/90 py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F5C542]">
              01 · The Problem
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Legacy complexity hides in invisible couplings.
            </h2>
          </div>

          <div className="space-y-6 text-sm leading-relaxed text-zinc-400 lg:col-span-7 lg:text-base">
            <p>
              Core enterprise systems span decades of COBOL programs, batch schedulers, DB2 tables, shared fields, and regulatory business rules. When teams change one field without full dependency visibility, critical downstream applications silently break in production.
            </p>
            <div className="grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-6 sm:grid-cols-3">
              <div>
                <div className="font-mono text-xs text-zinc-200">Fragmented Context</div>
                <p className="mt-1 text-xs text-zinc-500">
                  Critical relationships live across scattered documentation and tribal knowledge.
                </p>
              </div>
              <div>
                <div className="font-mono text-xs text-zinc-200">Hidden Blast Radius</div>
                <p className="mt-1 text-xs text-zinc-500">
                  Editing a core field like <code className="text-zinc-300">ACCOUNT.BALANCE</code> affects dozens of upstream and downstream programs.
                </p>
              </div>
              <div>
                <div className="font-mono text-xs text-zinc-200">Overloaded Diagrams</div>
                <p className="mt-1 text-xs text-zinc-500">
                  Dumping every node simultaneously creates illegible hairballs instead of answers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THE SOLUTION */}
      <section className="border-t border-white/[0.07] py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-6 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#38A89D]">
              02 · The Solution
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              A living knowledge graph built for surgical change intelligence.
            </h2>
          </div>

          <div className="space-y-6 text-sm leading-relaxed text-zinc-400 lg:col-span-7 lg:text-base">
            <p>
              GraphLens models applications, programs, tables, fields, and business rules as an interactive knowledge graph. It reveals architectural layers progressively as you investigate, pairing deterministic multi-hop impact traversal with read-only natural-language Cypher.
            </p>
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2">
              <div className="bg-[#131419] p-5">
                <div className="font-mono text-xs font-medium text-[#F5C542]">
                  Deterministic Risk Scoring
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">
                  Hop distance, affected components, and High/Medium/Low scores are computed deterministically from real graph edges—never fabricated.
                </p>
              </div>
              <div className="bg-[#131419] p-5">
                <div className="font-mono text-xs font-medium text-[#9B7EDE]">
                  Read-Only Server Security
                </div>
                <p className="mt-1.5 text-xs text-zinc-400">
                  All Neo4j transactions and Anthropic Claude API calls stay strictly server-side with write-blocking Cypher guards.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: HOW IT WORKS */}
      <section id="how-it-works" className="border-t border-white/[0.07] bg-[#111216]/90 py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="max-w-xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9B7EDE]">
              03 · How It Works
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              From legacy metadata to verified impact in three stages.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-lg border border-white/[0.08] bg-[#15161C] p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[#F5C542]">{item.step}</span>
                    <Icon className="h-4 w-4 text-zinc-400" />
                  </div>
                  <h3 className="mt-5 text-lg font-medium text-white">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: CAPABILITIES */}
      <section id="capabilities" className="border-t border-white/[0.07] py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="max-w-xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#F5C542]">
              04 · Capabilities
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              Precision tools for architectural investigation.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-white/[0.08] bg-white/[0.08] md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="bg-[#131419] p-7">
                  <Icon className="h-4 w-4 text-[#F5C542]" />
                  <h3 className="mt-4 text-base font-medium text-white">{cap.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 5: PRODUCT PREVIEW */}
      <section className="border-t border-white/[0.07] bg-[#111216]/90 py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#38A89D]">
                05 · Live Product Preview
              </div>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">
                Progressive disclosure in action.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('sources')}
              className="text-xs font-medium text-zinc-400 transition hover:text-[#F5C542]"
            >
              Connect Neo4j or Upload JSON →
            </button>
          </div>

          <ProductPreviewWidget onLaunchWorkspace={() => onEnterWorkspace('explorer')} />
        </div>
      </section>

      {/* SECTION 6: FINAL CTA */}
      <section id="about" className="border-t border-white/[0.07] py-28">
        <div className="mx-auto max-w-4xl px-6 text-center lg:px-10">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F5C542]">
            GraphLens · Enterprise Graph Intelligence
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Know what connects. Know what changes. Know what breaks.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-400">
            Explore the included sample enterprise knowledge graph immediately, or connect your own Neo4j database and JSON datasets.
          </p>
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => onEnterWorkspace('explorer')}
              className="inline-flex items-center gap-2 rounded-md bg-[#F5C542] px-6 py-3 text-sm font-semibold text-[#111111] transition hover:bg-[#F7D063]"
            >
              Launch GraphLens
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] bg-[#0F1014] py-8 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 lg:px-10">
          <span>GraphLens — See what breaks before you change it.</span>
          <span className="font-mono">Neo4j 5 · Read-Only Cypher · Deterministic Impact Engine</span>
        </div>
      </footer>
    </div>
  );
}
