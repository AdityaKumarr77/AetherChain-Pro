import React, { useMemo, useState } from 'react';
import { Activity, BarChart3, Clock, Coins, Cpu, TrendingUp } from 'lucide-react';
import { Tilt3DCard } from './Tilt3DCard';
import type { Block, Wallet } from '../types/blockchain';

export interface ActivityEvent {
  id: string;
  time: string;
  kind: 'MINE' | 'TX' | 'STAKE' | 'CONTRACT' | 'FAUCET' | 'NETWORK' | 'SECURITY';
  message: string;
}

interface AnalyticsPanelProps {
  chain: Block[];
  wallets: Wallet[];
  balances: Record<string, number>;
  events: ActivityEvent[];
  tiltEnabled: boolean;
}

const EVENT_COLORS: Record<ActivityEvent['kind'], string> = {
  MINE: 'text-copper-bright border-copper/40 bg-copper/15',
  TX: 'text-patina-bright border-patina/40 bg-patina/15',
  STAKE: 'text-brass border-brass/40 bg-brass/15',
  CONTRACT: 'text-ivory border-wire-bright bg-surface-2',
  FAUCET: 'text-patina-bright border-patina/40 bg-patina/10',
  NETWORK: 'text-copper-bright border-copper/40 bg-copper/10',
  SECURITY: 'text-rust border-rust/50 bg-rust/15',
};

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  chain,
  wallets,
  balances,
  events,
  tiltEnabled,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const blockData = chain.map((b) => {
      const volume = b.transactions.reduce((sum, tx) => sum + tx.amount, 0);
      const fees = b.transactions.reduce((sum, tx) => sum + tx.fee, 0);
      return {
        index: b.index,
        txCount: b.transactions.length,
        volume,
        fees,
        consensus: b.consensus,
      };
    });
    const maxVol = Math.max(...blockData.map((d) => d.volume), 100);
    const totalVol = blockData.reduce((s, d) => s + d.volume, 0);
    const totalFees = blockData.reduce((s, d) => s + d.fees, 0);
    const powCount = chain.filter((b) => b.consensus === 'PoW').length;
    const posCount = chain.filter((b) => b.consensus === 'PoS').length;
    const totalStake = wallets.reduce((s, w) => s + w.staked, 0);
    const totalBalance = wallets.reduce((s, w) => s + Math.max(0, balances[w.publicKey] ?? 0), 0);

    return { blockData, maxVol, totalVol, totalFees, powCount, posCount, totalStake, totalBalance };
  }, [chain, wallets, balances]);

  // SVG path math for smooth volume curve
  const svgW = 640;
  const svgH = 210;
  const padX = 32;
  const padY = 26;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const points = metrics.blockData.map((d, i) => {
    const x =
      metrics.blockData.length <= 1
        ? svgW / 2
        : padX + (i / (metrics.blockData.length - 1)) * plotW;
    const y = padY + plotH - (d.volume / metrics.maxVol) * plotH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padY + plotH} L ${points[0].x} ${padY + plotH} Z`
      : '';

  const powPct = chain.length > 0 ? Math.round((metrics.powCount / chain.length) * 100) : 50;
  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="space-y-6">
      {/* Top Stat Trio */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Tilt3DCard enabled={tiltEnabled} accent="copper" className="machined-panel p-5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
            <span>Cumulative Volume</span>
            <TrendingUp className="h-4 w-4 text-copper" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-ivory">
            {metrics.totalVol.toFixed(1)} <span className="text-sm font-mono font-medium text-copper-bright">AETH</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-stone">Across {chain.length} sealed blocks</div>
        </Tilt3DCard>

        <Tilt3DCard enabled={tiltEnabled} accent="brass" className="machined-panel p-5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
            <span>Total Fees Collected</span>
            <Coins className="h-4 w-4 text-brass" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-ivory">
            {metrics.totalFees.toFixed(2)} <span className="text-sm font-mono font-medium text-brass">AETH</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-stone">Paid to miners & validators</div>
        </Tilt3DCard>

        <Tilt3DCard enabled={tiltEnabled} accent="patina" className="machined-panel p-5">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
            <span>Network Stake Pool</span>
            <Cpu className="h-4 w-4 text-patina" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold tabular-nums text-ivory">
            {metrics.totalStake.toLocaleString()} <span className="text-sm font-mono font-medium text-patina-bright">STK</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-stone">Secures Proof-of-Stake selection</div>
        </Tilt3DCard>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Smooth Volume Wave Chart */}
        <div className="machined-panel p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wire pb-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-ivory">
                <BarChart3 className="h-4 w-4 text-copper" />
                Block Volume Curve
              </h3>
              <p className="text-xs text-stone">Hover any block marker to inspect transferred value and fees.</p>
            </div>
            {activePoint && (
              <div className="border border-wire bg-obsidian px-3 py-1.5 font-mono text-[11px] tabular-nums">
                <span className="text-stone">Block #{activePoint.index}:</span>{' '}
                <span className="text-copper-bright font-semibold">{activePoint.volume.toFixed(1)} AETH</span>{' '}
                <span className="text-brass">({activePoint.fees.toFixed(2)} fee)</span>
              </div>
            )}
          </div>

          <div className="mt-4 w-full overflow-x-auto">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-52 w-full min-w-[360px]">
              <defs>
                <linearGradient id="copperArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E07A38" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#E07A38" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((g) => {
                const gy = padY + plotH * g;
                return (
                  <line
                    key={g}
                    x1={padX}
                    x2={svgW - padX}
                    y1={gy}
                    y2={gy}
                    stroke="#2B251E"
                    strokeDasharray={g === 1 ? undefined : '4 4'}
                  />
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#copperArea)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#F5A562"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {points.map((p, idx) => {
                const isActive = hoverIdx === idx || (hoverIdx === null && idx === points.length - 1);
                return (
                  <g
                    key={p.index}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    {isActive && (
                      <line
                        x1={p.x}
                        x2={p.x}
                        y1={padY}
                        y2={padY + plotH}
                        stroke="rgba(245,165,98,0.35)"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 6 : 4}
                      fill={p.consensus === 'PoS' ? '#3AB7A8' : '#E07A38'}
                      stroke="#0D0C0A"
                      strokeWidth="2"
                    />
                    <text
                      x={p.x}
                      y={svgH - 6}
                      textAnchor="middle"
                      fill="#9C9385"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      #{p.index}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Consensus & Wealth Distribution */}
        <div className="machined-panel p-5 sm:p-6 lg:col-span-4 space-y-5">
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ivory">
              Consensus Mix
            </h3>
            <div className="mt-2.5 flex justify-between font-mono text-xs tabular-nums">
              <span className="text-copper-bright">PoW {powPct}% ({metrics.powCount})</span>
              <span className="text-patina-bright">PoS {100 - powPct}% ({metrics.posCount})</span>
            </div>
            <div className="mt-2 flex h-3 w-full overflow-hidden border border-wire bg-obsidian">
              <div className="bg-copper transition-all duration-500" style={{ width: `${powPct}%` }} />
              <div className="bg-patina transition-all duration-500" style={{ width: `${100 - powPct}%` }} />
            </div>
          </div>

          <div className="border-t border-wire pt-4">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-ivory mb-3">
              Balance Distribution
            </h3>
            <div className="space-y-2.5">
              {wallets.map((w, i) => {
                const bal = Math.max(0, balances[w.publicKey] ?? 0);
                const pct = metrics.totalBalance > 0 ? Math.round((bal / metrics.totalBalance) * 100) : 0;
                const barClass = i % 3 === 0 ? 'bg-copper' : i % 3 === 1 ? 'bg-patina' : 'bg-brass';
                return (
                  <div key={w.id}>
                    <div className="flex justify-between font-mono text-[11px] tabular-nums">
                      <span className="truncate text-ivory pr-2">{w.name}</span>
                      <span className="shrink-0 text-stone">{pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full bg-obsidian">
                      <div className={`h-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Audit Event Stream */}
      <div className="machined-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-wire bg-carbon/90 px-5 py-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory">
            <Activity className="h-3.5 w-3.5 text-copper" />
            Live Session Activity Feed
          </div>
          <span className="font-mono text-[10px] text-stone tabular-nums">{events.length} events</span>
        </div>
        <div className="max-h-60 overflow-y-auto scrollbar-thin divide-y divide-wire/70">
          {events.map((ev) => (
            <div key={ev.id} className="flex flex-wrap items-center gap-3 px-5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-stone tabular-nums">
                <Clock className="h-3 w-3" /> {ev.time}
              </span>
              <span className={`border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${EVENT_COLORS[ev.kind]}`}>
                {ev.kind}
              </span>
              <span className="text-ivory/90">{ev.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
