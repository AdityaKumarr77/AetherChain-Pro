import React, { useEffect, useRef } from 'react';

interface WaveBackdropProps {
  /** True when chain integrity check has failed */
  tampered?: boolean;
  /** True when a block is actively being mined */
  mining?: boolean;
  /** Toggle animation on/off */
  enabled?: boolean;
}

export const WaveBackdrop: React.FC<WaveBackdropProps> = ({
  tampered = false,
  mining = false,
  enabled = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.4 });
  const stateRef = useRef({ tampered, mining, enabled });

  useEffect(() => {
    stateRef.current = { tampered, mining, enabled };
  }, [tampered, mining, enabled]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      pointerRef.current.x = e.clientX / Math.max(window.innerWidth, 1);
      pointerRef.current.y = e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const { tampered: isTampered, mining: isMining, enabled: isEnabled } = stateRef.current;
      ctx.clearRect(0, 0, width, height);

      // Subtle atmospheric radial glow in top-left & bottom-right
      const g1 = ctx.createRadialGradient(
        width * (0.15 + pointerRef.current.x * 0.14),
        height * 0.12,
        0,
        width * 0.25,
        height * 0.18,
        width * 0.65
      );
      if (isTampered) {
        g1.addColorStop(0, 'rgba(226, 85, 72, 0.16)');
        g1.addColorStop(1, 'rgba(13, 12, 10, 0)');
      } else {
        g1.addColorStop(0, isMining ? 'rgba(245, 165, 98, 0.19)' : 'rgba(224, 122, 56, 0.13)');
        g1.addColorStop(1, 'rgba(13, 12, 10, 0)');
      }
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * 0.85,
        height * 0.8,
        0,
        width * 0.82,
        height * 0.78,
        width * 0.55
      );
      g2.addColorStop(0, isTampered ? 'rgba(216, 173, 75, 0.08)' : 'rgba(58, 183, 168, 0.10)');
      g2.addColorStop(1, 'rgba(13, 12, 10, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // 3D-perspective ribbon waves
      const px = (pointerRef.current.x - 0.5) * 2;
      const py = (pointerRef.current.y - 0.5) * 2;
      const waveCount = 10;
      const baseTop = height * 0.54;
      const step = Math.max(24, width / 56);

      for (let w = 0; w < waveCount; w++) {
        const depth = w / (waveCount - 1); // 0 far, 1 near
        const yBase = baseTop + depth * height * 0.42 + py * depth * 18;
        const amp = (isMining ? 38 : isTampered ? 34 : 24) * (0.45 + depth * 0.85);
        const freq = 0.003 + depth * 0.0018;
        const speed = t * (isMining ? 1.85 : isTampered ? 1.45 : 0.72) + w * 0.55;

        ctx.beginPath();
        let first = true;
        for (let x = -step; x <= width + step; x += step) {
          const wave1 = Math.sin(x * freq + speed + px * 0.9);
          const wave2 = Math.cos(x * freq * 1.9 - speed * 0.7 + depth * 2.2) * 0.42;
          const wave3 = Math.sin(x * freq * 0.45 + speed * 0.4) * 0.35;
          const y = yBase + (wave1 + wave2 + wave3) * amp;
          if (first) {
            ctx.moveTo(x, y);
            first = false;
          } else {
            ctx.lineTo(x, y);
          }
        }

        // Fill subtle translucent depth skirt on front layers
        if (w >= waveCount - 3) {
          ctx.lineTo(width + step, height + 20);
          ctx.lineTo(-step, height + 20);
          ctx.closePath();
          const fillAlpha = 0.025 + (depth - 0.6) * 0.05;
          ctx.fillStyle = isTampered
            ? `rgba(226, 85, 72, ${fillAlpha.toFixed(3)})`
            : w === waveCount - 1
            ? `rgba(58, 183, 168, ${(fillAlpha * 0.7).toFixed(3)})`
            : `rgba(224, 122, 56, ${fillAlpha.toFixed(3)})`;
          ctx.fill();
        }

        // Stroke luminous wave crest
        const alpha = 0.07 + depth * 0.24;
        ctx.strokeStyle = isTampered
          ? `rgba(226, 85, 72, ${alpha.toFixed(3)})`
          : w % 3 === 1
          ? `rgba(58, 183, 168, ${(alpha * 0.85).toFixed(3)})`
          : w % 3 === 2
          ? `rgba(216, 173, 75, ${(alpha * 0.65).toFixed(3)})`
          : `rgba(224, 122, 56, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.8 + depth * 1.1;
        ctx.stroke();

        // Sparse glowing node markers traveling along crests
        if (w % 2 === 0) {
          for (let x = step * 3; x < width; x += step * 7) {
            const nx = x + Math.sin(t * 0.3 + w) * 14;
            const wave1 = Math.sin(nx * freq + speed + px * 0.9);
            const wave2 = Math.cos(nx * freq * 1.9 - speed * 0.7 + depth * 2.2) * 0.42;
            const wave3 = Math.sin(nx * freq * 0.45 + speed * 0.4) * 0.35;
            const ny = yBase + (wave1 + wave2 + wave3) * amp;
            const r = 1.1 + depth * 1.5;

            ctx.beginPath();
            ctx.arc(nx, ny, r, 0, Math.PI * 2);
            ctx.fillStyle = isTampered
              ? `rgba(245, 130, 120, ${(alpha * 1.35).toFixed(3)})`
              : w % 4 === 0
              ? `rgba(245, 165, 98, ${(alpha * 1.35).toFixed(3)})`
              : `rgba(111, 224, 210, ${(alpha * 1.25).toFixed(3)})`;
            ctx.fill();
          }
        }
      }

      if (isEnabled && !prefersReduced) {
        t += 0.014;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-95"
    />
  );
};
