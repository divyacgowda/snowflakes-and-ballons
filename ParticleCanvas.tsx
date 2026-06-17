import { Particle } from '../types';

interface ParticleCanvasProps {
  particles: Particle[];
}

export default function ParticleCanvas({ particles }: ParticleCanvasProps) {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {particles.map((p) => {
        // Calculate a stable variant based on the unique ID
        const variant = p.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 3;

        return (
          <div
            key={p.id}
            id={`particle-${p.id}`}
            className="absolute top-0 left-0 transition-opacity duration-300"
            style={{
              width: `${p.size}px`,
              height: p.type === 'snowflake' ? `${p.size}px` : `${p.size * 1.35}px`,
              opacity: p.opacity,
              transform: `translate3d(${p.x}px, ${p.y}px, 0) rotate(${p.rotation + (p.type === 'balloon' ? p.balloonAngle : 0)}deg)`,
              filter: p.blur && p.blur > 0.15 ? `blur(${p.blur}px)` : undefined,
              willChange: 'transform, opacity',
            }}
          >
            {p.type === 'snowflake' ? (
              variant === 0 ? (
                /* Variant 0: High-fidelity Dendritic Crystal */
                <svg 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke={p.color} 
                  strokeWidth="1.4" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  className="w-full h-full drop-shadow-[0_0_8px_rgba(186,230,253,0.7)]"
                >
                  <line x1="12" y1="2" x2="12" y2="22" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <line x1="5" y1="5" x2="19" y2="19" />
                  <line x1="5" y1="19" x2="19" y2="5" />
                  <path d="M12 5l2.5 2.5M12 5l-2.5 2.5M12 19l2.5-2.5M12 19l-2.5-2.5M5 12l2.5 2.5M5 12l2.5-2.5M19 12l-2.5 2.5M19 12l-2.5-2.5" />
                </svg>
              ) : variant === 1 ? (
                /* Variant 1: Ice Star Geometric Plate */
                <svg 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke={p.color} 
                  strokeWidth="1.2" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                  className="w-full h-full drop-shadow-[0_0_10px_rgba(56,189,248,0.6)]"
                >
                  <polygon points="12,2 15,9 22,12 15,15 12,22 9,15 2,12 9,9" />
                  <circle cx="12" cy="12" r="3" fill="none" strokeWidth="0.8" />
                  <line x1="12" y1="2" x2="12" y2="22" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                </svg>
              ) : (
                /* Variant 2: Delicate Stellar Lace Crystal */
                <svg 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke={p.color} 
                  strokeWidth="1.6" 
                  strokeLinecap="round" 
                  className="w-full h-full drop-shadow-[0_0_6px_rgba(255,255,255,0.7)]"
                >
                  <line x1="12" y1="3" x2="12" y2="21" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="5.64" y1="5.64" x2="18.36" y2="18.36" />
                  <line x1="5.64" y1="18.36" x2="18.36" y2="5.64" />
                  <path d="M12 6.5l2 1.5M12 6.5l-2 1.5M12 17.5l2-1.5M12 17.5l-2-1.5" />
                  <path d="M6.5 12l1.5 2M6.5 12l1.5-2M17.5 12l-1.5 2M17.5 12l-1.5-2" />
                </svg>
              )
            ) : (
              /* Glossy Specular 3D Shaded Balloon Vector */
              <svg 
                viewBox="0 0 32 45" 
                fill="none" 
                xmlns="http://www.w3.org/2000/svg" 
                className="w-full h-full drop-shadow-[0_5px_8px_rgba(15,23,42,0.18)]"
              >
                <defs>
                  <radialGradient id={`balloonGrad-${p.id}`} cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
                    <stop offset="50%" stopColor={p.color} stopOpacity="0.95" />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity="0.4" />
                  </radialGradient>
                </defs>
                <path 
                  d="M16 2C8.2 2 2 8 2 15.4C2 21.8 5.4 27.2 10.6 29.8L12.5 35L19.5 35L21.4 29.8C26.6 27.2 30 21.8 30 15.4C30 8 23.8 2 16 2Z" 
                  fill={`url(#balloonGrad-${p.id})`} 
                />
                <path d="M13.5 35L18.5 35L16 38.5L13.5 35Z" fill="#334155" />
                <path 
                  d="M16 38.5C15 41.5, 17.5 42, 16 44.5" 
                  stroke="#475569" 
                  strokeWidth="1.2" 
                  strokeLinecap="round" 
                  fill="none" 
                />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}

