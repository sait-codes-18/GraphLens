import type { IsoIconProps } from './PersonIcon.tsx';

export type TaskCubeSymbol =
  | 'ledger'
  | 'database'
  | 'document'
  | 'code'
  | 'shield'
  | 'vault'
  | 'nodes'
  | 'rule';

export interface TaskCubeIconProps extends IsoIconProps {
  highlighted?: boolean;
  symbol?: TaskCubeSymbol;
}

/**
 * Pure vector emblems projected flat onto the top isometric diamond face of the cube.
 * Uses zero Unicode characters or font glyphs.
 */
function TopFaceVectorSymbol({
  symbol,
  strokeColor,
}: {
  symbol: TaskCubeSymbol;
  strokeColor: string;
}) {
  if (symbol === 'vault') {
    return (
      <ellipse
        cx="0"
        cy="-6"
        rx="5.4"
        ry="3.1"
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.65"
      />
    );
  }

  if (symbol === 'database') {
    return (
      <g stroke={strokeColor} strokeWidth="1.2" fill="none">
        <polygon points="0,-10.2 6.8,-6.3 0,-2.4 -6.8,-6.3" />
        <line x1="-3.4" y1="-8.2" x2="3.4" y2="-4.3" />
        <line x1="3.4" y1="-8.2" x2="-3.4" y2="-4.3" />
      </g>
    );
  }

  if (symbol === 'document') {
    return (
      <g stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round">
        <line x1="-4.5" y1="-6.8" x2="2" y2="-3.4" />
        <line x1="-2.2" y1="-8.2" x2="4.3" y2="-4.8" />
        <line x1="-0.2" y1="-9.5" x2="5.2" y2="-6.7" />
      </g>
    );
  }

  if (symbol === 'code') {
    return (
      <g stroke={strokeColor} strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <polyline points="-1.2,-8.8 -5.2,-6 -1.2,-3.2" />
        <polyline points="1.2,-8.8 5.2,-6 1.2,-3.2" />
      </g>
    );
  }

  if (symbol === 'shield') {
    return (
      <polygon
        points="0,-10 5.5,-7 3.5,-3 0,-2 -3.5,-3 -5.5,-7"
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    );
  }

  if (symbol === 'nodes') {
    return (
      <g stroke={strokeColor} strokeWidth="1.15" fill={strokeColor}>
        <line x1="-4.5" y1="-6" x2="0" y2="-8.6" />
        <line x1="0" y1="-8.6" x2="4.5" y2="-6" />
        <line x1="-4.5" y1="-6" x2="0" y2="-3.5" />
        <circle cx="-4.5" cy="-6" r="1.25" />
        <circle cx="0" cy="-8.6" r="1.25" />
        <circle cx="4.5" cy="-6" r="1.25" />
        <circle cx="0" cy="-3.5" r="1.25" />
      </g>
    );
  }

  if (symbol === 'rule') {
    return (
      <g stroke={strokeColor} strokeWidth="1.25" strokeLinecap="round" fill="none">
        <polyline points="-4.5,-6 -0.5,-6 3.5,-8.5" />
        <polyline points="-0.5,-6 3.5,-3.5" />
        <circle cx="-4.5" cy="-6" r="1.1" fill={strokeColor} />
        <circle cx="3.8" cy="-8.5" r="1.1" fill={strokeColor} />
        <circle cx="3.8" cy="-3.5" r="1.1" fill={strokeColor} />
      </g>
    );
  }

  // 'ledger' interlocking wave
  return (
    <polyline
      points="-5.5,-6.2 -2.2,-4.2 0,-7.6 2.2,-4.2 5.5,-6.2"
      fill="none"
      stroke={strokeColor}
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/**
 * Custom isometric 3D beveled task/data cube with crisp vector symbol on the top face
 * and optional yellow illuminated highlight state.
 */
export function TaskCubeIcon({
  size = 44,
  accentColor = '#F5C542',
  highlighted = false,
  symbol = 'database',
  className,
}: TaskCubeIconProps) {
  const topFill = highlighted ? accentColor : '#282C37';
  const leftFill = highlighted ? '#B3871B' : '#14161D';
  const rightFill = highlighted ? '#CFA024' : '#1D202A';
  const edgeStroke = highlighted ? '#FDE047' : '#5E6476';
  const emblemColor = highlighted ? '#111113' : '#F4F4F5';

  return (
    <svg
      width={size}
      height={size}
      viewBox="-22 -20 44 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <polygon points="0,16 -17,7.5 0,-1 17,7.5" fill="#07080B" fillOpacity="0.72" />

      {/* Left vertical cube face */}
      <polygon
        points="-14,-6 0,1.5 0,13.5 -14,6"
        fill={leftFill}
        stroke={edgeStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Right vertical cube face */}
      <polygon
        points="0,1.5 14,-6 14,6 0,13.5"
        fill={rightFill}
        stroke={edgeStroke}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Top isometric diamond surface */}
      <polygon
        points="0,-13.5 14,-6 0,1.5 -14,-6"
        fill={topFill}
        stroke={edgeStroke}
        strokeWidth="1"
        strokeLinejoin="round"
      />

      <TopFaceVectorSymbol symbol={symbol} strokeColor={emblemColor} />
    </svg>
  );
}
