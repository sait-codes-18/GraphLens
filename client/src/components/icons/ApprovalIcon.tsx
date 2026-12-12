import type { IsoIconProps } from './PersonIcon.tsx';

export interface ApprovalIconProps extends IsoIconProps {
  status?: 'approved' | 'warning';
}

/**
 * Custom isometric 3D decision/approval unit pairing an extruded cube with
 * a 3D green circular checkmark badge or amber warning prism.
 */
export function ApprovalIcon({
  size = 46,
  accentColor = '#F5C542',
  status = 'approved',
  className,
}: ApprovalIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -20 48 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <polygon points="-4,15 -19,7.5 -4,0 11,7.5" fill="#07080B" fillOpacity="0.72" />

      {/* Base isometric cube */}
      <polygon
        points="-16,-4 -4,2.5 -4,12.5 -16,6"
        fill="#14161D"
        stroke="#525768"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <polygon
        points="-4,2.5 8,-4 8,6 -4,12.5"
        fill="#1D2029"
        stroke="#5C6275"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <polygon
        points="-4,-10.5 8,-4 -4,2.5 -16,-4"
        fill="#272B36"
        stroke="#666C80"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Micro vector document bars on top face */}
      <line x1="-7.5" y1="-4.8" x2="-1" y2="-1.5" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="-5" y1="-6.3" x2="1.2" y2="-3.1" stroke="#A1A7B8" strokeWidth="1" strokeLinecap="round" />

      {status === 'approved' ? (
        <g transform="translate(8.5, 2.5)">
          {/* 3D Green Checkmark Coin Extrusion */}
          <ellipse cx="0" cy="2.2" rx="7.2" ry="6.2" fill="#15803D" />
          <circle cx="0" cy="0" r="6.8" fill="#22C55E" stroke="#4ADE80" strokeWidth="0.9" />
          {/* Pure vector white check mark */}
          <polyline
            points="-3.1,0.1 -0.8,2.4 3.4,-2.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <g transform="translate(8.5, 1)">
          {/* 3D Amber Warning Prism */}
          <polygon
            points="0,-7.5 -6.5,4.2 6.5,4.2"
            fill="#231712"
            stroke="#E07A3A"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <line x1="0" y1="-3" x2="0" y2="0.4" stroke={accentColor} strokeWidth="1.35" strokeLinecap="round" />
          <circle cx="0" cy="2.3" r="0.8" fill={accentColor} />
        </g>
      )}
    </svg>
  );
}
