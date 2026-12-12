import type { IsoIconProps } from './PersonIcon.tsx';

export interface GearIconProps extends IsoIconProps {
  spinDeg?: number;
}

function buildGearOutline(outerR: number, innerR: number, teeth: number): string {
  const pts: string[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.44;
    const a3 = a0 + step * 0.64;
    const xy = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
    pts.push(`${i === 0 ? 'M' : 'L'} ${xy(innerR, a0)}`);
    pts.push(`L ${xy(outerR, a1)}`);
    pts.push(`L ${xy(outerR, a2)}`);
    pts.push(`L ${xy(innerR, a3)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

const PRIMARY_GEAR = buildGearOutline(14.5, 11.2, 10);
const SECONDARY_GEAR = buildGearOutline(9.6, 7.1, 8);

function ExtrudedIsoGear({
  pathD,
  hubR,
  spinDeg,
  accentColor,
  hasYellowKey = false,
}: {
  pathD: string;
  hubR: number;
  spinDeg: number;
  accentColor: string;
  hasYellowKey?: boolean;
}) {
  return (
    <g>
      {/* Ground shadow */}
      <ellipse cx="0" cy="4.2" rx={hubR * 2.5} ry={hubR * 1.45} fill="#07080B" fillOpacity="0.68" />
      {/* 3D Lower extruded gear thickness */}
      <g transform="translate(0, 2.8) scale(1, 0.58)">
        <g transform={`rotate(${spinDeg})`}>
          <path d={pathD} fill="#161820" stroke="#363A48" strokeWidth="1" strokeLinejoin="round" />
        </g>
      </g>
      {/* Top metallic gear face */}
      <g transform="scale(1, 0.58)">
        <g transform={`rotate(${spinDeg})`}>
          <path d={pathD} fill="#444959" stroke="#8F95A8" strokeWidth="1.05" strokeLinejoin="round" />
          {/* Inner recessed groove ring */}
          <circle cx="0" cy="0" r={hubR * 1.38} fill="#2A2E39" stroke="#6B7184" strokeWidth="0.9" />
          {/* Axle hole */}
          <circle cx="0" cy="0" r={hubR * 0.68} fill="#14161D" stroke="#7A8094" strokeWidth="0.85" />
          {hasYellowKey && (
            <circle cx={hubR * 1.05} cy="0" r="1.45" fill={accentColor} />
          )}
        </g>
      </g>
    </g>
  );
}

/**
 * Custom isometric 3D dual mechanical gear cluster with lower extrusion thickness,
 * recessed hubs, metallic bevels, and subtle yellow mechanical key indicator.
 */
export function GearIcon({
  size = 48,
  accentColor = '#F5C542',
  spinDeg = 0,
  className,
}: GearIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-26 -18 52 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <g transform="translate(-5.5, 2.5)">
        <ExtrudedIsoGear
          pathD={PRIMARY_GEAR}
          hubR={5.2}
          spinDeg={spinDeg}
          accentColor={accentColor}
          hasYellowKey
        />
      </g>
      <g transform="translate(12.5, -5.2)">
        <ExtrudedIsoGear
          pathD={SECONDARY_GEAR}
          hubR={3.6}
          spinDeg={-spinDeg * 1.25 + 14}
          accentColor={accentColor}
        />
      </g>
    </svg>
  );
}
