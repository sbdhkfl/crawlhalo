// Bitcoin invoice math, Bech32 validation, price discovery, and Esplora payment checks.
// A payment is accepted only when a confirmed transaction pays the invoice's exact unique
// satoshi amount to the configured address.

import { getEsploraBases, getRequiredConfirmations } from './config.js';

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;
const BECH32_GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function bech32Polymod(values) {
  let chk = 1;
  for (const value of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < 5; i += 1) {
      if ((top >>> i) & 1) chk ^= BECH32_GENERATOR[i];
    }
  }
  return chk >>> 0;
}

function bech32HrpExpand(hrp) {
  const out = [];
  for (let i = 0; i < hrp.length; i += 1) out.push(hrp.charCodeAt(i) >>> 5);
  out.push(0);
  for (let i = 0; i < hrp.length; i += 1) out.push(hrp.charCodeAt(i) & 31);
  return out;
}

function convertBits(data, fromBits, toBits, pad) {
  let acc = 0;
  let bits = 0;
  const out = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    if (value < 0 || value >> fromBits !== 0) return null;
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      out.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) out.push((acc << (toBits - bits)) & maxv);
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv) !== 0) {
    return null;
  }
  return out;
}

/** Decode a native SegWit (bech32 / bech32m) Bitcoin address. Returns null when invalid. */
export function decodeSegwitAddress(address) {
  if (typeof address !== 'string') return null;
  if (address.length < 14 || address.length > 74) return null;
  if (address !== address.toLowerCase() && address !== address.toUpperCase()) return null;
  const lower = address.toLowerCase();
  const separator = lower.lastIndexOf('1');
  if (separator < 1 || separator + 7 > lower.length) return null;

  const hrp = lower.slice(0, separator);
  const dataPart = lower.slice(separator + 1);
  const data = [];
  for (const char of dataPart) {
    const index = BECH32_CHARSET.indexOf(char);
    if (index === -1) return null;
    data.push(index);
  }

  const polymod = bech32Polymod(bech32HrpExpand(hrp).concat(data));
  const encoding = polymod === BECH32_CONST ? 'bech32' : polymod === BECH32M_CONST ? 'bech32m' : null;
  if (!encoding) return null;

  const words = data.slice(0, -6);
  if (words.length === 0) return null;
  const version = words[0];
  if (version > 16) return null;
  const program = convertBits(words.slice(1), 5, 8, false);
  if (!program || program.length < 2 || program.length > 40) return null;
  if (version === 0 && program.length !== 20 && program.length !== 32) return null;
  if (version === 0 && encoding !== 'bech32') return null;
  if (version > 0 && encoding !== 'bech32m') return null;

  return { hrp, version, program: Uint8Array.from(program), encoding };
}

export function isValidBitcoinAddress(address, { hrp = 'bc' } = {}) {
  const decoded = decodeSegwitAddress(address);
  return Boolean(decoded && decoded.hrp === hrp);
}

export function usdToBaseSats(priceUsd, btcUsd) {
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) throw new Error('Invalid USD price');
  if (!Number.isFinite(btcUsd) || btcUsd <= 0) throw new Error('Invalid BTC/USD rate');
  // Round up to a clean 1,000-sat boundary; the unique 1-999 sat offset is added separately.
  return Math.ceil((priceUsd * 1e8) / btcUsd / 1000) * 1000;
}

export function satsToBtcString(sats) {
  if (!Number.isSafeInteger(sats) || sats <= 0) throw new Error('Invalid satoshi amount');
  return (sats / 1e8).toFixed(8);
}

export function buildBitcoinUri({ address, amountSats }) {
  const amount = satsToBtcString(amountSats);
  return `bitcoin:${address}?amount=${amount}&label=CrawlHalo`;
}

export function cryptoRandomInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new Error('maxExclusive must be a positive integer');
  if (maxExclusive === 1) return 0;
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  let value;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);
  return value % maxExclusive;
}

export class InvoiceSlotsExhaustedError extends Error {
  constructor() {
    super('No unique invoice amounts are available right now. Please try again in a few minutes.');
    this.code = 'invoice_slots_exhausted';
  }
}

/**
 * Static-address invoices are fingerprinted by a unique 1-999 sat offset.
 * `usedAmounts` should contain every amount issued in the last 24 hours.
 */
export function chooseInvoiceAmount(baseSats, usedAmounts, randomInt = cryptoRandomInt) {
  if (!Number.isSafeInteger(baseSats) || baseSats <= 0) throw new Error('Invalid base amount');
  const used = usedAmounts instanceof Set ? usedAmounts : new Set(usedAmounts);
  const offsets = Array.from({ length: 999 }, (_, i) => i + 1);
  for (let i = offsets.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = offsets[i];
    offsets[i] = offsets[j];
    offsets[j] = tmp;
  }
  for (const offset of offsets) {
    const amount = baseSats + offset;
    if (!used.has(amount)) return amount;
  }
  throw new InvoiceSlotsExhaustedError();
}

const PRICE_PROVIDERS = [
  {
    name: 'coingecko',
    url: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd',
    parse: (data) => Number(data?.bitcoin?.usd),
  },
  {
    name: 'kraken',
    url: 'https://api.kraken.com/0/public/Ticker?pair=XBTUSD',
    parse: (data) => {
      const first = data?.result && Object.values(data.result)[0];
      return Number(first?.c?.[0]);
    },
  },
  {
    name: 'coinbase',
    url: 'https://api.coinbase.com/v2/prices/BTC-USD/spot',
    parse: (data) => Number(data?.data?.amount),
  },
];

let priceCache = { usd: 0, at: 0, source: '' };

export function resetPriceCache() {
  priceCache = { usd: 0, at: 0, source: '' };
}

async function fetchJson(fetchImpl, url, timeoutMs = 8000) {
  const response = await fetchImpl(url, {
    headers: { accept: 'application/json', 'user-agent': 'CrawlHalo/1.0 (+https://github.com/sbdhkfl/crawlhalo)' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    try {
      await response.body?.cancel?.();
    } catch {
      // ignore body cancellation issues
    }
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

export async function fetchBtcUsd(env, fetchImpl = fetch) {
  const override = Number(env?.TEST_BTC_USD);
  if (Number.isFinite(override) && override > 0) return { usd: override, source: 'test' };

  const now = Date.now();
  if (priceCache.usd > 0 && now - priceCache.at < 45_000) return { ...priceCache };

  const errors = [];
  for (const provider of PRICE_PROVIDERS) {
    try {
      const data = await fetchJson(fetchImpl, provider.url, 8000);
      const usd = provider.parse(data);
      if (Number.isFinite(usd) && usd > 100 && usd < 10_000_000) {
        priceCache = { usd, at: now, source: provider.name };
        return { ...priceCache };
      }
      errors.push(`${provider.name}: implausible price`);
    } catch (error) {
      errors.push(`${provider.name}: ${error.message}`);
    }
  }
  throw new Error(`Unable to fetch a BTC/USD price (${errors.join('; ')})`);
}

export async function fetchAddressTxs(address, env, fetchImpl = fetch) {
  const bases = getEsploraBases(env);
  const errors = [];
  for (const base of bases) {
    try {
      const data = await fetchJson(fetchImpl, `${base}/address/${encodeURIComponent(address)}/txs`, 9000);
      if (!Array.isArray(data)) throw new Error('unexpected response shape');
      return { txs: data, base };
    } catch (error) {
      errors.push(`${base}: ${error.message}`);
    }
  }
  const error = new Error(`Bitcoin explorer unavailable (${errors.join(' | ')})`);
  error.code = 'esplora_unavailable';
  throw error;
}

export async function fetchTipHeight(base, fetchImpl = fetch) {
  const response = await fetchImpl(`${base}/blocks/tip/height`, {
    headers: { accept: 'text/plain', 'user-agent': 'CrawlHalo/1.0 (+https://github.com/sbdhkfl/crawlhalo)' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const height = Number((await response.text()).trim());
  if (!Number.isInteger(height) || height <= 0) throw new Error('invalid tip height');
  return height;
}

/**
 * Pure matching logic. Returns the best transaction whose outputs to `address` sum to exactly
 * `expectedSats`, preferring confirmed transactions over mempool ones.
 */
export function findMatchingPayment(txs, { address, expectedSats, tipHeight = null }) {
  if (!Array.isArray(txs)) return null;
  const matches = [];
  for (const tx of txs) {
    if (!tx || typeof tx.txid !== 'string' || !/^[0-9a-f]{64}$/i.test(tx.txid) || !Array.isArray(tx.vout)) continue;
    let paid = 0;
    for (const out of tx.vout) {
      if (out && out.scriptpubkey_address === address) paid += Number(out.value) || 0;
    }
    if (paid !== expectedSats) continue;
    const confirmed = Boolean(tx.status?.confirmed);
    const blockHeight = Number.isInteger(tx.status?.block_height) ? tx.status.block_height : null;
    let confirmations = 0;
    if (confirmed) {
      confirmations = tipHeight && blockHeight ? Math.max(1, tipHeight - blockHeight + 1) : 1;
    }
    matches.push({
      txid: tx.txid.toLowerCase(),
      paid,
      confirmed,
      blockHeight,
      confirmations,
      blockTime: tx.status?.block_time ?? null,
    });
  }
  matches.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || (b.blockHeight || 0) - (a.blockHeight || 0));
  return matches[0] || null;
}

/** Pure evaluation of an Esplora transaction list against an invoice. */
export function evaluatePayment(txs, { address, expectedSats, requiredConfirmations = 1, tipHeight = null }) {
  const match = findMatchingPayment(txs, { address, expectedSats, tipHeight });
  if (!match) return { status: 'pending', txid: null, confirmations: 0 };
  if (match.confirmations >= requiredConfirmations) {
    return { status: 'paid', txid: match.txid, confirmations: match.confirmations };
  }
  return { status: 'confirming', txid: match.txid, confirmations: match.confirmations };
}

export async function verifyInvoicePayment(order, env, fetchImpl = fetch) {
  const required = getRequiredConfirmations(env);
  const address = env.BTC_ADDRESS;
  const { txs, base } = await fetchAddressTxs(address, env, fetchImpl);
  let tipHeight = null;
  if (required > 1) {
    try {
      tipHeight = await fetchTipHeight(base, fetchImpl);
    } catch {
      // Without a tip height the most we can prove is one confirmation, which is below `required`.
    }
  }
  return evaluatePayment(txs, { address, expectedSats: Number(order.amount_sats), requiredConfirmations: required, tipHeight });
}
