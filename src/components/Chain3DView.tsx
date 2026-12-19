import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  GitFork,
  Move3d,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { shortHash } from '../blockchain/crypto.js';
import type { Block } from '../types/blockchain';

type Layout3D = 'chain' | 'helix' | 'ring';

interface Chain3DViewProps {
  chain: Block[];
  brokenBlockIndex: number | null;
  selectedIndex: number;
  nameFor: (addr: string) => string;
  onSelect: (index: number) => void;
  onOpenMerkle: (block: Block) => void;
  onTamper: (blockIndex: number) => void;
}

export const Chain3DView: React.FC<Chain3DViewProps> = ({
  chain,
  brokenBlockIndex,
  selectedIndex,
  nameFor,
  onSelect,
  onOpenMerkle,
  onTamper,
}) => {
  const [rotX, setRotX] = useState(-16);
  const [rotY, setRotY] = useState(-24);
  const [zoom, setZoom] = useState(0.95);
  const [layout, setLayout] = useState<Layout3D>('chain');
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [dragging, setDragging] = useState(false);

  const dragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0 });
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!autoOrbit || dragging) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      setRotY((y) => y + dt * 11);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [autoOrbit, dragging]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-block-btn="true"]')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: rotX,
      baseY: rotY,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setRotY(dragRef.current.baseY + dx * 0.38);
    setRotX(Math.max(-55, Math.min(45, dragRef.current.baseX - dy * 0.28)));
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
    setDragging(false);
  };

  const resetView = () => {
    setRotX(-16);
    setRotY(-24);
    setZoom(0.95);
    setAutoOrbit(true);
  };

  const getBlockTransform = (idx: number, total: number) => {
    const center = (total - 1) / 2;
    const offset = idx - center;

    if (layout === 'chain') {
      const spacing = Math.min(220, 720 / Math.max(total - 1, 1));
      const x = offset * spacing;
      const y = Math.sin(idx * 0.9) * 18;
      const z = Math.cos(idx * 0.7) * 32;
      return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px)`;
    }

    if (layout === 'helix') {
      const angle = offset * 48;
      const rad = (angle * Math.PI) / 180;
      const radius = 190;
      const x = Math.sin(rad) * radius;
      const z = Math.cos(rad) * radius - 30;
      const y = offset * 46;
      return `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${angle.toFixed(1)}deg)`;
    }

    // Ring layout
    const angle = (idx / Math.max(total, 1)) * 360;
    const radius = Math.max(210, total * 48);
    return `rotateY(${angle.toFixed(1)}deg) translateZ(${radius}px)`;
  };

  const selected = chain.find((b) => b.index === selectedIndex) ?? chain[chain.length - 1];
  const selectedBroken = brokenBlockIndex !== null && selected.index >= brokenBlockIndex;

  return (
    <div className="machined-panel overflow-hidden">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wire bg-carbon/90 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center border border-copper/50 bg-copper/15 text-copper-bright">
            <Move3d className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-semibold text-ivory">Interactive 3D Chain Stage</div>
            <div className="font-mono text-[10px] text-stone">
              Drag to orbit · Click any prism to inspect · {chain.length} blocks linked
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-wire bg-obsidian p-0.5 font-mono text-[10px]">
            {([
              { id: 'chain', label: 'Linear' },
              { id: 'helix', label: 'Helix' },
              { id: 'ring', label: 'Ring' },
            ] as { id: Layout3D; label: string }[]).map((m) => (
              <button
                key={m.id}
                onClick={() => setLayout(m.id)}
                className={`px-2.5 py-1 uppercase tracking-wider transition ${
                  layout === m.id
                    ? 'bg-copper text-obsidian font-semibold'
                    : 'text-stone hover:text-ivory'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setAutoOrbit((v) => !v)}
            className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
              autoOrbit
                ? 'border-patina/60 bg-patina/15 text-patina-bright'
                : 'border-wire bg-obsidian text-stone hover:text-ivory'
            }`}
            title="Toggle Auto-Orbit"
          >
            {autoOrbit ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            Orbit
          </button>

          <button
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.12).toFixed(2))))}
            className="border border-wire bg-obsidian p-1.5 text-stone transition hover:border-copper hover:text-ivory"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.12).toFixed(2))))}
            className="border border-wire bg-obsidian p-1.5 text-stone transition hover:border-copper hover:text-ivory"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={resetView}
            className="border border-wire bg-obsidian p-1.5 text-stone transition hover:border-copper hover:text-ivory"
            aria-label="Reset camera"
            title="Reset Camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Viewport */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={`cube-scene relative h-[360px] sm:h-[420px] w-full overflow-hidden select-none bg-gradient-to-b from-[#0F0D0A] via-[#13100C] to-[#0A0907] ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Tilted 3D Perspective Grid Floor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-40%] bottom-[-55%] h-[110%] grid-floor opacity-55"
          style={{
            transform: `perspective(600px) rotateX(72deg) translateY(20%) rotateZ(${(rotY * 0.15).toFixed(1)}deg)`,
            maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 75%)',
          }}
        />

        {/* 3D World */}
        <div
          className={`absolute inset-0 flex items-center justify-center ${
            dragging ? 'cube-world' : 'cube-world-smooth'
          }`}
          style={{
            transform: `scale(${zoom}) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`,
          }}
        >
          {chain.map((block, idx) => {
            const isBroken = brokenBlockIndex !== null && block.index >= brokenBlockIndex;
            const isSelected = block.index === selected.index;
            const borderCol = isBroken
              ? 'rgba(226, 85, 72, 0.85)'
              : isSelected
              ? 'rgba(245, 165, 98, 0.95)'
              : block.consensus === 'PoS'
              ? 'rgba(58, 183, 168, 0.55)'
              : 'rgba(224, 122, 56, 0.5)';
            const frontBg = isBroken
              ? 'linear-gradient(155deg, rgba(66,22,19,0.96), rgba(32,12,10,0.98))'
              : isSelected
              ? 'linear-gradient(155deg, rgba(44,31,20,0.96), rgba(22,17,12,0.98))'
              : 'linear-gradient(155deg, rgba(28,24,19,0.94), rgba(15,13,10,0.97))';
            const sideBg = isBroken
              ? 'rgba(130, 38, 30, 0.8)'
              : block.consensus === 'PoS'
              ? 'rgba(30, 92, 85, 0.7)'
              : 'rgba(128, 68, 28, 0.7)';

            return (
              <div
                key={block.index}
                className="block-prism"
                style={{ transform: getBlockTransform(idx, chain.length) }}
              >
                {/* Front Face */}
                <button
                  type="button"
                  data-block-btn="true"
                  onClick={() => onSelect(block.index)}
                  className="prism-face prism-front flex flex-col justify-between p-3 text-left transition-shadow"
                  style={{
                    background: frontBg,
                    borderColor: borderCol,
                    boxShadow: isSelected
                      ? isBroken
                        ? '0 0 28px rgba(226,85,72,0.45)'
                        : '0 0 30px rgba(224,122,56,0.42)'
                      : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ivory tabular-nums">
                      #{String(block.index).padStart(2, '0')}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                        isBroken
                          ? 'bg-rust/25 text-rust'
                          : block.consensus === 'PoS'
                          ? 'bg-patina/20 text-patina-bright'
                          : 'bg-copper/20 text-copper-bright'
                      }`}
                    >
                      {block.index === 0 ? 'GENESIS' : block.consensus}
                    </span>
                  </div>

                  <div className="space-y-1 font-mono text-[10px]">
                    <div className={`truncate font-medium ${isBroken ? 'text-rust' : 'text-patina-bright'}`}>
                      {shortHash(block.hash, 5)}
                    </div>
                    <div className="flex items-center justify-between text-stone">
                      <span>{block.transactions.length} TX</span>
                      <span className="tabular-nums">n:{block.nonce}</span>
                    </div>
                  </div>
                </button>

                {/* Back Face */}
                <div
                  className="prism-face prism-back flex items-center justify-center p-2 font-mono text-[10px] text-stone"
                  style={{ background: frontBg, borderColor: borderCol }}
                >
                  <div className="text-center">
                    <div className="text-ivory font-semibold">BLOCK #{block.index}</div>
                    <div className="mt-1 opacity-75">{shortHash(block.merkleRoot, 4)}</div>
                  </div>
                </div>

                {/* Sides */}
                <div className="prism-face prism-top" style={{ background: sideBg, borderColor: borderCol }} />
                <div className="prism-face prism-bottom" style={{ background: '#0E0C0A', borderColor: borderCol }} />
                <div className="prism-face prism-left" style={{ background: sideBg, borderColor: borderCol }} />
                <div className="prism-face prism-right" style={{ background: sideBg, borderColor: borderCol }} />
              </div>
            );
          })}
        </div>

        {/* HUD Corner Readout */}
        <div className="pointer-events-none absolute left-4 bottom-3 flex items-center gap-3 font-mono text-[10px] text-stone/90">
          <span className="inline-flex items-center gap-1">
            <Orbit className="h-3 w-3 text-copper" />
            X:{Math.round(rotX)}° Y:{Math.round(rotY % 360)}°
          </span>
          <span className="tabular-nums">Z:{Math.round(zoom * 100)}%</span>
        </div>

        <div className="pointer-events-none absolute right-4 bottom-3 flex items-center gap-3 font-mono text-[10px] text-stone">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 bg-copper" /> PoW
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 bg-patina" /> PoS
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 bg-rust" /> Tampered
          </span>
        </div>
      </div>

      {/* Selected Block Quick Inspector Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border-t px-4 py-3.5 sm:px-5 ${
          selectedBroken
            ? 'border-rust/60 bg-rust/10'
            : 'border-wire bg-surface/90'
        }`}
      >
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Box className={`h-4 w-4 ${selectedBroken ? 'text-rust' : 'text-copper-bright'}`} />
            <span className="font-display font-semibold text-ivory">
              Block #{String(selected.index).padStart(2, '0')}
            </span>
          </div>
          <div className="font-mono text-[11px] text-stone">
            Hash: <span className={selectedBroken ? 'text-rust' : 'text-patina-bright'}>{shortHash(selected.hash, 7)}</span>
          </div>
          <div className="font-mono text-[11px] text-stone">
            Prev: <span className="text-ivory/80">{shortHash(selected.previousHash, 6)}</span>
          </div>
          <div className="font-mono text-[11px] text-stone">
            Miner: <span className="text-ivory">{nameFor(selected.miner)}</span>
          </div>
          <div className="font-mono text-[11px] text-stone tabular-nums">
            Gas: <span className="text-brass">{selected.gasUsed.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onOpenMerkle(selected)}
            className="inline-flex items-center gap-1.5 border border-patina/50 bg-patina/15 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-patina-bright transition hover:bg-patina hover:text-obsidian"
          >
            <GitFork className="h-3.5 w-3.5" />
            Merkle Tree
          </button>
          {selected.index > 0 && (
            <button
              onClick={() => onTamper(selected.index)}
              className="inline-flex items-center gap-1.5 border border-rust/50 bg-rust/10 px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-rust transition hover:bg-rust hover:text-ivory"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Tamper
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
