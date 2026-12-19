import React from 'react';
import { X, GitFork, ShieldCheck } from 'lucide-react';
import { buildMerkleTree } from '../blockchain/engine';
import { shortHash } from '../blockchain/crypto.js';
import type { Block } from '../types/blockchain';

interface MerkleModalProps {
  block: Block | null;
  onClose: () => void;
}

export const MerkleModal: React.FC<MerkleModalProps> = ({ block, onClose }) => {
  if (!block) return null;
  const { levels, root } = buildMerkleTree(block.transactions);
  const reversed = [...levels].reverse();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="machined-panel w-full max-w-3xl max-h-[88vh] overflow-y-auto border-copper/50 p-5 sm:p-7 shadow-[0_24px_80px_-16px_rgba(224,122,56,0.3)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-wire pb-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-copper-bright">
              <GitFork className="h-3.5 w-3.5" />
              <span>Merkle Proof Structure</span>
            </div>
            <h3 className="mt-1 font-display text-2xl font-semibold text-ivory">
              Block <span className="font-mono text-xl tabular-nums text-copper-bright">#{String(block.index).padStart(2, '0')}</span> Digest Tree
            </h3>
            <p className="mt-1 text-xs text-stone">
              Each transaction leaf is pairwise hashed up to a single tamper-evident root digest.
            </p>
          </div>
          <button
            onClick={onClose}
            className="border border-wire bg-obsidian p-2 text-stone transition hover:border-copper hover:text-ivory"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center">
          {reversed.map((lvl, idx) => {
            const isRoot = idx === 0;
            const isLeaf = idx === reversed.length - 1;
            return (
              <React.Fragment key={lvl.level}>
                {idx > 0 && (
                  <div className="h-6 w-px bg-gradient-to-b from-copper/80 to-patina/50" />
                )}
                <div className="w-full border border-wire bg-obsidian/70 px-4 py-3">
                  <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-stone">
                    <span>
                      {isRoot ? 'Root Digest' : isLeaf ? 'Leaf Hashes (Transactions)' : `Internal Level ${lvl.level}`}
                    </span>
                    <span className="tabular-nums">{lvl.hashes.length} node{lvl.hashes.length === 1 ? '' : 's'}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {lvl.hashes.map((h, i) => (
                      <div
                        key={`${lvl.level}-${i}`}
                        className={`border px-3 py-1.5 font-mono text-xs tabular-nums transition ${
                          isRoot
                            ? 'border-copper bg-copper/20 text-copper-bright font-semibold shadow-[0_0_18px_rgba(224,122,56,0.28)]'
                            : 'border-wire-bright bg-surface text-ivory/90 hover:border-patina/60'
                        }`}
                      >
                        {shortHash(h, 8)}
                      </div>
                    ))}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        <div className="mt-6 flex items-start gap-2.5 border border-patina/40 bg-patina/10 px-4 py-3 text-xs text-patina-bright">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em]">Verified Root Hash</div>
            <div className="mt-0.5 break-all font-mono text-[11px] text-ivory">{root}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
