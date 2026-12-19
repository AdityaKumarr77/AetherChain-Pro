export type ConsensusMode = 'PoW' | 'PoS';

export interface Wallet {
  id: string;
  name: string;
  publicKey: string;
  privateKey: string;
  role: 'USER' | 'VALIDATOR' | 'MINER';
  staked: number;
}

export interface Transaction {
  id: string;
  sender: string;
  receiver: string;
  amount: number;
  fee: number;
  timestamp: number;
  signature: string;
  memo?: string;
}

export interface MerkleLevel {
  level: number;
  hashes: string[];
}

export interface Block {
  index: number;
  timestamp: number;
  transactions: Transaction[];
  previousHash: string;
  merkleRoot: string;
  nonce: number;
  hash: string;
  miner: string;
  difficulty: number;
  consensus: ConsensusMode;
  gasUsed: number;
}

export interface SmartContract {
  id: string;
  name: string;
  creator: string;
  targetAmount: number;
  collectedAmount: number;
  recipient: string;
  status: 'ACTIVE' | 'RELEASED' | 'LOCKED';
  conditions: string;
  deployedAt: number;
  contributors: Record<string, number>;
}

export interface PeerNode {
  id: string;
  name: string;
  region: string;
  status: 'SYNCED' | 'MINING' | 'FORKED';
  chainHeight: number;
  latencyMs: number;
  tipHash: string;
}

export interface ValidationReport {
  valid: boolean;
  brokenBlockIndex: number | null;
  errors: string[];
}
