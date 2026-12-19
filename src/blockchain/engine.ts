import { sha256Sync, generateHexKey } from './crypto.js';
import type {
  Block,
  ConsensusMode,
  MerkleLevel,
  PeerNode,
  Transaction,
  ValidationReport,
  Wallet,
} from '../types/blockchain';

export function buildMerkleTree(transactions: Transaction[]): { root: string; levels: MerkleLevel[] } {
  if (transactions.length === 0) {
    const empty = sha256Sync('EMPTY_BLOCK');
    return { root: empty, levels: [{ level: 0, hashes: [empty] }] };
  }

  let current = transactions.map((tx) =>
    sha256Sync(`${tx.id}|${tx.sender}|${tx.receiver}|${tx.amount}|${tx.fee}|${tx.signature}`)
  );
  const levels: MerkleLevel[] = [{ level: 0, hashes: [...current] }];
  let lvl = 1;

  while (current.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = i + 1 < current.length ? current[i + 1] : left;
      next.push(sha256Sync(left + right));
    }
    levels.push({ level: lvl++, hashes: [...next] });
    current = next;
  }

  return { root: current[0], levels };
}

export function calculateBlockHash(block: Omit<Block, 'hash'>): string {
  const txSummary = block.transactions
    .map((tx) => `${tx.id}:${tx.sender}:${tx.receiver}:${tx.amount}:${tx.fee}:${tx.signature}`)
    .join(';');
  return sha256Sync(
    `${block.index}|${block.timestamp}|${block.previousHash}|${block.merkleRoot}|${block.nonce}|${block.miner}|${block.consensus}|${txSummary}`
  );
}

export function createWallet(name: string, role: Wallet['role'] = 'USER', staked = 0): Wallet {
  const privateKey = generateHexKey(16);
  const publicKey = '0x' + sha256Sync(`PUB:${name}:${privateKey}`).slice(0, 40);
  return {
    id: generateHexKey(6),
    name,
    publicKey,
    privateKey,
    role,
    staked,
  };
}

export function signTransaction(
  senderWallet: Wallet,
  receiver: string,
  amount: number,
  fee: number,
  memo = ''
): Transaction {
  const id = 'tx_' + generateHexKey(6);
  const timestamp = Date.now();
  const payload = `${id}|${senderWallet.publicKey}|${receiver}|${amount}|${fee}|${timestamp}|${memo}`;
  const signature = sha256Sync(`${payload}|${senderWallet.privateKey}`);
  return {
    id,
    sender: senderWallet.publicKey,
    receiver,
    amount,
    fee,
    timestamp,
    signature,
    memo,
  };
}

export function createGenesisBlock(): Block {
  const genesisTx: Transaction = {
    id: 'tx_genesis_000',
    sender: 'SYSTEM',
    receiver: 'NETWORK_TREASURY',
    amount: 1000,
    fee: 0,
    timestamp: 1735689600000,
    signature: 'GENESIS_SIG_AETHERCHAIN_PRO',
    memo: 'Genesis allocation — AetherChain Pro by Aditya Kumar Jha',
  };
  const { root } = buildMerkleTree([genesisTx]);
  const base: Omit<Block, 'hash'> = {
    index: 0,
    timestamp: 1735689600000,
    transactions: [genesisTx],
    previousHash: '0'.repeat(64),
    merkleRoot: root,
    nonce: 0,
    miner: 'SYSTEM',
    difficulty: 2,
    consensus: 'PoW',
    gasUsed: 21000,
  };
  return { ...base, hash: calculateBlockHash(base) };
}

export function mineBlock(
  index: number,
  transactions: Transaction[],
  previousHash: string,
  minerAddress: string,
  difficulty: number,
  consensus: ConsensusMode
): Block {
  const { root } = buildMerkleTree(transactions);
  const timestamp = Date.now();
  const gasUsed = transactions.length * 21000;

  let nonce = 0;
  const target = '0'.repeat(Math.max(1, Math.min(4, difficulty)));
  let hash = '';

  const base: Omit<Block, 'hash'> = {
    index,
    timestamp,
    transactions,
    previousHash,
    merkleRoot: root,
    nonce: 0,
    miner: minerAddress,
    difficulty,
    consensus,
    gasUsed,
  };

  if (consensus === 'PoW') {
    const maxAttempts = 250000;
    while (nonce < maxAttempts) {
      base.nonce = nonce;
      hash = calculateBlockHash(base);
      if (hash.startsWith(target)) break;
      nonce++;
    }
  } else {
    // Proof of Stake: deterministic validator slot
    base.nonce = 0;
    hash = calculateBlockHash(base);
  }

  return { ...base, hash };
}

export function calculateBalances(chain: Block[], pending: Transaction[] = []): Record<string, number> {
  const balances: Record<string, number> = {};

  for (const block of chain) {
    for (const tx of block.transactions) {
      if (tx.sender !== 'SYSTEM') {
        balances[tx.sender] = (balances[tx.sender] ?? 0) - tx.amount - tx.fee;
      }
      balances[tx.receiver] = (balances[tx.receiver] ?? 0) + tx.amount;
    }
  }

  for (const tx of pending) {
    if (tx.sender !== 'SYSTEM') {
      balances[tx.sender] = (balances[tx.sender] ?? 0) - tx.amount - tx.fee;
    }
    balances[tx.receiver] = (balances[tx.receiver] ?? 0) + tx.amount;
  }

  return balances;
}

export function validateChain(chain: Block[]): ValidationReport {
  const errors: string[] = [];
  let brokenBlockIndex: number | null = null;

  for (let i = 1; i < chain.length; i++) {
    const curr = chain[i];
    const prev = chain[i - 1];

    const { root } = buildMerkleTree(curr.transactions);
    if (curr.merkleRoot !== root) {
      errors.push(`Block #${curr.index}: Merkle root mismatch (transactions tampered).`);
      if (brokenBlockIndex === null) brokenBlockIndex = curr.index;
    }

    const expectedHash = calculateBlockHash({
      index: curr.index,
      timestamp: curr.timestamp,
      transactions: curr.transactions,
      previousHash: curr.previousHash,
      merkleRoot: curr.merkleRoot,
      nonce: curr.nonce,
      miner: curr.miner,
      difficulty: curr.difficulty,
      consensus: curr.consensus,
      gasUsed: curr.gasUsed,
    });

    if (curr.hash !== expectedHash) {
      errors.push(`Block #${curr.index}: Stored hash does not match recalculated hash.`);
      if (brokenBlockIndex === null) brokenBlockIndex = curr.index;
    }

    if (curr.previousHash !== prev.hash) {
      errors.push(`Block #${curr.index}: Broken link to Block #${prev.index} hash.`);
      if (brokenBlockIndex === null) brokenBlockIndex = curr.index;
    }
  }

  return { valid: errors.length === 0, brokenBlockIndex, errors };
}

export function createInitialPeers(tipHash: string, height: number): PeerNode[] {
  return [
    { id: 'node-1', name: 'Ranchi-Alpha', region: 'IN-East', status: 'SYNCED', chainHeight: height, latencyMs: 18, tipHash },
    { id: 'node-2', name: 'Mumbai-Prime', region: 'IN-West', status: 'SYNCED', chainHeight: height, latencyMs: 34, tipHash },
    { id: 'node-3', name: 'Tokyo-Core', region: 'AP-East', status: 'SYNCED', chainHeight: height, latencyMs: 112, tipHash },
    { id: 'node-4', name: 'Frankfurt-Hub', region: 'EU-Cent', status: 'SYNCED', chainHeight: height, latencyMs: 146, tipHash },
  ];
}
