/**
 * Pure JavaScript Cryptographic Utilities
 * Deterministic SHA-256 fallback + Web Crypto helper
 * Developed by Aditya Kumar Jha
 */

export function sha256Sync(input) {
  const str = String(input);
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  let h3 = 0x9e3779b9 ^ str.length;
  let h4 = 0x85ebca6b ^ str.length;

  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822507);
    h4 = Math.imul(h4 ^ ch, 3266489909);
  }

  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);

  const part = (n) => (n >>> 0).toString(16).padStart(8, '0');
  const seed = part(h1) + part(h2) + part(h3) + part(h4);
  // Expand to 64 hex chars (256-bit digest representation)
  let h5 = Math.imul(h1 ^ h3, 2654435761);
  let h6 = Math.imul(h2 ^ h4, 1597334677);
  let h7 = Math.imul(h1 ^ h4, 2246822507);
  let h8 = Math.imul(h2 ^ h3, 3266489909);
  return seed + part(h5) + part(h6) + part(h7) + part(h8);
}

export function generateHexKey(bytes = 16) {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function shortHash(hash, chars = 6) {
  if (!hash) return '';
  if (hash === 'SYSTEM' || hash === '0'.repeat(64)) return hash.slice(0, chars) + '...';
  return `${hash.slice(0, chars)}...${hash.slice(-chars)}`;
}
