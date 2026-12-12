import type { IsoIconProps } from './PersonIcon.tsx';

export interface MonitorIconProps extends IsoIconProps {
  pulse?: number;
}

/**
 * Custom isometric 3D desktop workstation monitor with tilted yellow display screen,
 * angled stand neck, extruded base plate, and live telemetry bars.
 */
export function MonitorIcon({
  size = 48,
  accentColor = '#F5C542',
  pulse = 0,
  className,
}: MonitorIconProps) {
  const w1 = 2 + Math.sin(pulse * 1.4) * 5;
  const w2 = 5 + Math.cos(pulse * 1.1) * 4;
  const w3 = 0 + Math.sin(pulse * 1.7 + 1.2) * 4.5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -22 48 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <polygon points="0,19 -14,12 0,5 14,12" fill="#07080B" fillOpacity="0.72" />

      {/* Isometric monitor base foot */}
      <polygon
        points="0,15.5 9,10.8 0,6.2 -9,10.8"
        fill="#272A35"
        stroke="#575C6E"
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      {/* Neck stem */}
      <polygon
        points="-1.6,10.5 1.6,10.5 1.6,3 -1.6,3"
        fill="#1D2029"
        stroke="#4A4F5F"
        strokeWidth="0.75"
      />

      {/* Isometric angled display chassis */}
      <g transform="translate(0, -3.5) skewY(-24)">
        {/* Monitor rear bevel depth */}
        <rect
          x="-13.5"
          y="-10"
          width="27"
          height="18"
          rx="2.2"
          fill="#191B23"
          stroke="#555A6B"
          strokeWidth="0.95"
        />
        {/* Illuminated yellow display panel */}
        <rect
          x="-11.3"
          y="-7.9"
          width="22.6"
          height="13.8"
          rx="1.2"
          fill={accentColor}
          fillOpacity="0.92"
        />
        {/* Subtle dark telemetry lines inside screen */}
        <line
          x1="-8.2"
          y1="-3.5"
          x2={w1}
          y2="-3.5"
          stroke="#15171D"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <line
          x1="-8.2"
          y1="0"
          x2={w2}
          y2="0"
          stroke="#15171D"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.72"
        />
        <line
          x1="-8.2"
          y1="3.4"
          x2={w3}
          y2="3.4"
          stroke="#15171D"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeOpacity="0.52"
        />
      </g>
    </svg>
  );
}
