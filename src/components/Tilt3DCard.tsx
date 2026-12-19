import React, { useRef, useState } from 'react';

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  /** Max rotation in degrees */
  maxTilt?: number;
  /** Disable 3D tilt smoothly */
  enabled?: boolean;
  /** Highlight tint color on specular sheen */
  accent?: 'copper' | 'patina' | 'rust' | 'brass';
  onClick?: () => void;
}

const ACCENT_GLOW: Record<NonNullable<Tilt3DCardProps['accent']>, string> = {
  copper: 'rgba(224, 122, 56, 0.22)',
  patina: 'rgba(58, 183, 168, 0.20)',
  rust: 'rgba(226, 85, 72, 0.28)',
  brass: 'rgba(216, 173, 75, 0.22)',
};

export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTilt = 9,
  enabled = true,
  accent = 'copper',
  onClick,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  const [sheen, setSheen] = useState({ x: 50, y: 50, active: false });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const rotY = (px - 0.5) * maxTilt * 2;
    const rotX = (0.5 - py) * maxTilt * 2;
    setTransform(
      `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.015,1.015,1.015)`
    );
    setSheen({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
    setSheen((s) => ({ ...s, active: false }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      style={{
        transform: enabled ? transform : undefined,
        transformStyle: 'preserve-3d',
        transition: sheen.active
          ? 'transform 70ms ease-out'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative will-change-transform ${className}`}
    >
      {/* Dynamic specular light reflection */}
      {enabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: sheen.active ? 1 : 0,
            background: `radial-gradient(320px circle at ${sheen.x}% ${sheen.y}%, ${ACCENT_GLOW[accent]}, transparent 65%)`,
          }}
        />
      )}
      {children}
    </div>
  );
};
