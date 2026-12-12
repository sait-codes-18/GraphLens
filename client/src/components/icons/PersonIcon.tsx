import { useId } from 'react';

export interface IsoIconProps {
  size?: number;
  accentColor?: string;
  className?: string;
}

export interface PersonIconProps extends IsoIconProps {
  variant?: 'single' | 'pair' | 'group';
}

function SingleBust({
  cx,
  cy,
  scale = 1,
  gradId,
  accentColor,
}: {
  cx: number;
  cy: number;
  scale?: number;
  gradId: string;
  accentColor: string;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {/* Ground drop shadow */}
      <ellipse cx="0" cy="11" rx="11.5" ry="5.5" fill="#08090C" fillOpacity="0.72" />

      {/* Isometric 3D torso / shoulders with angled facet depth */}
      <path
        d="M -10.5 9.5 C -10.5 2.2, -5.5 -1.2, 0 -1.2 C 5.5 -1.2, 10.5 2.2, 10.5 9.5 C 7 12.2, -7 12.2, -10.5 9.5 Z"
        fill={`url(#${gradId})`}
        stroke="#62687A"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Shaded right torso plane for 3D isometric lighting */}
      <path
        d="M 1 -1.1 C 6 -0.8, 10.3 2.5, 10.3 9.4 C 7.5 11.4, 3.5 11.9, 1 11.9 Z"
        fill="#15171E"
        fillOpacity="0.65"
      />
      {/* Subtle collar / shoulder seam */}
      <path
        d="M -4.2 -0.2 Q 0 2.6 4.2 -0.2"
        fill="none"
        stroke="#7C8296"
        strokeWidth="0.75"
        strokeOpacity="0.7"
      />

      {/* Faceted 3D head */}
      <circle
        cx="0"
        cy="-7.5"
        r="5.1"
        fill={`url(#${gradId})`}
        stroke="#6B7285"
        strokeWidth="0.9"
      />
      {/* Top-left metallic hair/crown facet */}
      <path
        d="M -4.5 -8.5 C -3.8 -12.3, 1.8 -13.1, 4.3 -9.8 C 2.2 -10.8, -1.8 -10.4, -4.5 -8.5 Z"
        fill="#8A90A4"
        fillOpacity="0.45"
      />
      {/* Tiny yellow status pin on shoulder */}
      <circle cx="-5.5" cy="4.2" r="1.15" fill={accentColor} />
    </g>
  );
}

/**
 * Custom isometric 3D human silhouette icon matching the dark faceted operator busts
 * on the Beamy reference platform.
 */
export function PersonIcon({
  size = 48,
  accentColor = '#F5C542',
  variant = 'single',
  className,
}: PersonIconProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `person-grad-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -22 48 44"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6E7487" />
          <stop offset="50%" stopColor="#343844" />
          <stop offset="100%" stopColor="#1B1D25" />
        </linearGradient>
      </defs>

      {variant === 'single' && (
        <SingleBust cx={0} cy={1} scale={1.08} gradId={gradId} accentColor={accentColor} />
      )}

      {variant === 'pair' && (
        <>
          <SingleBust cx={-6.5} cy={-1} scale={0.84} gradId={gradId} accentColor={accentColor} />
          <SingleBust cx={6.5} cy={3} scale={0.86} gradId={gradId} accentColor={accentColor} />
        </>
      )}

      {variant === 'group' && (
        <>
          <SingleBust cx={0} cy={-4} scale={0.76} gradId={gradId} accentColor={accentColor} />
          <SingleBust cx={-9.5} cy={2.5} scale={0.78} gradId={gradId} accentColor={accentColor} />
          <SingleBust cx={9.5} cy={3.5} scale={0.78} gradId={gradId} accentColor={accentColor} />
        </>
      )}
    </svg>
  );
}
