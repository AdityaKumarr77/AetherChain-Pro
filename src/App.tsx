import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Box,
  Check,
  Coins,
  Download,
  Droplets,
  FileCode2,
  GitFork,
  Layers,
  Link2,
  Network,
  Pickaxe,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wallet as WalletIcon,
  Waves,
  Zap,
} from 'lucide-react';
import {
  calculateBalances,
  createGenesisBlock,
  createInitialPeers,
  createWallet,
  mineBlock,
  signTransaction,
  validateChain,
} from './blockchain/engine';
import { shortHash } from './blockchain/crypto.js';
import { MerkleModal } from './components/MerkleModal';
import { WaveBackdrop } from './components/WaveBackdrop';
import { Tilt3DCard } from './components/Tilt3DCard';
import { Chain3DView } from './components/Chain3DView';
import { AnalyticsPanel, type ActivityEvent } from './components/AnalyticsPanel';
import type {
  Block,
  ConsensusMode,
  PeerNode,
  SmartContract,
  Transaction,
  Wallet,
} from './types/blockchain';

type Tab = 'explorer' | 'wallets' | 'mempool' | 'contracts' | 'network' | 'analytics' | 'audit';
type ExplorerView = 'both' | '3d' | 'grid';

const STORAGE_KEY = 'aetherchain_pro_aditya_v3';

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function seedInitialState() {
  const aditya = createWallet('Aditya (Founder)', 'VALIDATOR', 500);
  const isabella = createWallet('Isabella', 'USER', 120);
  const miner = createWallet('Titan-Miner', 'MINER', 300);

  const genesis = createGenesisBlock();
  const tx1 = signTransaction(
    { ...aditya, publicKey: 'SYSTEM', privateKey: 'SYS' },
    aditya.publicKey,
    400,
    0,
    'Initial Founder Grant'
  );
  const tx2 = signTransaction(aditya, isabella.publicKey, 85, 2, 'Design Sprint Bounty');
  const b1 = mineBlock(1, [tx1, tx2], genesis.hash, miner.publicKey, 2, 'PoW');
  const tx3 = signTransaction(isabella, aditya.publicKey, 25, 1.5, 'API Integration Fee');
  const b2 = mineBlock(2, [tx3], b1.hash, aditya.publicKey, 2, 'PoS');

  const chain = [genesis, b1, b2];
  const wallets = [aditya, isabella, miner];
  const peers = createInitialPeers(b2.hash, chain.length);

  const contracts: SmartContract[] = [
    {
      id: 'sc-1',
      name: 'Hackathon Prize Escrow',
      creator: aditya.publicKey,
      targetAmount: 100,
      collectedAmount: 40,
      recipient: isabella.publicKey,
      status: 'ACTIVE',
      conditions: 'Auto-releases funds once 100 AETH target is met.',
      deployedAt: Date.now() - 3600_000,
      contributors: { [aditya.publicKey]: 40 },
    },
  ];

  return { chain, wallets, pending: [] as Transaction[], peers, contracts };
}

function BrandMark() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="36" height="36" fill="#181511" stroke="#E07A38" strokeWidth="1.2" />
      <polygon points="18,6 28,12 28,24 18,30 8,24 8,12" stroke="#F5A562" strokeWidth="1.5" fill="rgba(224,122,56,0.12)" />
      <path d="M18 6V18M18 18L28 12M18 18L8 12" stroke="#3AB7A8" strokeWidth="1.4" />
      <circle cx="18" cy="18" r="2.2" fill="#F2ECE1" />
    </svg>
  );
}

export function App() {
  const initial = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.chain) && parsed.chain.length > 0) return parsed;
      }
    } catch {
      // ignore invalid storage
    }
    return seedInitialState();
  }, []);

  const [chain, setChain] = useState<Block[]>(initial.chain);
  const [wallets, setWallets] = useState<Wallet[]>(initial.wallets);
  const [pending, setPending] = useState<Transaction[]>(initial.pending || []);
  const [peers, setPeers] = useState<PeerNode[]>(initial.peers);
  const [contracts, setContracts] = useState<SmartContract[]>(initial.contracts || []);

  const [activeTab, setActiveTab] = useState<Tab>('explorer');
  const [explorerView, setExplorerView] = useState<ExplorerView>('both');
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number>(initial.chain.length - 1);
  const [searchQuery, setSearchQuery] = useState('');

  const [consensus, setConsensus] = useState<ConsensusMode>('PoW');
  const [difficulty, setDifficulty] = useState<number>(2);
  const [miningReward] = useState<number>(25);
  const [merkleBlock, setMerkleBlock] = useState<Block | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Interactive visual controls
  const [wavesEnabled, setWavesEnabled] = useState(true);
  const [tiltEnabled, setTiltEnabled] = useState(true);
  const [autoMine, setAutoMine] = useState(false);
  const [lastMineMs, setLastMineMs] = useState<number | null>(null);

  // Activity feed
  const [events, setEvents] = useState<ActivityEvent[]>([
    {
      id: 'ev-init-1',
      time: nowTime(),
      kind: 'MINE',
      message: `Genesis + ${initial.chain.length - 1} canonical blocks loaded and verified.`,
    },
    {
      id: 'ev-init-2',
      time: nowTime(),
      kind: 'NETWORK',
      message: `Connected to ${initial.peers.length} regional peer nodes.`,
    },
  ]);

  // Forms
  const [newWalletName, setNewWalletName] = useState('');
  const [txSender, setTxSender] = useState(initial.wallets[0]?.publicKey ?? '');
  const [txReceiver, setTxReceiver] = useState(initial.wallets[1]?.publicKey ?? '');
  const [txAmount, setTxAmount] = useState('15');
  const [txFee, setTxFee] = useState('2.5');
  const [txMemo, setTxMemo] = useState('');
  const [isMining, setIsMining] = useState(false);

  const [scName, setScName] = useState('');
  const [scTarget, setScTarget] = useState('60');
  const [scRecipient, setScRecipient] = useState(initial.wallets[1]?.publicKey ?? '');
  const [scFunder, setScFunder] = useState(initial.wallets[0]?.publicKey ?? '');

  const mineRef = useRef<() => void>(() => {});

  const balances = useMemo(() => calculateBalances(chain, pending), [chain, pending]);
  const validation = useMemo(() => validateChain(chain), [chain]);

  const totalTxCount = useMemo(
    () => chain.reduce((sum, b) => sum + b.transactions.length, 0),
    [chain]
  );

  const nextPosValidator = useMemo(
    () => [...wallets].sort((a, b) => b.staked - a.staked)[0] ?? wallets[0],
    [wallets]
  );

  const filteredChain = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chain;
    return chain.filter((b) => {
      if (`#${b.index}`.includes(q) || String(b.index) === q) return true;
      if (b.hash.toLowerCase().includes(q) || b.previousHash.toLowerCase().includes(q)) return true;
      if (b.consensus.toLowerCase().includes(q)) return true;
      const minerName = wallets.find((w) => w.publicKey === b.miner)?.name.toLowerCase() ?? '';
      if (minerName.includes(q)) return true;
      return b.transactions.some((tx) => {
        const sn = wallets.find((w) => w.publicKey === tx.sender)?.name.toLowerCase() ?? tx.sender.toLowerCase();
        const rn = wallets.find((w) => w.publicKey === tx.receiver)?.name.toLowerCase() ?? tx.receiver.toLowerCase();
        return (
          tx.id.toLowerCase().includes(q) ||
          (tx.memo ?? '').toLowerCase().includes(q) ||
          sn.includes(q) ||
          rn.includes(q)
        );
      });
    });
  }, [chain, searchQuery, wallets]);

  const logEvent = (kind: ActivityEvent['kind'], message: string) => {
    setEvents((prev) => [
      { id: 'ev-' + Date.now() + Math.random().toString(36).slice(2, 6), time: nowTime(), kind, message },
      ...prev.slice(0, 29),
    ]);
  };

  const notify = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    window.setTimeout(() => setToast(null), 3600);
  };

  const persist = (
    nextChain: Block[],
    nextWallets: Wallet[],
    nextPending: Transaction[],
    nextPeers: PeerNode[],
    nextContracts: SmartContract[]
  ) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          chain: nextChain,
          wallets: nextWallets,
          pending: nextPending,
          peers: nextPeers,
          contracts: nextContracts,
        })
      );
    } catch {
      // ignore quota error
    }
  };

  const nameFor = (addr: string) => {
    if (addr === 'SYSTEM') return 'SYSTEM';
    if (addr === 'NETWORK_TREASURY') return 'TREASURY';
    return wallets.find((w) => w.publicKey === addr)?.name ?? shortHash(addr, 5);
  };

  const handleCreateWallet = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newWalletName.trim() || `Node-${wallets.length + 1}`;
    const w = createWallet(label, 'USER', 0);
    const updated = [...wallets, w];
    setWallets(updated);
    setNewWalletName('');
    persist(chain, updated, pending, peers, contracts);
    logEvent('TX', `Registered wallet "${w.name}" (${shortHash(w.publicKey, 5)}).`);
    notify('ok', `Wallet "${w.name}" created with SHA-256 identity.`);
  };

  const handleAdjustStake = (walletId: string, delta: number) => {
    const nextWallets = wallets.map((w) => {
      if (w.id !== walletId) return w;
      const nextStake = Math.max(0, w.staked + delta);
      const nextRole: Wallet['role'] =
        nextStake >= 350 ? 'VALIDATOR' : w.role === 'MINER' ? 'MINER' : 'USER';
      return { ...w, staked: nextStake, role: nextRole };
    });
    const target = nextWallets.find((w) => w.id === walletId);
    setWallets(nextWallets);
    persist(chain, nextWallets, pending, peers, contracts);
    if (target) {
      logEvent('STAKE', `${target.name} stake updated to ${target.staked} STK.`);
      notify('ok', `${target.name} now has ${target.staked} STK staked.`);
    }
  };

  const handleFaucet = (wallet: Wallet) => {
    const grantTx = signTransaction(
      { ...wallet, publicKey: 'SYSTEM', privateKey: 'SYS' },
      wallet.publicKey,
      50,
      0,
      'Testnet Faucet Drip (+50 AETH)'
    );
    const nextPending = [...pending, grantTx].sort((a, b) => b.fee - a.fee);
    setPending(nextPending);
    persist(chain, wallets, nextPending, peers, contracts);
    logEvent('FAUCET', `Queued +50 AETH faucet grant for ${wallet.name}.`);
    notify('ok', `Faucet queued +50 AETH for ${wallet.name}. Mine a block to confirm.`);
  };

  const handleQueueTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    const fee = Number(txFee);
    const senderWallet = wallets.find((w) => w.publicKey === txSender);
    if (!senderWallet) return notify('err', 'Select a valid sender wallet.');
    if (!txReceiver || txReceiver === txSender) return notify('err', 'Receiver must be different from sender.');
    if (isNaN(amount) || amount <= 0 || isNaN(fee) || fee < 0) return notify('err', 'Enter valid amount and fee.');

    const available = balances[txSender] ?? 0;
    if (available < amount + fee) {
      logEvent('SECURITY', `Blocked double-spend attempt from ${senderWallet.name}.`);
      return notify('err', `Insufficient balance (${available.toFixed(2)} AETH) — double-spend prevented.`);
    }

    const tx = signTransaction(senderWallet, txReceiver, amount, fee, txMemo.trim());
    const nextPending = [...pending, tx].sort((a, b) => b.fee - a.fee);
    setPending(nextPending);
    setTxMemo('');
    persist(chain, wallets, nextPending, peers, contracts);
    logEvent('TX', `${senderWallet.name} → ${nameFor(txReceiver)} (${amount} AETH, fee ${fee}).`);
    notify('ok', `Signed TX queued in priority mempool (Fee: ${fee} AETH).`);
  };

  const handleBoostFee = (txId: string) => {
    const nextPending = pending
      .map((tx) => (tx.id === txId ? { ...tx, fee: Number((tx.fee + 1).toFixed(2)) } : tx))
      .sort((a, b) => b.fee - a.fee);
    setPending(nextPending);
    persist(chain, wallets, nextPending, peers, contracts);
    logEvent('TX', `Boosted priority fee on ${shortHash(txId, 5)} (+1 AETH).`);
    notify('ok', 'Priority fee boosted — mempool re-ordered.');
  };

  const handleDropTx = (txId: string) => {
    const nextPending = pending.filter((tx) => tx.id !== txId);
    setPending(nextPending);
    persist(chain, wallets, nextPending, peers, contracts);
    notify('ok', 'Pending transaction dropped from mempool.');
  };

  const handleMineBlock = () => {
    if (isMining) return;
    setIsMining(true);

    setTimeout(() => {
      const started = performance.now();
      const miner =
        consensus === 'PoS'
          ? [...wallets].sort((a, b) => b.staked - a.staked)[0] || wallets[0]
          : wallets.find((w) => w.role === 'MINER') || wallets[0];

      const totalFees = pending.reduce((sum, tx) => sum + tx.fee, 0);
      const rewardTx: Transaction = {
        id: 'tx_reward_' + Date.now(),
        sender: 'SYSTEM',
        receiver: miner.publicKey,
        amount: miningReward + totalFees,
        fee: 0,
        timestamp: Date.now(),
        signature: `${consensus}_REWARD_SIG`,
        memo: `${consensus} Block Reward (${miningReward} + ${totalFees.toFixed(2)} fees)`,
      };

      const txs = [...pending, rewardTx];
      const newBlock = mineBlock(chain.length, txs, chain[chain.length - 1].hash, miner.publicKey, difficulty, consensus);
      const elapsed = Math.max(1, Math.round(performance.now() - started));
      const nextChain = [...chain, newBlock];
      const nextPeers = peers.map((p) => ({
        ...p,
        chainHeight: nextChain.length,
        tipHash: newBlock.hash,
        status: 'SYNCED' as const,
      }));

      setChain(nextChain);
      setPending([]);
      setPeers(nextPeers);
      setSelectedBlockIdx(newBlock.index);
      setLastMineMs(elapsed);
      setIsMining(false);
      persist(nextChain, wallets, [], nextPeers, contracts);
      logEvent(
        'MINE',
        `Sealed Block #${newBlock.index} (${consensus}) by ${miner.name} in ${elapsed}ms · Nonce ${newBlock.nonce}.`
      );
      notify('ok', `Block #${newBlock.index} sealed via ${consensus} (${elapsed}ms, Nonce: ${newBlock.nonce}).`);
    }, 420);
  };

  mineRef.current = handleMineBlock;

  useEffect(() => {
    if (!autoMine) return;
    const id = window.setInterval(() => {
      mineRef.current();
    }, 6000);
    return () => window.clearInterval(id);
  }, [autoMine]);

  const handleTamper = (blockIndex: number) => {
    const nextChain = chain.map((b) => {
      if (b.index !== blockIndex) return b;
      const clonedTxs = b.transactions.map((t, i) => (i === 0 ? { ...t, amount: t.amount + 9999 } : t));
      return { ...b, transactions: clonedTxs };
    });
    setChain(nextChain);
    logEvent('SECURITY', `Simulated tamper attack on Block #${blockIndex} (+9999 AETH).`);
    notify('err', `Simulated tamper on Block #${blockIndex}. Review Integrity Lab.`);
  };

  const handlePingPeers = () => {
    const tip = chain[chain.length - 1];
    const nextPeers = peers.map((p) => ({
      ...p,
      status: 'SYNCED' as const,
      chainHeight: chain.length,
      tipHash: tip.hash,
      latencyMs: Math.max(12, Math.min(175, p.latencyMs + Math.round((Math.random() - 0.5) * 32))),
    }));
    setPeers(nextPeers);
    persist(chain, wallets, pending, nextPeers, contracts);
    logEvent('NETWORK', `Propagated Block #${tip.index} tip across all ${nextPeers.length} peer nodes.`);
    notify('ok', `All ${nextPeers.length} peers synced to tip ${shortHash(tip.hash, 5)}.`);
  };

  const handleSimulateFork = () => {
    const tip = chain[chain.length - 1];
    const idx = Math.floor(Math.random() * peers.length);
    const nextPeers = peers.map((p, i) =>
      i === idx
        ? { ...p, status: 'FORKED' as const, chainHeight: Math.max(1, chain.length - 1), latencyMs: p.latencyMs + 68 }
        : p
    );
    setPeers(nextPeers);
    logEvent('SECURITY', `Peer ${nextPeers[idx].name} drifted to a competing fork tip.`);
    notify('err', `Simulated fork on ${nextPeers[idx].name}. Click "Sync All Peers" to reconcile.`);
    void tip;
  };

  const handleExportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ developer: 'Aditya Kumar Jha', project: 'AetherChain Pro', chain, wallets }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aetherchain-ledger.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('ok', 'Ledger exported as aetherchain-ledger.json');
  };

  const handleReset = () => {
    const fresh = seedInitialState();
    setChain(fresh.chain);
    setWallets(fresh.wallets);
    setPending([]);
    setPeers(fresh.peers);
    setContracts(fresh.contracts);
    setSelectedBlockIdx(fresh.chain.length - 1);
    setTxSender(fresh.wallets[0]?.publicKey ?? '');
    setTxReceiver(fresh.wallets[1]?.publicKey ?? '');
    setScRecipient(fresh.wallets[1]?.publicKey ?? '');
    setScFunder(fresh.wallets[0]?.publicKey ?? '');
    setAutoMine(false);
    localStorage.removeItem(STORAGE_KEY);
    logEvent('SECURITY', 'Network restored to clean canonical genesis state.');
    notify('ok', 'Network reset to clean genesis state.');
  };

  const handleDeployContract = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(scTarget);
    if (!scName.trim() || isNaN(target) || target <= 0) return notify('err', 'Provide contract name and positive target.');
    const sc: SmartContract = {
      id: 'sc-' + Date.now(),
      name: scName.trim(),
      creator: scFunder || wallets[0].publicKey,
      targetAmount: target,
      collectedAmount: 0,
      recipient: scRecipient,
      status: 'ACTIVE',
      conditions: `Auto-releases ${target} AETH to recipient when escrow threshold is reached.`,
      deployedAt: Date.now(),
      contributors: {},
    };
    const nextContracts = [sc, ...contracts];
    setContracts(nextContracts);
    setScName('');
    persist(chain, wallets, pending, peers, nextContracts);
    logEvent('CONTRACT', `Deployed escrow "${sc.name}" (Target: ${target} AETH).`);
    notify('ok', `Smart contract "${sc.name}" deployed.`);
  };

  const handleFundContract = (contractId: string, amount: number) => {
    const sender = wallets.find((w) => w.publicKey === scFunder) ?? wallets[0];
    if ((balances[sender.publicKey] ?? 0) < amount) {
      return notify('err', `${sender.name} has insufficient balance to fund ${amount} AETH.`);
    }
    const nextContracts = contracts.map((c) => {
      if (c.id !== contractId || c.status === 'RELEASED') return c;
      const collected = c.collectedAmount + amount;
      const released = collected >= c.targetAmount;
      return {
        ...c,
        collectedAmount: collected,
        status: released ? ('RELEASED' as const) : ('ACTIVE' as const),
        contributors: { ...c.contributors, [sender.publicKey]: (c.contributors[sender.publicKey] ?? 0) + amount },
      };
    });
    setContracts(nextContracts);
    persist(chain, wallets, pending, peers, nextContracts);
    const updated = nextContracts.find((c) => c.id === contractId);
    logEvent(
      'CONTRACT',
      `${sender.name} funded "${updated?.name}" with +${amount} AETH (${updated?.status}).`
    );
    notify('ok', `${sender.name} funded escrow with ${amount} AETH.`);
  };

  const tabs: { id: Tab; label: string; count?: number; icon: React.ReactNode }[] = [
    { id: 'explorer', label: 'Explorer', count: chain.length, icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'wallets', label: 'Wallets & Stake', count: wallets.length, icon: <WalletIcon className="h-3.5 w-3.5" /> },
    { id: 'mempool', label: 'Mempool', count: pending.length, icon: <Pickaxe className="h-3.5 w-3.5" /> },
    { id: 'contracts', label: 'Escrow', count: contracts.length, icon: <FileCode2 className="h-3.5 w-3.5" /> },
    { id: 'network', label: 'P2P Nodes', count: peers.length, icon: <Network className="h-3.5 w-3.5" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'audit', label: 'Tamper Lab', icon: <ShieldAlert className="h-3.5 w-3.5" /> },
  ];

  const roleBadgeClass = (role: Wallet['role']) => {
    if (role === 'VALIDATOR') return 'border-patina/50 bg-patina/15 text-patina-bright';
    if (role === 'MINER') return 'border-brass/50 bg-brass/15 text-brass';
    return 'border-wire-bright bg-obsidian text-stone';
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-obsidian text-ivory">
      {/* Interactive 3D Harmonic Wave Backdrop */}
      <WaveBackdrop
        tampered={!validation.valid}
        mining={isMining}
        enabled={wavesEnabled}
      />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-wire bg-obsidian/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div className="leading-tight">
              <div className="flex items-baseline gap-2">
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ivory">
                  AetherChain <span className="text-copper-bright">Pro</span>
                </h1>
                <span className="hidden sm:inline-block border border-copper/40 bg-copper/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-copper-bright">
                  3D Edition
                </span>
              </div>
              <p className="text-[11px] font-mono text-stone">
                By <span className="text-ivory font-medium">Aditya Kumar Jha</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Integrity Badge */}
            <div
              className={`relative inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                validation.valid
                  ? 'border-patina/50 bg-patina/10 text-patina-bright'
                  : 'border-rust bg-rust/15 text-rust'
              }`}
            >
              {validation.valid ? <Check className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
              <span>{validation.valid ? 'Chain Verified' : 'Breach Alert'}</span>
            </div>

            {/* Motion & 3D Toggles */}
            <button
              onClick={() => setWavesEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                wavesEnabled
                  ? 'border-copper/60 bg-copper/15 text-copper-bright'
                  : 'border-wire bg-carbon text-stone hover:text-ivory'
              }`}
              title="Toggle Wave Animation"
            >
              <Waves className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Waves</span>
            </button>

            <button
              onClick={() => setTiltEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                tiltEnabled
                  ? 'border-patina/60 bg-patina/15 text-patina-bright'
                  : 'border-wire bg-carbon text-stone hover:text-ivory'
              }`}
              title="Toggle 3D Card Tilt"
            >
              <Box className="h-3.5 w-3.5" />
              <span className="hidden md:inline">3D Tilt</span>
            </button>

            <button
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 border border-wire bg-carbon px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-ivory transition hover:border-copper"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 border border-wire bg-carbon px-2.5 py-1.5 font-mono text-[10px] text-stone transition hover:border-rust hover:text-rust"
              title="Reset Network"
              aria-label="Reset Network"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Navigation Strip */}
        <div className="border-t border-wire/80 bg-carbon/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 overflow-x-auto scrollbar-thin">
            <nav className="flex items-stretch gap-0.5">
              {tabs.map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`relative inline-flex shrink-0 items-center gap-2 px-3.5 py-2.5 text-xs font-medium transition ${
                      active
                        ? 'text-ivory bg-surface/80'
                        : 'text-stone hover:text-ivory hover:bg-surface/40'
                    }`}
                  >
                    <span className={active ? 'text-copper-bright' : 'text-stone'}>{t.icon}</span>
                    <span>{t.label}</span>
                    {typeof t.count === 'number' && (
                      <span
                        className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 ${
                          active ? 'bg-copper text-obsidian font-semibold' : 'bg-obsidian text-stone'
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                    {active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-copper to-copper-bright" />}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Subtle Auto-Mine Activity Wave Bar */}
        {autoMine && (
          <div className="h-[3px] w-full copper-sheen animate-shimmer-bar" />
        )}
      </header>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm border px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-md ${
            toast.type === 'ok'
              ? 'border-patina/70 bg-carbon/95 text-patina-bright'
              : 'border-rust bg-carbon/95 text-rust'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'ok' ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* 3D Tilt KPI Strip */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4 perspective-stage">
          <Tilt3DCard enabled={tiltEnabled} accent="copper" className="machined-panel p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              <span>Block Height</span>
              <Layers className="h-3.5 w-3.5 text-copper" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-display text-3xl font-bold tabular-nums text-ivory">
                {String(chain.length).padStart(2, '0')}
              </span>
              <span className="font-mono text-[11px] text-copper-bright tabular-nums">{totalTxCount} TXs</span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard enabled={tiltEnabled} accent="patina" className="machined-panel p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              <span>Consensus</span>
              <Activity className="h-3.5 w-3.5 text-patina" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-display text-3xl font-bold text-ivory">{consensus}</span>
              <div className="inline-flex border border-wire bg-obsidian p-0.5 font-mono text-[10px]">
                {(['PoW', 'PoS'] as ConsensusMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setConsensus(mode)}
                    className={`px-2 py-0.5 font-semibold transition ${
                      consensus === mode ? 'bg-copper text-obsidian' : 'text-stone hover:text-ivory'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </Tilt3DCard>

          <Tilt3DCard enabled={tiltEnabled} accent="brass" className="machined-panel p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              <span>Mempool Queue</span>
              <Coins className="h-3.5 w-3.5 text-brass" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-display text-3xl font-bold tabular-nums text-ivory">
                {pending.length}
              </span>
              <span className="font-mono text-[11px] text-brass">
                {lastMineMs !== null ? `${lastMineMs}ms last` : 'fee-sorted'}
              </span>
            </div>
          </Tilt3DCard>

          <Tilt3DCard enabled={tiltEnabled} accent="patina" className="machined-panel p-4">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
              <span>Peer Mesh</span>
              <Radio className="h-3.5 w-3.5 text-patina" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-display text-3xl font-bold tabular-nums text-ivory">
                {peers.filter((p) => p.status === 'SYNCED').length}/{peers.length}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-patina-bright">
                <span className="relative flex h-2 w-2">
                  <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-patina opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-patina" />
                </span>
                live
              </span>
            </div>
          </Tilt3DCard>
        </section>

        {/* EXPLORER TAB */}
        {activeTab === 'explorer' && (
          <section className="space-y-5">
            {/* Explorer Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search hash, block #, memo, wallet..."
                    className="machined-input w-64 sm:w-72 pl-8 pr-3 py-2 font-mono text-xs"
                  />
                </div>

                <div className="inline-flex border border-wire bg-carbon p-0.5 font-mono text-[10px]">
                  {([
                    { id: 'both', label: '3D + Grid' },
                    { id: '3d', label: '3D Stage' },
                    { id: 'grid', label: 'Grid' },
                  ] as { id: ExplorerView; label: string }[]).map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setExplorerView(v.id)}
                      className={`px-2.5 py-1 uppercase tracking-wider transition ${
                        explorerView === v.id ? 'bg-surface-2 text-copper-bright font-semibold' : 'text-stone hover:text-ivory'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setAutoMine((v) => !v)}
                  className={`inline-flex items-center gap-1.5 border px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition ${
                    autoMine
                      ? 'border-patina bg-patina/20 text-patina-bright'
                      : 'border-wire bg-carbon text-stone hover:border-copper hover:text-ivory'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {autoMine ? 'Auto-Mine ON' : 'Auto-Mine'}
                </button>
                <button
                  onClick={handleMineBlock}
                  disabled={isMining}
                  className="inline-flex items-center gap-2 border border-copper-bright bg-copper px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-obsidian shadow-[0_0_24px_rgba(224,122,56,0.3)] transition hover:bg-copper-bright disabled:opacity-60"
                >
                  <Pickaxe className={`h-3.5 w-3.5 ${isMining ? 'animate-spin' : ''}`} />
                  {isMining ? 'Sealing...' : `Mine Block (${consensus})`}
                </button>
              </div>
            </div>

            {/* Interactive 3D Chain Stage */}
            {(explorerView === 'both' || explorerView === '3d') && (
              <Chain3DView
                chain={chain}
                brokenBlockIndex={validation.brokenBlockIndex}
                selectedIndex={selectedBlockIdx}
                nameFor={nameFor}
                onSelect={setSelectedBlockIdx}
                onOpenMerkle={setMerkleBlock}
                onTamper={handleTamper}
              />
            )}

            {/* 3D Tilt Block Grid */}
            {(explorerView === 'both' || explorerView === 'grid') && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 perspective-stage">
                {filteredChain.map((block) => {
                  const isBroken = validation.brokenBlockIndex !== null && block.index >= validation.brokenBlockIndex;
                  const isSelected = block.index === selectedBlockIdx;
                  return (
                    <Tilt3DCard
                      key={block.index}
                      enabled={tiltEnabled}
                      accent={isBroken ? 'rust' : block.consensus === 'PoS' ? 'patina' : 'copper'}
                      onClick={() => setSelectedBlockIdx(block.index)}
                      className={`machined-panel flex flex-col cursor-pointer transition ${
                        isBroken
                          ? 'border-rust/80'
                          : isSelected
                          ? 'border-copper'
                          : 'hover:border-wire-bright'
                      }`}
                    >
                      <div
                        className={`flex items-center justify-between border-b px-4 py-3 ${
                          isBroken
                            ? 'border-rust/50 bg-rust/15'
                            : 'border-wire bg-carbon/70'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-ivory tabular-nums">
                            #{String(block.index).padStart(2, '0')}
                          </span>
                          <span
                            className={`border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                              isBroken
                                ? 'border-rust/50 bg-rust/20 text-rust'
                                : block.consensus === 'PoS'
                                ? 'border-patina/50 bg-patina/15 text-patina-bright'
                                : 'border-copper/50 bg-copper/15 text-copper-bright'
                            }`}
                          >
                            {block.index === 0 ? 'GENESIS' : block.consensus}
                          </span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setMerkleBlock(block);
                          }}
                          className="inline-flex items-center gap-1 border border-wire-bright bg-obsidian px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-patina-bright transition hover:border-patina hover:bg-patina/15"
                        >
                          <GitFork className="h-3 w-3" />
                          Merkle
                        </button>
                      </div>

                      <div className="px-4 py-3 text-xs divide-y divide-wire/60">
                        <div className="flex items-center justify-between py-1.5 gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-stone">Hash</span>
                          <span className={`font-mono font-medium tabular-nums ${isBroken ? 'text-rust' : 'text-patina-bright'}`}>
                            {shortHash(block.hash, 7)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-1.5 gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-stone">
                            <Link2 className="h-3 w-3" /> Prev
                          </span>
                          <span className="font-mono text-ivory/80 tabular-nums">{shortHash(block.previousHash, 7)}</span>
                        </div>
                        <div className="flex items-center justify-between py-1.5 gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-stone">Merkle</span>
                          <span className="font-mono text-copper-bright tabular-nums">{shortHash(block.merkleRoot, 6)}</span>
                        </div>
                        <div className="flex items-center justify-between py-1.5 gap-2">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-stone">Nonce / By</span>
                          <span className="font-mono text-ivory truncate tabular-nums">
                            {block.nonce} · {nameFor(block.miner)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-auto border-t border-wire bg-obsidian/60 px-4 py-3">
                        <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-stone">
                          <span>Transactions</span>
                          <span className="tabular-nums">{block.transactions.length}</span>
                        </div>
                        <div className="space-y-1.5 max-h-28 overflow-y-auto scrollbar-thin pr-1">
                          {block.transactions.map((tx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-2 border border-wire/80 bg-surface px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="flex items-center gap-1 truncate text-ivory/90">
                                <span className="truncate font-medium">{nameFor(tx.sender)}</span>
                                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-stone" />
                                <span className="truncate">{nameFor(tx.receiver)}</span>
                              </span>
                              <span className="shrink-0 font-mono font-semibold tabular-nums text-copper-bright">
                                {tx.amount} AETH
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </Tilt3DCard>
                  );
                })}
                {filteredChain.length === 0 && (
                  <div className="machined-panel col-span-full p-10 text-center text-sm text-stone">
                    No blocks matched "{searchQuery}".
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* WALLETS & STAKING TAB */}
        {activeTab === 'wallets' && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="machined-panel p-5 sm:p-6 lg:col-span-5 h-fit">
              <div className="border-b border-wire pb-3">
                <h2 className="font-display text-xl font-bold text-ivory">Sign & Send Transaction</h2>
                <p className="mt-0.5 text-xs text-stone">
                  Double-spend guarded with deterministic SHA-256 signatures and priority fees.
                </p>
              </div>

              <form onSubmit={handleQueueTx} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Sender Wallet
                  </label>
                  <select
                    value={txSender}
                    onChange={(e) => setTxSender(e.target.value)}
                    className="machined-input w-full px-3 py-2.5 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.publicKey}>
                        {w.name} ({(balances[w.publicKey] ?? 0).toFixed(2)} AETH)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Recipient Wallet
                  </label>
                  <select
                    value={txReceiver}
                    onChange={(e) => setTxReceiver(e.target.value)}
                    className="machined-input w-full px-3 py-2.5 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.publicKey}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                      Amount (AETH)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      className="machined-input w-full px-3 py-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                      Priority Fee (AETH)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={txFee}
                      onChange={(e) => setTxFee(e.target.value)}
                      className="machined-input w-full px-3 py-2.5 font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Memo (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Milestone settlement"
                    value={txMemo}
                    onChange={(e) => setTxMemo(e.target.value)}
                    className="machined-input w-full px-3 py-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 border border-copper-bright bg-copper px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider text-obsidian shadow-[0_0_24px_rgba(224,122,56,0.28)] transition hover:bg-copper-bright"
                >
                  <Send className="h-3.5 w-3.5" />
                  Sign & Queue in Mempool
                </button>
              </form>
            </div>

            <div className="space-y-5 lg:col-span-7">
              <div className="machined-panel p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-ivory">Create Identity Wallet</h2>
                    <p className="text-xs text-stone">Next PoS Proposer: <span className="font-mono text-patina-bright font-semibold">{nextPosValidator?.name}</span> ({nextPosValidator?.staked} STK)</p>
                  </div>
                </div>
                <form onSubmit={handleCreateWallet} className="mt-4 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Participant label (e.g., Maya)"
                    value={newWalletName}
                    onChange={(e) => setNewWalletName(e.target.value)}
                    className="machined-input flex-1 px-3 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 border border-patina/60 bg-patina/15 px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-patina-bright transition hover:bg-patina hover:text-obsidian"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create
                  </button>
                </form>
              </div>

              <div className="machined-panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-wire bg-carbon/80 px-5 py-3">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ivory">
                    Identities, Staking & Faucet
                  </h3>
                  <span className="font-mono text-[10px] text-stone tabular-nums">{wallets.length} accounts</span>
                </div>
                <div className="divide-y divide-wire/70">
                  {wallets.map((w) => {
                    const isLead = w.id === nextPosValidator?.id;
                    return (
                      <div key={w.id} className="p-4 sm:px-5 transition hover:bg-surface/60">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-ivory">{w.name}</span>
                              <span className={`border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${roleBadgeClass(w.role)}`}>
                                {w.role}
                              </span>
                              {isLead && (
                                <span className="border border-copper/50 bg-copper/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-copper-bright">
                                  PoS Lead
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-stone truncate tabular-nums">
                              {shortHash(w.publicKey, 10)}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="font-mono text-sm font-bold tabular-nums text-patina-bright">
                              {(balances[w.publicKey] ?? 0).toFixed(2)} AETH
                            </div>
                            <div className="font-mono text-[10px] text-brass tabular-nums">
                              Staked: {w.staked} STK
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleAdjustStake(w.id, 50)}
                            className="border border-brass/40 bg-brass/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-brass transition hover:bg-brass hover:text-obsidian"
                          >
                            +50 Stake
                          </button>
                          <button
                            onClick={() => handleAdjustStake(w.id, -50)}
                            disabled={w.staked === 0}
                            className="border border-wire bg-obsidian px-2.5 py-1 font-mono text-[10px] uppercase text-stone transition hover:border-wire-bright hover:text-ivory disabled:opacity-40"
                          >
                            -50 Stake
                          </button>
                          <button
                            onClick={() => handleFaucet(w)}
                            className="ml-auto inline-flex items-center gap-1 border border-patina/40 bg-patina/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-patina-bright transition hover:bg-patina hover:text-obsidian"
                          >
                            <Droplets className="h-3 w-3" /> Faucet +50
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* MEMPOOL TAB */}
        {activeTab === 'mempool' && (
          <section className="machined-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-wire bg-carbon/80 px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-display text-xl font-bold text-ivory">Fee-Priority Mempool & Mining Console</h2>
                <p className="mt-0.5 text-xs text-stone">
                  Boost priority fees to reorder queued transactions before sealing the next block.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 font-mono text-[11px] text-stone">
                  <span className="uppercase tracking-wider">Difficulty</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(Number(e.target.value))}
                    className="machined-input px-2.5 py-1.5 font-mono text-xs"
                  >
                    <option value={1}>1 — Fast</option>
                    <option value={2}>2 — Balanced</option>
                    <option value={3}>3 — Strict</option>
                  </select>
                </label>
                <button
                  onClick={handleMineBlock}
                  disabled={isMining}
                  className="inline-flex items-center gap-2 border border-copper-bright bg-copper px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-obsidian transition hover:bg-copper-bright disabled:opacity-60"
                >
                  <Pickaxe className={`h-3.5 w-3.5 ${isMining ? 'animate-spin' : ''}`} />
                  {isMining ? 'Mining...' : 'Mine Block'}
                </button>
              </div>
            </div>

            {pending.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-stone">
                No pending transactions in the mempool. Queue one from{' '}
                <button
                  onClick={() => setActiveTab('wallets')}
                  className="font-semibold text-copper-bright underline underline-offset-4 hover:text-ivory"
                >
                  Wallets & Stake
                </button>
                , or mine an empty coinbase block now.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-wire bg-obsidian/70 font-mono text-[10px] uppercase tracking-[0.12em] text-stone">
                    <tr>
                      <th className="px-5 py-3">Rank</th>
                      <th className="px-5 py-3">Route</th>
                      <th className="px-5 py-3">Memo</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                      <th className="px-5 py-3 text-right">Fee</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-wire/70">
                    {pending.map((tx, idx) => (
                      <tr key={tx.id} className="hover:bg-surface/60">
                        <td className="px-5 py-3 font-mono font-bold tabular-nums text-copper-bright">#{idx + 1}</td>
                        <td className="px-5 py-3 font-medium text-ivory">
                          {nameFor(tx.sender)} <ArrowRight className="mx-1 inline h-3 w-3 text-stone" /> {nameFor(tx.receiver)}
                        </td>
                        <td className="px-5 py-3 text-stone">{tx.memo || 'Standard transfer'}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-patina-bright">
                          {tx.amount} AETH
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="border border-brass/40 bg-brass/15 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-brass">
                            {tx.fee} AETH
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleBoostFee(tx.id)}
                              className="inline-flex items-center gap-1 border border-brass/40 bg-obsidian px-2 py-1 font-mono text-[10px] text-brass transition hover:bg-brass hover:text-obsidian"
                              title="Boost Fee +1 AETH"
                            >
                              <ArrowUp className="h-3 w-3" /> +1
                            </button>
                            <button
                              onClick={() => handleDropTx(tx.id)}
                              className="border border-wire bg-obsidian p-1 text-stone transition hover:border-rust hover:text-rust"
                              title="Drop TX"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* SMART CONTRACTS TAB */}
        {activeTab === 'contracts' && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="machined-panel p-5 sm:p-6 lg:col-span-4 h-fit">
              <div className="border-b border-wire pb-3">
                <h2 className="font-display text-xl font-bold text-ivory">Deploy Escrow Contract</h2>
                <p className="mt-0.5 text-xs text-stone">Auto-releases funds once target threshold is satisfied.</p>
              </div>
              <form onSubmit={handleDeployContract} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Contract Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Security Audit Escrow"
                    value={scName}
                    onChange={(e) => setScName(e.target.value)}
                    className="machined-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Target Amount (AETH)
                  </label>
                  <input
                    type="number"
                    placeholder="60"
                    value={scTarget}
                    onChange={(e) => setScTarget(e.target.value)}
                    className="machined-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-stone">
                    Beneficiary
                  </label>
                  <select
                    value={scRecipient}
                    onChange={(e) => setScRecipient(e.target.value)}
                    className="machined-input w-full px-3 py-2 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.publicKey}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full border border-copper-bright bg-copper px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-obsidian transition hover:bg-copper-bright"
                >
                  Deploy Smart Contract
                </button>
              </form>
            </div>

            <div className="space-y-4 lg:col-span-8">
              <div className="machined-panel flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-stone">Active Funding Wallet</span>
                <select
                  value={scFunder}
                  onChange={(e) => setScFunder(e.target.value)}
                  className="machined-input px-3 py-1.5 font-mono text-xs"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.publicKey}>
                      {w.name} ({(balances[w.publicKey] ?? 0).toFixed(2)} AETH)
                    </option>
                  ))}
                </select>
              </div>

              {contracts.map((c) => {
                const pct = Math.min(100, Math.round((c.collectedAmount / c.targetAmount) * 100));
                const released = c.status === 'RELEASED';
                const contribEntries = Object.entries(c.contributors || {});
                return (
                  <Tilt3DCard key={c.id} enabled={tiltEnabled} accent={released ? 'patina' : 'copper'} className="machined-panel p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-stone">
                          Beneficiary: <span className="text-ivory font-semibold">{nameFor(c.recipient)}</span>
                        </div>
                        <h3 className="mt-1 font-display text-xl font-semibold text-ivory">{c.name}</h3>
                        <p className="mt-0.5 text-xs text-stone">{c.conditions}</p>
                      </div>
                      <span
                        className={`border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                          released
                            ? 'border-patina/50 bg-patina/15 text-patina-bright'
                            : 'border-copper/50 bg-copper/15 text-copper-bright'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <div className="mt-5">
                      <div className="mb-1.5 flex items-baseline justify-between font-mono text-xs tabular-nums">
                        <span className="text-stone">
                          Escrowed: <span className="text-ivory font-semibold">{c.collectedAmount}</span> / {c.targetAmount} AETH
                        </span>
                        <span className={`font-bold ${released ? 'text-patina-bright' : 'text-copper-bright'}`}>{pct}%</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden border border-wire bg-obsidian p-[2px]">
                        <div
                          className={`h-full transition-all duration-500 ${
                            released ? 'bg-patina' : 'copper-sheen animate-shimmer-bar'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {contribEntries.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {contribEntries.map(([addr, amt]) => (
                          <span
                            key={addr}
                            className="border border-wire bg-obsidian px-2.5 py-1 font-mono text-[10px] text-stone tabular-nums"
                          >
                            {nameFor(addr)}: <span className="text-ivory">{amt} AETH</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {!released && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {[10, 25, 50].map((amt) => (
                          <button
                            key={amt}
                            onClick={() => handleFundContract(c.id, amt)}
                            className="border border-copper/50 bg-copper/10 px-3 py-1.5 font-mono text-xs font-semibold text-copper-bright transition hover:bg-copper hover:text-obsidian"
                          >
                            Fund +{amt} AETH
                          </button>
                        ))}
                      </div>
                    )}
                  </Tilt3DCard>
                );
              })}
            </div>
          </section>
        )}

        {/* P2P NETWORK TAB */}
        {activeTab === 'network' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-ivory">P2P Mesh Topology</h2>
                <p className="text-xs text-stone">Simulate block propagation waves and fork reconciliation across nodes.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleSimulateFork}
                  className="border border-rust/50 bg-rust/10 px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-rust transition hover:bg-rust hover:text-ivory"
                >
                  Simulate Fork
                </button>
                <button
                  onClick={handlePingPeers}
                  className="inline-flex items-center gap-1.5 border border-patina/60 bg-patina/15 px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-patina-bright transition hover:bg-patina hover:text-obsidian"
                >
                  <Radio className="h-3.5 w-3.5" /> Sync All Peers
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 perspective-stage">
              {peers.map((p) => {
                const forked = p.status === 'FORKED';
                const latencyPct = Math.min(100, Math.round((p.latencyMs / 200) * 100));
                return (
                  <Tilt3DCard
                    key={p.id}
                    enabled={tiltEnabled}
                    accent={forked ? 'rust' : 'patina'}
                    className={`machined-panel p-5 ${forked ? 'border-rust/70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-stone">{p.region}</div>
                        <h3 className="mt-0.5 font-display text-base font-semibold text-ivory">{p.name}</h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                          forked
                            ? 'border-rust/60 bg-rust/20 text-rust'
                            : 'border-patina/50 bg-patina/15 text-patina-bright'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${forked ? 'bg-rust' : 'bg-patina'}`} />
                        {p.status}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-wire pt-3 font-mono text-xs tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-stone">Height</span>
                        <span className="font-semibold text-ivory">{p.chainHeight}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone">Tip</span>
                        <span className={forked ? 'text-rust' : 'text-copper-bright'}>{shortHash(p.tipHash, 5)}</span>
                      </div>
                      <div className="pt-1">
                        <div className="mb-1 flex justify-between text-[10px]">
                          <span className="text-stone uppercase">Latency</span>
                          <span className="text-ivory font-semibold">{p.latencyMs} ms</span>
                        </div>
                        <div className="h-1.5 w-full bg-obsidian">
                          <div
                            className={`h-full transition-all duration-500 ${forked ? 'bg-rust' : 'bg-patina'}`}
                            style={{ width: `${latencyPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </Tilt3DCard>
                );
              })}
            </div>
          </section>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === 'analytics' && (
          <AnalyticsPanel
            chain={chain}
            wallets={wallets}
            balances={balances}
            events={events}
            tiltEnabled={tiltEnabled}
          />
        )}

        {/* TAMPER AUDIT TAB */}
        {activeTab === 'audit' && (
          <section className="machined-panel p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-wire pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-ivory">Cryptographic Tamper & Integrity Lab</h2>
                <p className="mt-0.5 text-xs text-stone">
                  Mutate historical payloads to see Merkle root & previous-hash validation catch breaches live.
                </p>
              </div>
              <button
                onClick={handleReset}
                className="border border-patina/60 bg-patina/15 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-patina-bright transition hover:bg-patina hover:text-obsidian"
              >
                Restore Valid Chain
              </button>
            </div>

            {validation.valid ? (
              <div className="flex items-center gap-3 border border-patina/50 bg-patina/10 p-4 text-sm text-patina-bright">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                All <strong className="font-mono">{chain.length}</strong> blocks verified. Merkle roots, hashes, and previous-hash links are intact.
              </div>
            ) : (
              <div className="space-y-2 border border-rust bg-rust/15 p-4 text-xs text-rust">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> Integrity Breach Detected
                </div>
                <ul className="space-y-1 pl-6 list-disc font-mono">
                  {validation.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 perspective-stage">
              {chain.slice(1).map((b) => {
                const broken = validation.brokenBlockIndex !== null && b.index >= validation.brokenBlockIndex;
                return (
                  <Tilt3DCard
                    key={b.index}
                    enabled={tiltEnabled}
                    accent={broken ? 'rust' : 'copper'}
                    className={`border p-4 ${
                      broken ? 'border-rust bg-rust/10' : 'border-wire bg-obsidian/70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-semibold text-ivory tabular-nums">
                        Block #{String(b.index).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-stone">{b.consensus}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-stone tabular-nums">{shortHash(b.hash, 8)}</div>
                    <button
                      onClick={() => handleTamper(b.index)}
                      className="mt-3 w-full border border-rust/60 bg-rust/10 px-3 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-rust transition hover:bg-rust hover:text-ivory"
                    >
                      Simulate Tamper (+9999 AETH)
                    </button>
                  </Tilt3DCard>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-wire bg-obsidian/85 backdrop-blur-md px-4 py-4 text-center text-xs text-stone">
        <p>
          <span className="font-display font-semibold text-ivory">AetherChain Pro</span> — Developed by{' '}
          <span className="font-semibold text-copper-bright">Aditya Kumar Jha</span>
        </p>
      </footer>

      <MerkleModal block={merkleBlock} onClose={() => setMerkleBlock(null)} />
    </div>
  );
}

export default App;
