import type { IsoIconProps } from './PersonIcon.tsx';

export interface AnalyticsIconProps extends IsoIconProps {
  phase?: number;
}

/**
 * Custom isometric 3D analytics dashboard slab with dual chart surfaces,
 * vertical bar columns, and thin yellow trend lines matching the Usage Insights plate.
 */
export function AnalyticsIcon({
  size = 54,
  accentColor = '#F5C542',
  phase = 0,
  className,
}: AnalyticsIconProps) {
  const b1 = 3.5 + Math.sin(phase * 2.1) * 1.6;
  const b2 = 6.2 + Math.cos(phase * 1.7) * 1.8;
  const b3 = 4.8 + Math.sin(phase * 2.6 + 1) * 2.0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-28 -22 56 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <polygon points="0,19 -24,6.5 0,-6 24,6.5" fill="#07080B" fillOpacity="0.72" />

      {/* Left beveled thickness */}
      <polygon
        points="-22,3.5 0,15 0,18.5 -22,7"
        fill="#111318"
        stroke="#3A3E4C"
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      {/* Right beveled thickness */}
      <polygon
        points="0,15 22,3.5 22,7 0,18.5"
        fill="#171920"
        stroke="#434858"
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      {/* Main dark isometric chart board */}
      <polygon
        points="0,-8 22,3.5 0,15 -22,3.5"
        fill="#1D2028"
        stroke="#5A6073"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Recessed inner chart frame */}
      <polygon
        points="0,-4.8 16.5,3.8 0,12.2 -16.5,3.8"
        fill="#12141B"
        stroke="#2F3442"
        strokeWidth="0.75"
      />

      {/* Coordinate horizontal guide lines */}
      <line x1="-11" y1="3.8" x2="0" y2="-1.8" stroke="#282C38" strokeWidth="0.65" />
      <line x1="-5" y1="6.8" x2="6" y2="1.2" stroke="#282C38" strokeWidth="0.65" />

      {/* Tiny isometric vertical bar columns */}
      <line x1="-8.5" y1="5.2" x2="-8.5" y2={5.2 - b1} stroke="#5B6275" strokeWidth="2.1" strokeLinecap="round" />
      <line x1="-4.5" y1="7.2" x2="-4.5" y2={7.2 - b2} stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
      <line x1="-0.5" y1="9.2" x2="-0.5" y2={9.2 - b3} stroke="#8B92A6" strokeWidth="2.1" strokeLinecap="round" />

      {/* Thin yellow isometric trend line graph */}
      <polyline
        points="-12.5,3.5 -6.2,0.4 -1.5,3.8 4.8,-0.6 11.2,2.6"
        fill="none"
        stroke={accentColor}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11.2" cy="2.6" r="1.45" fill="#FEF08A" />
    </svg>
  );
}
