import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  ApprovalIcon,
  DatabaseIcon,
  FinanceIcon,
  GearIcon,
  MonitorIcon,
  PersonIcon,
  ServerIcon,
  TaskCubeIcon,
  type PersonIconProps,
  type TaskCubeSymbol,
} from '../icons/IconRegistry.tsx';

/**
 * Isometric 2:1 projection (u = down-right, v = down-left, z = up).
 */
const ORIGIN_X = 445;
const ORIGIN_Y = 125;

function iso(u: number, v: number, z = 0): [number, number] {
  const x = ORIGIN_X + (u - v) * 0.86;
  const y = ORIGIN_Y + (u + v) * 0.45 - z;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function isoRoundedRectPath(
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  r: number,
  z = 0
): string {
  const rr = Math.min(r, (u1 - u0) / 2, (v1 - v0) / 2);
  const p = (u: number, v: number) => iso(u, v, z).join(' ');
  return [
    `M ${p(u0 + rr, v0)}`,
    `L ${p(u1 - rr, v0)}`,
    `Q ${p(u1, v0)} ${p(u1, v0 + rr)}`,
    `L ${p(u1, v1 - rr)}`,
    `Q ${p(u1, v1)} ${p(u1 - rr, v1)}`,
    `L ${p(u0 + rr, v1)}`,
    `Q ${p(u0, v1)} ${p(u0, v1 - rr)}`,
    `L ${p(u0, v0 + rr)}`,
    `Q ${p(u0, v0)} ${p(u0 + rr, v0)}`,
    'Z',
  ].join(' ');
}

function isoPath(pts: Array<[number, number, number?]>): string {
  return pts
    .map(([u, v, z = 0], idx) => {
      const [x, y] = iso(u, v, z);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function layerReveal(elapsed: number, startSec: number, durSec = 0.55) {
  const p = easeOutCubic((elapsed - startSec) / durSec);
  const dy = (1 - p) * 16;
  return { opacity: p, dy };
}

function RoundedIsoPlate({
  u0,
  v0,
  u1,
  v1,
  r = 16,
  z = 0,
  depth = 12,
  fill = '#181A20',
  stroke = '#3E424F',
  strokeWidth = 1.2,
}: {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  r?: number;
  z?: number;
  depth?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  const bottomPath = isoRoundedRectPath(u0, v0, u1, v1, r, z - depth);
  const midPath = isoRoundedRectPath(u0, v0, u1, v1, r, z - depth * 0.5);
  const topPath = isoRoundedRectPath(u0, v0, u1, v1, r, z);

  return (
    <g>
      <path d={bottomPath} fill="#0D0E12" stroke="#262832" strokeWidth={0.9} />
      <path d={midPath} fill="#121318" />
      <path d={topPath} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
    </g>
  );
}

function YellowRibbonTag({
  u,
  v,
  z,
  text,
  axis = 'v',
}: {
  u: number;
  v: number;
  z: number;
  text: string;
  axis?: 'u' | 'v';
}) {
  const [x, y] = iso(u, v, z);
  const angle = axis === 'v' ? -27.6 : 27.6;
  const w = Math.max(88, text.length * 6.2 + 20);
  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle})`}>
      <rect
        x={-w / 2}
        y={-10}
        width={w}
        height={19}
        rx={2.5}
        fill="#F5C542"
        stroke="#FDE047"
        strokeWidth={0.8}
      />
      <text
        x={0}
        y={3}
        textAnchor="middle"
        fill="#111113"
        fontSize="8.5"
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="700"
        letterSpacing="0.2"
      >
        {text}
      </text>
    </g>
  );
}

interface MainElementMeta {
  id: string;
  kind: 'bust' | 'gear' | 'cube';
  u: number;
  v: number;
  label: string;
  role: string;
  personVariant?: PersonIconProps['variant'];
  cubeSymbol?: TaskCubeSymbol;
  highlighted?: boolean;
  nodeTargetId: string;
}

const MAIN_BOARD_ELEMENTS: MainElementMeta[] = [
  // Isometric 3D Operator / Domain Busts (single, pair, group matching screenshot)
  { id: 'b-core', kind: 'bust', u: 76, v: 94, label: 'CORE BANKING', role: 'Application · Core Deposit Suite', personVariant: 'single', nodeTargetId: 'app-core' },
  { id: 'b-pay', kind: 'bust', u: 170, v: 58, label: 'PAYMENTS', role: 'Application · Payment Processing Hub', personVariant: 'single', nodeTargetId: 'app-payments' },
  { id: 'b-cards', kind: 'bust', u: 268, v: 74, label: 'CARDS', role: 'Application · Card Authorization', personVariant: 'pair', nodeTargetId: 'app-cards' },
  { id: 'b-comp', kind: 'bust', u: 332, v: 132, label: 'COMPLIANCE', role: 'Application · AML & Regulatory', personVariant: 'group', nodeTargetId: 'app-compliance' },
  { id: 'b-lend', kind: 'bust', u: 168, v: 196, label: 'LENDING', role: 'Application · Loan Origination', personVariant: 'single', nodeTargetId: 'app-lending' },
  { id: 'b-chan', kind: 'bust', u: 282, v: 214, label: 'CHANNELS', role: 'Application · Digital Banking', personVariant: 'pair', nodeTargetId: 'app-channels' },

  // Isometric 3D Meshing Gears + Purple Pills
  { id: 'g-acctbal', kind: 'gear', u: 118, v: 46, label: 'ACCTBAL01', role: 'Program · Real-Time Balance Service', nodeTargetId: 'prog-acctbal01' },
  { id: 'g-payproc', kind: 'gear', u: 218, v: 110, label: 'PAYPROC02', role: 'Program · Payment Orchestration', nodeTargetId: 'prog-payproc02' },
  { id: 'g-wire', kind: 'gear', u: 228, v: 36, label: 'WIREXFER', role: 'Program · SWIFT Clearing', nodeTargetId: 'prog-wirexfer' },
  { id: 'g-fraud', kind: 'gear', u: 356, v: 76, label: 'FRAUDCHK', role: 'Program · AML Screening Gate', nodeTargetId: 'prog-fraudchk' },
  { id: 'g-intr', kind: 'gear', u: 96, v: 162, label: 'INTRCALC', role: 'Program · Tiered Interest Accrual', nodeTargetId: 'prog-intrcalc' },
  { id: 'g-over', kind: 'gear', u: 192, v: 252, label: 'OVERDRAFT', role: 'Program · Overdraft Sweep', nodeTargetId: 'prog-overdraft' },
  { id: 'g-eod', kind: 'gear', u: 344, v: 204, label: 'EODRECON', role: 'Program · GL Reconciliation', nodeTargetId: 'prog-eodrecon' },
  { id: 'g-card', kind: 'gear', u: 382, v: 146, label: 'CARDAUTH', role: 'Program · ISO-8583 Card Auth', nodeTargetId: 'prog-cardauth' },

  // Isometric 3D Task/Data Cubes (Pure vector glyphs inside yellow dashed rings)
  { id: 'c-acct', kind: 'cube', u: 76, v: 138, label: 'ACCOUNT', cubeSymbol: 'database', role: 'Table · Master Deposit Ledger', nodeTargetId: 'tbl-account' },
  { id: 'c-bal', kind: 'cube', u: 160, v: 136, label: 'ACCOUNT.BALANCE', cubeSymbol: 'ledger', highlighted: true, role: 'Field · High Impact (34 affected)', nodeTargetId: 'fld-acct-balance' },
  { id: 'c-cust', kind: 'cube', u: 266, v: 140, label: 'CUSTOMER.DATA', cubeSymbol: 'vault', role: 'Table · Enterprise Customer Master', nodeTargetId: 'tbl-customer-data' },
  { id: 'c-br1', kind: 'cube', u: 124, v: 224, label: 'BR-001', cubeSymbol: 'shield', role: 'Business Rule · Minimum Balance Check', nodeTargetId: 'rule-br001' },
  { id: 'c-br2', kind: 'cube', u: 226, v: 184, label: 'BR-002', cubeSymbol: 'rule', role: 'Business Rule · Overdraft Protection', nodeTargetId: 'rule-br002' },
  { id: 'c-ldg', kind: 'cube', u: 306, v: 44, label: 'LEDGER_ENTRY', cubeSymbol: 'document', role: 'Table · Double-Entry Journal', nodeTargetId: 'tbl-ledger' },
];

const INTERNAL_LINKS: Array<[number, number, string]> = [
  [0, 6, '#D4A048'],
  [6, 15, '#38A89D'],
  [1, 7, '#F5C542'],
  [7, 15, '#F5C542'],
  [1, 8, '#8B7AE8'],
  [2, 13, '#8B7AE8'],
  [7, 16, '#4B89DC'],
  [9, 16, '#4B89DC'],
  [14, 15, '#38A89D'],
  [15, 17, '#F5C542'],
  [15, 18, '#F5C542'],
  [10, 14, '#4B89DC'],
  [11, 18, '#F5C542'],
  [12, 19, '#E4E4E7'],
  [3, 9, '#8B7AE8'],
  [4, 10, '#8B7AE8'],
  [5, 12, '#38A89D'],
];

const WORKFLOW_TILE_SYMBOLS: TaskCubeSymbol[] = [
  'code',
  'database',
  'shield',
  'ledger',
  'nodes',
  'document',
  'vault',
  'rule',
  'database',
];

function parallelBus(
  uStart: number,
  uEnd: number,
  vCenter: number,
  z = 4
): Array<Array<[number, number, number]>> {
  return [-15, -5, 5, 15].map((dv) => [
    [uStart, vCenter + dv, z],
    [uEnd, vCenter + dv, z],
  ]);
}

const BUS_LEFT_SIGNALS = parallelBus(-58, 12, 82, 4);
const BUS_LEFT_CONTEXT = parallelBus(-58, 12, 216, 4);
const BUS_RIGHT_GUIDANCE = parallelBus(448, 514, 52, 4);
const BUS_RIGHT_WORKFLOWS = parallelBus(448, 514, 146, 4);
const BUS_RIGHT_INSIGHTS = parallelBus(448, 514, 241, 4);

export function IsometricHeroBoard({
  onSelectNodeId,
}: {
  onSelectNodeId?: (nodeId: string) => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [hovered, setHovered] = useState<MainElementMeta | null>(null);
  const startRef = useRef<number>(performance.now());
  const rafRef = useRef<number>(0);

  const TOTAL_LOOP = 24.0;

  useEffect(() => {
    const tick = (now: number) => {
      const sec = ((now - startRef.current) / 1000) % TOTAL_LOOP;
      setElapsed(sec);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  function replay() {
    startRef.current = performance.now();
    setElapsed(0);
  }

  // Stage 1 (FIRST): Top-Left Input Plates -> Icons -> Yellow Feeder Buses
  const l2InputPlates = layerReveal(elapsed, 0.15, 1.05);
  const l2InputIcons = layerReveal(elapsed, 0.95, 1.0);
  const l2InputBuses = layerReveal(elapsed, 1.75, 0.95);

  // Stage 2 (SECOND): Center Main Plate -> Cubes -> Busts -> Mechanical Gears
  const l1MainPlate = layerReveal(elapsed, 2.65, 1.05);
  const l3Cubes = layerReveal(elapsed, 3.55, 0.95);
  const l3Busts = layerReveal(elapsed, 4.35, 0.95);
  const l3Gears = layerReveal(elapsed, 5.15, 0.95);

  // Stage 3 (LAST): Output Buses -> Output Plate 1 -> Output Plate 2 -> Output Plate 3
  const l4OutputBuses = layerReveal(elapsed, 6.05, 0.95);
  const l4Out1 = layerReveal(elapsed, 6.85, 0.95);
  const l4Out2 = layerReveal(elapsed, 7.65, 0.95);
  const l4Out3 = layerReveal(elapsed, 8.45, 0.95);

  const spinDeg = elapsed * 18;
  const [coinX, coinY] = iso(30, 260, 4);
  const [edgeTextX, edgeTextY] = iso(72, 304, -5);

  const busPulses = useMemo(() => {
    const allBuses = [
      ...BUS_LEFT_SIGNALS,
      ...BUS_LEFT_CONTEXT,
      ...BUS_RIGHT_INSIGHTS,
      ...BUS_RIGHT_WORKFLOWS,
      ...BUS_RIGHT_GUIDANCE,
    ];
    return allBuses.map((seg, i) => {
      const t = (elapsed * 0.45 + i * 0.17) % 1;
      const [x1, y1] = iso(seg[0][0], seg[0][1], seg[0][2]);
      const [x2, y2] = iso(seg[1][0], seg[1][1], seg[1][2]);
      return {
        x: x1 + (x2 - x1) * t,
        y: y1 + (y2 - y1) * t,
        isInput: i < 8,
      };
    });
  }, [elapsed]);

  return (
    <div className="relative mx-auto w-full max-w-[1100px] select-none">
      <svg
        viewBox="0 10 1060 565"
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Layer-by-layer animated isometric knowledge graph architecture"
      >
        <defs>
          <filter id="yellow-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.0" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* LAYER 1: CENTER MAIN PLATE ("LIVING MODEL OF YOUR LEGACY SYSTEM") */}
        <g
          opacity={l1MainPlate.opacity}
          transform={`translate(0, ${l1MainPlate.dy.toFixed(1)})`}
        >
          <RoundedIsoPlate
            u0={12}
            v0={12}
            u1={448}
            v1={284}
            r={18}
            z={0}
            depth={15}
            fill="#18191F"
            stroke="#424654"
            strokeWidth={1.3}
          />
          {[96, 180, 264, 348].map((u) => (
            <path
              key={`gu-${u}`}
              d={isoPath([[u, 22, 1], [u, 274, 1]])}
              stroke="#262934"
              strokeWidth="0.7"
              strokeDasharray="2 4"
            />
          ))}
          {[78, 148, 218].map((v) => (
            <path
              key={`gv-${v}`}
              d={isoPath([[22, v, 1], [438, v, 1]])}
              stroke="#262934"
              strokeWidth="0.7"
              strokeDasharray="2 4"
            />
          ))}

          {/* Top-Left Yellow Coin Stack Badge (Custom FinanceIcon) */}
          <g transform={`translate(${coinX - 18}, ${coinY - 18})`}>
            <FinanceIcon size={36} accentColor="#F5C542" />
          </g>

          <text
            x={edgeTextX}
            y={edgeTextY}
            transform={`rotate(27.6, ${edgeTextX}, ${edgeTextY})`}
            fill="#767A8A"
            fontSize="8.8"
            fontFamily="JetBrains Mono, monospace"
            letterSpacing="2.4"
          >
            LIVING MODEL OF YOUR LEGACY SYSTEM
          </text>
        </g>

        {/* LAYER 2A: TOP-LEFT INPUT PLATES */}
        <g
          opacity={l2InputPlates.opacity}
          transform={`translate(0, ${l2InputPlates.dy.toFixed(1)})`}
        >
          <RoundedIsoPlate
            u0={-210}
            v0={18}
            u1={-58}
            v1={146}
            r={14}
            z={2}
            depth={11}
            fill="#18191F"
            stroke="#3C404E"
          />
          <RoundedIsoPlate
            u0={-210}
            v0={158}
            u1={-58}
            v1={274}
            r={14}
            z={2}
            depth={11}
            fill="#18191F"
            stroke="#3C404E"
          />
        </g>

        {/* LAYER 2B: CUSTOM 3D MONITOR, SERVER & DATABASE ICONS ON INPUT PLATES */}
        <g
          opacity={l2InputIcons.opacity}
          transform={`translate(0, ${l2InputIcons.dy.toFixed(1)})`}
        >
          {/* 6 Isometric MonitorIcons (2x3) */}
          {[
            [-174, 46],
            [-134, 46],
            [-94, 46],
            [-174, 102],
            [-134, 102],
            [-94, 102],
          ].map(([u, v], idx) => {
            const [mx, my] = iso(u, v, 8);
            return (
              <g key={`mon-${idx}`} transform={`translate(${mx - 20}, ${my - 20})`}>
                <MonitorIcon size={40} pulse={elapsed * 1.5 + idx} />
              </g>
            );
          })}

          {/* Dotted wiring inside Plate 2 connecting servers & database cylinders */}
          {[
            [-168, 186, -168, 240],
            [-132, 186, -132, 240],
            [-96, 186, -96, 240],
            [-168, 214, -96, 214],
          ].map(([uA, vA, uB, vB], idx) => (
            <path
              key={`ctx-w-${idx}`}
              d={isoPath([[uA, vA, 5], [uB, vB, 5]])}
              stroke="#525666"
              strokeWidth="0.9"
              strokeDasharray="2 3"
              strokeDashoffset={-elapsed * 10}
            />
          ))}

          {/* 3 Isometric ServerIcons */}
          {[-168, -132, -96].map((u) => {
            const [sx, sy] = iso(u, 184, 9);
            return (
              <g key={`srv-${u}`} transform={`translate(${sx - 20}, ${sy - 20})`}>
                <ServerIcon size={40} />
              </g>
            );
          })}

          {/* 3 Isometric Stacked DatabaseIcons */}
          {[-168, -132, -96].map((u) => {
            const [dx, dy] = iso(u, 240, 7);
            return (
              <g key={`db-${u}`} transform={`translate(${dx - 17}, ${dy - 17})`}>
                <DatabaseIcon size={34} />
              </g>
            );
          })}
        </g>

        {/* LAYER 2C: INPUT YELLOW BUSES + RIBBONS */}
        <g opacity={l2InputBuses.opacity}>
          {[...BUS_LEFT_SIGNALS, ...BUS_LEFT_CONTEXT].map((seg, i) => (
            <path
              key={`in-bus-${i}`}
              d={isoPath(seg)}
              stroke="#F5C542"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              strokeDashoffset={-elapsed * 16}
              strokeOpacity="0.68"
            />
          ))}
          {busPulses
            .filter((p) => p.isInput)
            .map((p, idx) => (
              <circle
                key={`ip-${idx}`}
                cx={p.x}
                cy={p.y}
                r="2.1"
                fill="#FEF08A"
                filter="url(#yellow-glow)"
              />
            ))}
          <YellowRibbonTag u={-23} v={82} z={11} text="Dependency Signals" axis="v" />
          <YellowRibbonTag u={-23} v={216} z={11} text="Schema Context" axis="v" />
        </g>

        {/* INTERNAL MAIN BOARD CONNECTIONS */}
        <g opacity={l3Cubes.opacity}>
          {INTERNAL_LINKS.map(([idxA, idxB, color], i) => {
            const a = MAIN_BOARD_ELEMENTS[idxA];
            const b = MAIN_BOARD_ELEMENTS[idxB];
            if (!a || !b) return null;
            return (
              <path
                key={`int-${i}`}
                d={isoPath([[a.u, a.v, 5], [b.u, b.v, 5]])}
                stroke={color}
                strokeWidth="0.95"
                strokeDasharray="2.5 3.5"
                strokeDashoffset={-elapsed * 14}
                strokeOpacity="0.45"
              />
            );
          })}
        </g>

        {/* LAYER 3A: CUSTOM TASK CUBES ON MAIN BOARD */}
        <g
          opacity={l3Cubes.opacity}
          transform={`translate(0, ${l3Cubes.dy.toFixed(1)})`}
        >
          {MAIN_BOARD_ELEMENTS.filter((el) => el.kind === 'cube').map((el) => {
            const [cx, cy] = iso(el.u, el.v, 6);
            const isHov = hovered?.id === el.id;
            return (
              <g
                key={el.id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(el)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectNodeId?.(el.nodeTargetId)}
              >
                <ellipse
                  cx={cx}
                  cy={cy + 2}
                  rx="19"
                  ry="10.5"
                  fill="#13151B"
                  fillOpacity="0.55"
                  stroke={isHov ? '#FFFFFF' : '#F5C542'}
                  strokeWidth={isHov ? 1.4 : 1.0}
                  strokeDasharray="2.5 2.5"
                />
                <g transform={`translate(${cx - 19}, ${cy - 20})`}>
                  <TaskCubeIcon
                    size={38}
                    symbol={el.cubeSymbol}
                    highlighted={Boolean(el.highlighted)}
                  />
                </g>
                <text
                  x={cx}
                  y={cy + 18}
                  textAnchor="middle"
                  fill={isHov ? '#FFFFFF' : '#C4C8D4'}
                  fontSize="6.3"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="600"
                >
                  {el.label}
                </text>
              </g>
            );
          })}
        </g>

        {/* LAYER 3B: CUSTOM OPERATOR / DOMAIN BUSTS + WHITE PILL BADGES */}
        <g
          opacity={l3Busts.opacity}
          transform={`translate(0, ${l3Busts.dy.toFixed(1)})`}
        >
          {MAIN_BOARD_ELEMENTS.filter((el) => el.kind === 'bust').map((el) => {
            const [cx, cy] = iso(el.u, el.v, 5);
            const isHov = hovered?.id === el.id;
            const pillW = Math.max(48, el.label.length * 5.8 + 18);
            return (
              <g
                key={el.id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(el)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectNodeId?.(el.nodeTargetId)}
              >
                <ellipse
                  cx={cx}
                  cy={cy + 2}
                  rx="20"
                  ry="11"
                  fill="#13151B"
                  fillOpacity="0.55"
                  stroke={isHov ? '#FFFFFF' : '#F5C542'}
                  strokeWidth={isHov ? 1.4 : 1.0}
                  strokeDasharray="2.5 2.5"
                />
                <g transform={`translate(${cx - 21}, ${cy - 22})`}>
                  <PersonIcon size={42} variant={el.personVariant} />
                </g>
                <g transform={`translate(${cx}, ${cy + 14.5})`}>
                  <rect
                    x={-pillW / 2}
                    y={-6.5}
                    width={pillW}
                    height={13}
                    rx={6.5}
                    fill="#F4F4F5"
                  />
                  <text
                    x={0}
                    y={2.7}
                    textAnchor="middle"
                    fill="#111113"
                    fontSize="6.3"
                    fontFamily="Inter, system-ui, sans-serif"
                    fontWeight="700"
                    letterSpacing="0.25"
                  >
                    {el.label}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* LAYER 3C: CUSTOM 3D MECHANICAL GEARS + PURPLE PROCESS PILLS */}
        <g
          opacity={l3Gears.opacity}
          transform={`translate(0, ${l3Gears.dy.toFixed(1)})`}
        >
          {MAIN_BOARD_ELEMENTS.filter((el) => el.kind === 'gear').map((el, i) => {
            const [cx, cy] = iso(el.u, el.v, 5);
            const isHov = hovered?.id === el.id;
            const pillW = Math.max(54, el.label.length * 5.2 + 16);
            return (
              <g
                key={el.id}
                className="cursor-pointer"
                onMouseEnter={() => setHovered(el)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectNodeId?.(el.nodeTargetId)}
              >
                <g transform={`translate(${cx - 22}, ${cy - 23})`}>
                  <GearIcon size={44} spinDeg={spinDeg + i * 24} />
                </g>
                <g transform={`translate(${cx}, ${cy + 13})`}>
                  <rect
                    x={-pillW / 2}
                    y={-6.5}
                    width={pillW}
                    height={13}
                    rx={2.5}
                    fill={isHov ? '#A855F7' : '#8B2DF0'}
                    stroke={isHov ? '#FFFFFF' : '#B56BFF'}
                    strokeWidth={isHov ? 1.1 : 0.7}
                  />
                  <text
                    x={0}
                    y={2.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="6.4"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                    letterSpacing="0.2"
                  >
                    {el.label}
                  </text>
                </g>
              </g>
            );
          })}
        </g>

        {/* LAYER 4A: OUTPUT YELLOW CONNECTORS + BEVEL SOCKETS */}
        <g opacity={l4OutputBuses.opacity}>
          {[
            ...BUS_RIGHT_GUIDANCE,
            ...BUS_RIGHT_WORKFLOWS,
            ...BUS_RIGHT_INSIGHTS,
          ].map((seg, i) => {
            const [px, py] = iso(seg[0][0], seg[0][1], -2);
            return (
              <rect
                key={`port-${i}`}
                x={px - 2.2}
                y={py - 1.5}
                width="4.4"
                height="3.2"
                rx="0.6"
                fill="#F5C542"
                opacity="0.9"
              />
            );
          })}
          {[...BUS_RIGHT_INSIGHTS, ...BUS_RIGHT_WORKFLOWS, ...BUS_RIGHT_GUIDANCE].map(
            (seg, i) => (
              <path
                key={`out-bus-${i}`}
                d={isoPath(seg)}
                stroke="#F5C542"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                strokeDashoffset={-elapsed * 16}
                strokeOpacity="0.68"
              />
            )
          )}
          {busPulses
            .filter((p) => !p.isInput)
            .map((p, idx) => (
              <circle
                key={`op-${idx}`}
                cx={p.x}
                cy={p.y}
                r="2.1"
                fill="#FEF08A"
                filter="url(#yellow-glow)"
              />
            ))}
        </g>

        {/* LAYER 4B: OUTPUT PLATE 1 — IMPACT INSIGHTS (Continuous Live Charts) */}
        <g opacity={l4Out1.opacity} transform={`translate(0, ${l4Out1.dy.toFixed(1)})`}>
          <RoundedIsoPlate
            u0={514}
            v0={196}
            u1={636}
            v1={286}
            r={12}
            z={2}
            depth={11}
            fill="#18191F"
            stroke="#3E424F"
          />
          <path
            d={isoRoundedRectPath(525, 205, 625, 237, 4, 4)}
            fill="#111217"
            stroke="#2B2E38"
            strokeWidth="0.8"
          />
          {[215, 226].map((gv) => (
            <path
              key={`cgrid1-${gv}`}
              d={isoPath([[528, gv, 4.5], [622, gv, 4.5]])}
              stroke="#222530"
              strokeWidth="0.6"
            />
          ))}
          <path
            d={isoPath(
              Array.from({ length: 17 }, (_, i) => {
                const u = 530 + i * 5.6;
                const wave =
                  Math.sin(elapsed * 2.5 + i * 1.15) * 4.8 +
                  Math.cos(elapsed * 3.8 - i * 1.9) * 2.6;
                return [u, 221 + wave, 5] as [number, number, number];
              })
            )}
            fill="none"
            stroke="#F5C542"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d={isoPath(
              Array.from({ length: 17 }, (_, i) => {
                const u = 530 + i * 5.6;
                const wave =
                  Math.cos(elapsed * 1.9 + i * 0.95) * 3.8 +
                  Math.sin(elapsed * 3.0 + i * 1.7) * 2.0;
                return [u, 222 + wave, 5] as [number, number, number];
              })
            )}
            fill="none"
            stroke="#D4D4D8"
            strokeOpacity="0.6"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />

          <path
            d={isoRoundedRectPath(525, 244, 625, 277, 4, 4)}
            fill="#111217"
            stroke="#2B2E38"
            strokeWidth="0.8"
          />
          {[254, 265].map((gv) => (
            <path
              key={`cgrid2-${gv}`}
              d={isoPath([[528, gv, 4.5], [622, gv, 4.5]])}
              stroke="#222530"
              strokeWidth="0.6"
            />
          ))}
          {(() => {
            const pts: Array<[number, number, number]> = [
              [531, 271 + Math.sin(elapsed * 1.2) * 1.5, 5],
              [552, 260 + Math.sin(elapsed * 1.4 + 0.8) * 3.2, 5],
              [575, 253 + Math.cos(elapsed * 1.3 + 1.4) * 3.8, 5],
              [598, 258 + Math.sin(elapsed * 1.5 + 2.2) * 3.0, 5],
              [620, 264 + Math.cos(elapsed * 1.2 + 2.9) * 2.2, 5],
            ];
            const sweepT = (elapsed * 0.28) % 1;
            const segFloat = sweepT * (pts.length - 1);
            const idx = Math.min(pts.length - 2, Math.floor(segFloat));
            const frac = segFloat - idx;
            const dotU = pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * frac;
            const dotV = pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * frac;
            const [dx, dy] = iso(dotU, dotV, 5);
            return (
              <>
                <path
                  d={isoPath([
                    [531, 272, 5],
                    [555, 264 + Math.cos(elapsed * 1.7) * 2.2, 5],
                    [582, 257 + Math.sin(elapsed * 2.0) * 2.8, 5],
                    [618, 262 + Math.cos(elapsed * 2.2) * 2.0, 5],
                  ])}
                  fill="none"
                  stroke="#9CA3AF"
                  strokeOpacity="0.65"
                  strokeWidth="1.0"
                />
                <path
                  d={isoPath(pts)}
                  fill="none"
                  stroke="#F5C542"
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />
                <circle cx={dx} cy={dy} r="2.3" fill="#FEF08A" filter="url(#yellow-glow)" />
              </>
            );
          })()}
          <YellowRibbonTag u={654} v={241} z={4} text="Impact Insights" axis="v" />
        </g>

        {/* LAYER 4C: OUTPUT PLATE 2 — IMPACT WORKFLOWS (9 Custom TaskCubeIcons Cascading) */}
        <g opacity={l4Out2.opacity} transform={`translate(0, ${l4Out2.dy.toFixed(1)})`}>
          <RoundedIsoPlate
            u0={514}
            v0={102}
            u1={636}
            v1={190}
            r={12}
            z={2}
            depth={11}
            fill="#18191F"
            stroke="#3E424F"
          />
          <path
            d={isoPath([[629, 108, 3.5], [629, 184, 3.5]])}
            stroke="#F5C542"
            strokeWidth="1.2"
            strokeOpacity="0.7"
          />
          {[0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => {
              const tileIdx = row * 3 + col;
              const wavePos = (elapsed * 1.05) % 9;
              const dist = Math.min(
                Math.abs(wavePos - tileIdx),
                9 - Math.abs(wavePos - tileIdx)
              );
              const isGold = dist < 1.85;
              const lift = isGold ? (1 - dist / 1.85) * 3.0 : 0;

              const tu = 538 + col * 32;
              const tv = 121 + row * 24;
              const [cx, cy] = iso(tu, tv, 7 + lift);

              return (
                <g key={`wf-${row}-${col}`} transform={`translate(${cx - 14}, ${cy - 14})`}>
                  <TaskCubeIcon
                    size={28}
                    symbol={WORKFLOW_TILE_SYMBOLS[tileIdx]}
                    highlighted={isGold}
                  />
                </g>
              );
            })
          )}
          <YellowRibbonTag u={654} v={146} z={4} text="Impact Workflows" axis="v" />
        </g>

        {/* LAYER 4D: OUTPUT PLATE 3 — CHANGE GUIDANCE (Custom ApprovalIcon + PersonIcon Lanes) */}
        <g opacity={l4Out3.opacity} transform={`translate(0, ${l4Out3.dy.toFixed(1)})`}>
          <RoundedIsoPlate
            u0={514}
            v0={8}
            u1={636}
            v1={96}
            r={12}
            z={2}
            depth={11}
            fill="#18191F"
            stroke="#3E424F"
          />
          {[
            { v: 26, offset: 0.0 },
            { v: 52, offset: 0.34 },
            { v: 78, offset: 0.68 },
          ].map((lane, i) => {
            const leftU = 532;
            const rightU = 606;
            const [lx, ly] = iso(leftU, lane.v, 7);
            const [rx, ry] = iso(rightU, lane.v, 7);
            const travelT = (elapsed * 0.42 + lane.offset) % 1;
            const [px, py] = iso(leftU + 10 + (rightU - leftU - 18) * travelT, lane.v, 5);

            return (
              <g key={`cg-lane-${i}`}>
                <path
                  d={isoPath([[leftU + 8, lane.v, 4.5], [rightU - 8, lane.v, 4.5]])}
                  stroke="#63687A"
                  strokeWidth="0.95"
                  strokeDasharray="2 3"
                  strokeDashoffset={-elapsed * 11}
                />
                <circle
                  cx={px}
                  cy={py}
                  r="2.1"
                  fill={travelT > 0.65 ? '#4ADE80' : '#F5C542'}
                  filter="url(#yellow-glow)"
                />

                {/* Left: Warning ApprovalIcon */}
                <g transform={`translate(${lx - 15}, ${ly - 15})`}>
                  <ApprovalIcon size={30} status="warning" />
                </g>

                {/* Right: Operator PersonIcon + Green Approved Checkmark */}
                <g transform={`translate(${rx - 22}, ${ry - 16})`}>
                  <PersonIcon size={24} variant="single" />
                </g>
                <g transform={`translate(${rx - 10}, ${ry - 14})`}>
                  <ApprovalIcon size={30} status="approved" />
                </g>
              </g>
            );
          })}
          <YellowRibbonTag u={654} v={52} z={4} text="Change Guidance" axis="v" />
        </g>
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute right-2 top-2 rounded-md border border-[#F5C542]/45 bg-[#121318]/95 px-3 py-2 text-xs shadow-xl backdrop-blur-sm">
          <div className="font-mono font-semibold text-[#F5C542]">{hovered.label}</div>
          <div className="mt-0.5 text-[11px] text-zinc-300">{hovered.role}</div>
          <div className="mt-1 font-mono text-[10px] text-zinc-500">
            Click to explore in GraphLens
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={replay}
        className="absolute bottom-1 left-2 inline-flex items-center gap-1.5 rounded-full border border-[#F5C542]/35 bg-[#14151B]/85 px-3 py-1 text-[11px] font-medium text-[#F5C542] backdrop-blur-sm transition hover:border-[#F5C542]/75"
      >
        <RotateCcw className="h-3 w-3" />
        Replay
      </button>
    </div>
  );
}
