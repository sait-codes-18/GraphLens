import type { IsoIconProps } from './PersonIcon.tsx';

/**
 * Custom isometric 3D stacked cylindrical database icon with grooved platter tiers,
 * metallic top rim, and subtle yellow active status LED.
 */
export function DatabaseIcon({
  size = 44,
  accentColor = '#F5C542',
  className,
}: IsoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-22 -22 44 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="0" cy="14" rx="13.5" ry="7.2" fill="#07080B" fillOpacity="0.72" />

      {/* Outer cylindrical shell */}
      <path
        d="M -12 -7.5 L -12 9.5 A 12 6.5 0 0 0 12 9.5 L 12 -7.5 Z"
        fill="#191B23"
        stroke="#575D6F"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Right-side metallic shading highlight */}
      <path
        d="M 1 -1.2 L 1 15.6 A 12 6.5 0 0 0 12 9.5 L 12 -7.5 A 12 6.5 0 0 1 1 -1.2 Z"
        fill="#242733"
        fillOpacity="0.65"
      />

      {/* Stacked platter divider grooves */}
      <path
        d="M -12 -1.8 A 12 6.5 0 0 0 12 -1.8"
        fill="none"
        stroke="#484E5E"
        strokeWidth="1.05"
      />
      <path
        d="M -12 3.8 A 12 6.5 0 0 0 12 3.8"
        fill="none"
        stroke="#484E5E"
        strokeWidth="1.05"
      />

      {/* Top cylindrical disc cap */}
      <ellipse
        cx="0"
        cy="-7.5"
        rx="12"
        ry="6.5"
        fill="#2F3340"
        stroke="#73798F"
        strokeWidth="1"
      />
      {/* Recessed inner platter circle */}
      <ellipse
        cx="0"
        cy="-7.5"
        rx="7.8"
        ry="4.1"
        fill="#222530"
        stroke="#515768"
        strokeWidth="0.75"
      />

      {/* Tiny illuminated yellow LED indicator dots on platter tiers */}
      <circle cx="-7" cy="1.8" r="1.05" fill={accentColor} />
      <circle cx="-7" cy="7.4" r="0.95" fill="#9CA3AF" />
    </svg>
  );
}
