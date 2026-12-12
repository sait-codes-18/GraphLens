import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useAnalyzeImpactMutation, useGetGraphQuery } from '../../store/api.ts';
import { ISO_ICON_CATALOG, IconRegistry } from '../icons/IconRegistry.tsx';

type PreviewStage = 'overview' | 'drilldown' | 'impact';

export function ProductPreviewWidget({
  onLaunchWorkspace,
}: {
  onLaunchWorkspace: () => void;
}) {
  const [stage, setStage] = useState<PreviewStage>('impact');
  const { data: graph } = useGetGraphQuery();
  const [runImpact, { data: impact }] = useAnalyzeImpactMutation();

  useEffect(() => {
    if (!impact) {
      void runImpact({
        nodeId: 'fld-acct-balance',
        maxDepth: 4,
        includeExplanation: false,
      });
    }
  }, [impact, runImpact]);

  const directCount = impact ? impact.affectedComponents.filter((c) => c.hopDistance === 1).length : '--';
  const twoHopCount = impact ? impact.affectedComponents.filter((c) => c.hopDistance === 2).length : '--';

  return (
    <div className="overflow-hidden rounded-lg border border-white/[0.08] bg-[#0B0C0F]">
      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0E1015] px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
          </div>
          <span className="font-mono text-xs text-zinc-400">
            graphlens / corebank-legacy-graph
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-white/[0.07] bg-[#0A0B0E] p-1 text-xs">
          <button
            type="button"
            onClick={() => setStage('overview')}
            className={`rounded px-2.5 py-1 transition ${
              stage === 'overview'
                ? 'bg-white/[0.08] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            01. Clusters
          </button>
          <button
            type="button"
            onClick={() => setStage('drilldown')}
            className={`rounded px-2.5 py-1 transition ${
              stage === 'drilldown'
                ? 'bg-white/[0.08] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            02. Neighbour Expansion
          </button>
          <button
            type="button"
            onClick={() => setStage('impact')}
            className={`rounded px-2.5 py-1 transition ${
              stage === 'impact'
                ? 'bg-[#D4A048]/18 text-[#E5B85C]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            03. 4-Hop Impact Graph
          </button>
        </div>
      </div>

      {/* Preview Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div
          className="relative flex min-h-[340px] items-center justify-center border-b border-white/[0.07] p-4 lg:col-span-8 lg:border-b-0 lg:border-r"
          style={{
            backgroundColor: '#0B0C0F',
            backgroundImage:
              'radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          {stage === 'overview' && (
            <svg
              viewBox="0 0 640 300"
              className="h-full max-h-[300px] w-full"
              role="img"
              aria-label="Application cluster overview graph"
            >
              {/* Subtle cluster edges */}
              <g stroke="#323646" strokeWidth="1.2" opacity="0.65">
                <line x1="175" y1="95" x2="320" y2="75" />
                <line x1="320" y1="75" x2="475" y2="98" />
                <line x1="175" y1="95" x2="185" y2="215" />
                <line x1="320" y1="75" x2="335" y2="210" />
                <line x1="335" y1="210" x2="480" y2="205" />
                <line x1="185" y1="215" x2="335" y2="210" />
              </g>

              {/* 6 Application Hexagon Nodes */}
              {[
                { x: 175, y: 95, label: 'Core Banking Platform' },
                { x: 320, y: 75, label: 'Payment Processing Hub' },
                { x: 475, y: 98, label: 'Card Authorization' },
                { x: 185, y: 215, label: 'Loan Origination' },
                { x: 335, y: 210, label: 'AML & Reporting' },
                { x: 480, y: 205, label: 'Digital Channels' },
              ].map((n) => (
                <g
                  key={n.label}
                  className="cursor-pointer"
                  onClick={() => setStage('drilldown')}
                >
                  <polygon
                    points={`${n.x},${n.y - 16} ${n.x + 14},${n.y - 8} ${n.x + 14},${n.y + 8} ${n.x},${n.y + 16} ${n.x - 14},${n.y + 8} ${n.x - 14},${n.y - 8}`}
                    fill="#18150E"
                    stroke="#D4A048"
                    strokeWidth="1.4"
                  />
                  <text
                    x={n.x}
                    y={n.y + 30}
                    textAnchor="middle"
                    fill="#E5C17B"
                    fontSize="10"
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {n.label}
                  </text>
                </g>
              ))}
            </svg>
          )}

          {stage === 'drilldown' && (
            <svg
              viewBox="0 0 640 300"
              className="h-full max-h-[300px] w-full"
              role="img"
              aria-label="Progressive neighbor expansion graph"
            >
              <g stroke="#323646" strokeWidth="1.2" opacity="0.75">
                <line x1="145" y1="150" x2="295" y2="95" />
                <line x1="145" y1="150" x2="295" y2="205" />
                <line x1="295" y1="95" x2="455" y2="75" />
                <line x1="295" y1="95" x2="470" y2="150" stroke="#E5B85C" strokeWidth="1.6" />
                <line x1="295" y1="205" x2="470" y2="150" />
                <line x1="295" y1="205" x2="455" y2="230" />
              </g>

              {/* App Root */}
              <polygon
                points="145,134 159,142 159,158 145,166 131,158 131,142"
                fill="#18150E"
                stroke="#F5C542"
                strokeWidth="1.8"
              />
              <text x="145" y="182" textAnchor="middle" fill="#E5C17B" fontSize="10">
                Payment Hub
              </text>

              {/* Programs */}
              <rect x="283" y="83" width="24" height="24" rx="5" fill="#14121E" stroke="#8B7AE8" strokeWidth="1.4" />
              <text x="295" y="121" textAnchor="middle" fill="#C8BFF7" fontSize="10" fontFamily="JetBrains Mono, monospace">
                PAYPROC02
              </text>

              <rect x="283" y="193" width="24" height="24" rx="5" fill="#14121E" stroke="#8B7AE8" strokeWidth="1.4" />
              <text x="295" y="231" textAnchor="middle" fill="#C8BFF7" fontSize="10" fontFamily="JetBrains Mono, monospace">
                WIREXFER
              </text>

              {/* Table */}
              <rect x="443" y="63" width="24" height="24" rx="3" fill="#101722" stroke="#4B89DC" strokeWidth="1.4" />
              <text x="455" y="101" textAnchor="middle" fill="#A7CBF6" fontSize="10" fontFamily="JetBrains Mono, monospace">
                ACCOUNT
              </text>

              {/* Field */}
              <circle cx="470" cy="150" r="11" fill="#0F1B1A" stroke="#38A89D" strokeWidth="1.6" />
              <text x="470" y="175" textAnchor="middle" fill="#95DFD8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                ACCOUNT.BALANCE
              </text>

              {/* Rule */}
              <polygon points="455,217 468,230 455,243 442,230" fill="#1C1214" stroke="#D46A6A" strokeWidth="1.4" />
              <text x="455" y="257" textAnchor="middle" fill="#ECB0B0" fontSize="10" fontFamily="JetBrains Mono, monospace">
                BR-002: Overdraft
              </text>
            </svg>
          )}

          {stage === 'impact' && (
            <svg
              viewBox="0 0 640 300"
              className="h-full max-h-[300px] w-full"
              role="img"
              aria-label="4-hop impact analysis subgraph"
            >
              {/* Dimmed unrelated context */}
              <g opacity="0.22" stroke="#323646" strokeWidth="1">
                <line x1="78" y1="62" x2="165" y2="48" />
                <circle cx="78" cy="62" r="8" fill="#111318" stroke="#52525B" />
                <circle cx="165" cy="48" r="8" fill="#111318" stroke="#52525B" />
                <line x1="92" y1="248" x2="180" y2="262" />
                <circle cx="92" cy="248" r="8" fill="#111318" stroke="#52525B" />
                <circle cx="180" cy="262" r="8" fill="#111318" stroke="#52525B" />
              </g>

              {/* Highlighted Impact Paths */}
              <g stroke="#E5B85C" strokeWidth="1.5" opacity="0.82" fill="none">
                <path d="M 135 150 C 200 150, 210 75, 275 75" />
                <path d="M 135 150 C 200 150, 210 150, 275 150" />
                <path d="M 135 150 C 200 150, 210 225, 275 225" />
                <path d="M 275 75 C 345 75, 355 60, 425 60" strokeOpacity="0.65" />
                <path d="M 275 150 C 345 150, 355 125, 425 125" strokeOpacity="0.65" />
                <path d="M 275 150 C 345 150, 355 190, 425 190" strokeOpacity="0.65" />
                <path d="M 275 225 C 345 225, 355 245, 425 245" strokeOpacity="0.65" />
                <path d="M 425 125 C 485 125, 495 100, 545 100" strokeOpacity="0.45" />
                <path d="M 425 190 C 485 190, 495 205, 545 205" strokeOpacity="0.45" />
              </g>

              {/* Target Node (0H) */}
              <circle cx="135" cy="150" r="14" fill="#0F1B1A" stroke="#F5C542" strokeWidth="2.4" />
              <text x="135" y="179" textAnchor="middle" fill="#F4F4F5" fontSize="10" fontFamily="JetBrains Mono, monospace">
                [0H] ACCOUNT.BALANCE
              </text>

              {/* 1-Hop Direct (High risk coral border) */}
              <rect x="263" y="63" width="24" height="24" rx="3" fill="#101722" stroke="#E05252" strokeWidth="1.6" />
              <text x="275" y="99" textAnchor="middle" fill="#D4D4D8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                [1H] ACCOUNT
              </text>

              <rect x="263" y="138" width="24" height="24" rx="5" fill="#14121E" stroke="#E05252" strokeWidth="1.6" />
              <text x="275" y="174" textAnchor="middle" fill="#D4D4D8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                [1H] ACCTBAL01
              </text>

              <polygon points="275,212 288,225 275,238 262,225" fill="#1C1214" stroke="#E05252" strokeWidth="1.6" />
              <text x="275" y="251" textAnchor="middle" fill="#D4D4D8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                [1H] BR-002
              </text>

              {/* 2-Hop Downstream (Medium risk amber border) */}
              <rect x="414" y="49" width="22" height="22" rx="5" fill="#14121E" stroke="#E5B85C" strokeWidth="1.4" />
              <text x="425" y="83" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="JetBrains Mono, monospace">
                [2H] CARDAUTH
              </text>

              <rect x="414" y="114" width="22" height="22" rx="5" fill="#14121E" stroke="#E5B85C" strokeWidth="1.4" />
              <text x="425" y="148" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="JetBrains Mono, monospace">
                [2H] WIREXFER
              </text>

              <rect x="414" y="179" width="22" height="22" rx="3" fill="#101722" stroke="#E5B85C" strokeWidth="1.4" />
              <text x="425" y="213" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="JetBrains Mono, monospace">
                [2H] TXN_LOG
              </text>

              <polygon points="425,234 436,245 425,256 414,245" fill="#1C1214" stroke="#E5B85C" strokeWidth="1.4" />
              <text x="425" y="269" textAnchor="middle" fill="#A1A1AA" fontSize="9" fontFamily="JetBrains Mono, monospace">
                [2H] BR-007
              </text>

              {/* 3-4 Hop Apps (Teal / Low border) */}
              <polygon
                points="545,86 557,93 557,107 545,114 533,107 533,93"
                fill="#18150E"
                stroke="#38A89D"
                strokeWidth="1.4"
              />
              <text x="545" y="128" textAnchor="middle" fill="#A1A1AA" fontSize="9">
                [3H] Payment Hub
              </text>

              <polygon
                points="545,191 557,198 557,212 545,219 533,212 533,198"
                fill="#18150E"
                stroke="#38A89D"
                strokeWidth="1.4"
              />
              <text x="545" y="233" textAnchor="middle" fill="#A1A1AA" fontSize="9">
                [4H] AML Reporting
              </text>
            </svg>
          )}
        </div>

        {/* Right Side Inspector Summary */}
        <div className="flex flex-col justify-between bg-[#0E1015] p-6 lg:col-span-4">
          <div className="space-y-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Architectural Clarity
            </span>

            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Progressive Knowledge Graph
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Start from high-level application nodes and progressively disclose programs, tables, fields, and 4-hop blast radius paths on demand.
              </p>
            </div>

            <div className="space-y-2 border-t border-white/[0.07] pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Components</span>
                <span className="font-mono text-zinc-200">{graph?.totalNodes ?? '--'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Relationships</span>
                <span className="font-mono text-zinc-200">{graph?.totalEdges ?? '--'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Direct / 2-Hop Blast</span>
                <span className="font-mono text-zinc-300">
                  {directCount} / {twoHopCount}
                </span>
              </div>
              {impact && (
                <div className="flex justify-between">
                  <span className="text-zinc-500">ACCOUNT.BALANCE Total</span>
                  <span className="font-mono text-[#E5B85C]">
                    {impact.totalImpacted} affected (Risk {impact.riskScore})
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onLaunchWorkspace}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-md bg-[#E5B85C] px-4 py-2.5 text-xs font-semibold text-[#0A0B0E] transition hover:bg-[#F0C872]"
          >
            Open Interactive Workspace
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Custom 3D Isometric Icon Library Specimen Strip */}
      <div className="border-t border-white/[0.07] bg-[#0A0B0E] px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
            Isometric Object Notation
          </span>
          <div className="flex flex-wrap items-center gap-4">
            {ISO_ICON_CATALOG.map((item) => (
              <div
                key={item.name}
                title={`${item.category} — ${item.label}`}
                className="flex items-center gap-1.5 text-[11px] text-zinc-400"
              >
                <IconRegistry name={item.name} size={24} />
                <span className="hidden font-mono text-[10px] text-zinc-500 sm:inline">
                  {item.category.split(' / ')[0]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
