import type { IsoIconProps } from './PersonIcon.tsx';

/**
 * Custom isometric 3D stacked gold coin emblem with pure vector currency motif
 * matching the yellow coin medallion in the reference.
 */
export function FinanceIcon({
  size = 44,
  accentColor = '#F5C542',
  className,
}: IsoIconProps) {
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
      <ellipse cx="0" cy="13" rx="14.5" ry="7.8" fill="#07080B" fillOpacity="0.72" />

      {/* Bottom Coin Tier */}
      <path
        d="M -12.5 5.2 L -12.5 9.2 A 12.5 6.8 0 0 0 12.5 9.2 L 12.5 5.2 Z"
        fill="#A47916"
        stroke="#C4931E"
        strokeWidth="0.85"
      />
      <ellipse cx="0" cy="5.2" rx="12.5" ry="6.8" fill="#CFA024" stroke="#E5B633" strokeWidth="0.85" />

      {/* Middle Coin Tier */}
      <path
        d="M -12.5 0.2 L -12.5 4.2 A 12.5 6.8 0 0 0 12.5 4.2 L 12.5 0.2 Z"
        fill="#B5871B"
        stroke="#D4A024"
        strokeWidth="0.85"
      />
      <ellipse cx="0" cy="0.2" rx="12.5" ry="6.8" fill="#DDA92A" stroke="#F5C542" strokeWidth="0.85" />

      {/* Top Coin Tier */}
      <path
        d="M -12.5 -4.8 L -12.5 -0.8 A 12.5 6.8 0 0 0 12.5 -0.8 L 12.5 -4.8 Z"
        fill="#C4931E"
        stroke="#EAB308"
        strokeWidth="0.85"
      />
      <ellipse
        cx="0"
        cy="-4.8"
        rx="12.5"
        ry="6.8"
        fill={accentColor}
        stroke="#FDE047"
        strokeWidth="1"
      />
      {/* Recessed coin inner rim */}
      <ellipse
        cx="0"
        cy="-4.8"
        rx="8.8"
        ry="4.7"
        fill="none"
        stroke="#8C630A"
        strokeWidth="0.85"
      />

      {/* Vector double-arc currency emblem on top coin face */}
      <path
        d="M 2.8 -7.2 C -1.8 -8.2, -3.5 -5.8, 0 -4.8 C 3.5 -3.8, 1.8 -1.4, -2.8 -2.4"
        fill="none"
        stroke="#15161B"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <line x1="0" y1="-8.2" x2="0" y2="-1.4" stroke="#15161B" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}
