import { useId } from 'react';

interface OceanWaveProps {
  splashing?: boolean;
  className?: string;
}

const SPLASH_RIPPLES = [
  { left: '22%', delay: '0.68s' },
  { left: '34%', delay: '0.82s' },
  { left: '50%', delay: '0.75s' },
  { left: '66%', delay: '0.92s' },
  { left: '78%', delay: '0.85s' },
];

export default function OceanWave({ splashing = false, className = '' }: OceanWaveProps) {
  const uid = useId().replace(/:/g, '');
  const pathId = `gentle-wave-${uid}`;

  return (
    <div
      className={`absolute bottom-0 left-0 w-full overflow-hidden leading-[0] z-0 pointer-events-none transition-transform duration-700 ${
        splashing ? 'ocean-wave-splash' : ''
      } ${className}`}
    >
      {splashing && (
        <div className="absolute inset-x-0 bottom-6 h-12 z-10 pointer-events-none">
          {SPLASH_RIPPLES.map((r, i) => (
            <span
              key={i}
              className="ocean-splash-ring"
              style={{ left: r.left, animationDelay: r.delay }}
            />
          ))}
        </div>
      )}

      <svg
        className="relative block w-full h-[18vh] min-h-[120px] max-h-[200px]"
        xmlns="http://www.w3.org/2000/svg"
        xmlnsXlink="http://www.w3.org/1999/xlink"
        viewBox="0 24 150 28"
        preserveAspectRatio="none"
        shapeRendering="auto"
      >
        <defs>
          <path
            id={pathId}
            d="M-160 44c30 0 58-18 88-18s 58 18 88 18 58-18 88-18 58 18 88 18 v44h-352z"
          />
        </defs>
        <g className="animate-ocean-surge-right">
          <use xlinkHref={`#${pathId}`} x="48" y="0" fill="rgba(0, 198, 255, 0.35)" />
        </g>
        <g className="animate-ocean-surge-left">
          <use xlinkHref={`#${pathId}`} x="48" y="3" fill="rgba(0, 114, 255, 0.32)" />
        </g>
        <g className="animate-ocean-surge-right-fast">
          <use xlinkHref={`#${pathId}`} x="48" y="5" fill="rgba(14, 165, 233, 0.42)" />
        </g>
        <g className="animate-ocean-surge-left-slow">
          <use xlinkHref={`#${pathId}`} x="48" y="7" fill="rgba(240, 249, 255, 0.88)" />
        </g>
      </svg>
    </div>
  );
}
