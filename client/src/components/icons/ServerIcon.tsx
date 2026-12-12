import type { IsoIconProps } from './PersonIcon.tsx';

/**
 * Custom isometric 3D enterprise server cabinet / infrastructure block
 * matching the top-left Enterprise Context plate in the reference.
 */
export function ServerIcon({
  size = 48,
  accentColor = '#F5C542',
  className,
}: IsoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <polygon
        points="0,20 -18,10.5 0,1 18,10.5"
        fill="#07080B"
        fillOpacity="0.72"
      />

      {/* Left cabinet face (front-left isometric plane) */}
      <polygon
        points="-16,-5 0,3.5 0,18 -16,9.5"
        fill="#171921"
        stroke="#525768"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Right cabinet face (front-right isometric plane) */}
      <polygon
        points="0,3.5 16,-5 16,9.5 0,18"
        fill="#212430"
        stroke="#5E6478"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />

      {/* Top roof face */}
      <polygon
        points="0,-13.5 16,-5 0,3.5 -16,-5"
        fill="#2E3240"
        stroke="#6E7489"
        strokeWidth="0.95"
        strokeLinejoin="round"
      />

      {/* Recessed rooftop ventilation pad */}
      <polygon
        points="0,-10.4 10.2,-5 0,0.4 -10.2,-5"
        fill="#1E212B"
        stroke="#4D5263"
        strokeWidth="0.7"
      />

      {/* Server blade horizontal rack slots on left face */}
      {[0, 1, 2].map((row) => {
        const dy = row * 3.8;
        return (
          <g key={`blade-${row}`}>
            <line
              x1="-13.2"
              y1={-1.5 + dy}
              x2="-2.5"
              y2={4.2 + dy}
              stroke="#3E4352"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            {/* Yellow LED status indicator */}
            <circle
              cx="-12.2"
              cy={-1.0 + dy}
              r="0.95"
              fill={row === 1 ? '#D4D4D8' : accentColor}
            />
          </g>
        );
      })}

      {/* Server panel grilles / windows on right face */}
      {[0, 1, 2].map((row) => {
        const dy = row * 3.8;
        return (
          <g key={`grille-${row}`}>
            <line
              x1="2.8"
              y1={4.2 + dy}
              x2="13.2"
              y2={-1.3 + dy}
              stroke="#484E60"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <circle cx="12.2" cy={-0.8 + dy} r="0.85" fill={row === 0 ? accentColor : '#71717A'} />
          </g>
        );
      })}
    </svg>
  );
}
