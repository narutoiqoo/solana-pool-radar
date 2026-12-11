// Heuristic only. The UI labels the result "estimated classification".
export type Kind = 'base' | 'meme' | 'alt';

const BASE_MINTS = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', // JitoSOL
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So', // mSOL
]);
const KNOWN_ALTS = new Set(['JUP', 'PYTH', 'JTO', 'RAY', 'RENDER', 'ORCA', 'HNT', 'W', 'DRIFT', 'KMNO', 'TNSR']);
const KNOWN_MEMES = new Set(['BONK', 'WIF', '$WIF', 'POPCAT', 'MEW', 'PNUT', 'BOME', 'FARTCOIN', 'TRUMP', 'GOAT', 'MOODENG', 'PENGU']);
const MEME_WORDS = /\b(dog|doge|inu|shib|cat|kitty|puppy|pepe|frog|wif|bonk|moon|elon|trump|meme)\b/i;

export const isBase = (address: string, tokenType?: string) => tokenType === 'native' || BASE_MINTS.has(address);

export function classify(address: string, symbol: string, name = ''): Kind {
  if (isBase(address)) return 'base';
  const s = symbol.toUpperCase();
  if (/(pump|bonk)$/.test(address)) return 'meme'; // common launchpad mint suffixes
  if (KNOWN_ALTS.has(s)) return 'alt';
  if (KNOWN_MEMES.has(s) || MEME_WORDS.test(`${symbol} ${name}`)) return 'meme';
  return 'alt';
}
