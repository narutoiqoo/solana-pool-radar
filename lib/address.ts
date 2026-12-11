const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** A Solana address is base58 text that decodes to exactly 32 bytes. */
export function isSolanaAddress(s: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false;
  const bytes: number[] = [];
  for (const char of s) {
    let carry = ALPHABET.indexOf(char);
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  const leadingZeros = s.match(/^1*/)![0].length;
  return bytes.length + leadingZeros === 32;
}

export const EXAMPLE_WALLETS = [
  'vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg',
  'So11111111111111111111111111111111111111112',
];
