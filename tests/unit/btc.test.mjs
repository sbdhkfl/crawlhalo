import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeSegwitAddress,
  isValidBitcoinAddress,
  usdToBaseSats,
  satsToBtcString,
  buildBitcoinUri,
  chooseInvoiceAmount,
  InvoiceSlotsExhaustedError,
  findMatchingPayment,
  evaluatePayment,
  fetchBtcUsd,
  resetPriceCache,
} from '../../src/lib/btc.js';

const ADDRESS = 'bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jue';

test('validates the configured mainnet bech32 address and rejects altered ones', () => {
  assert.equal(isValidBitcoinAddress(ADDRESS), true);
  const decoded = decodeSegwitAddress(ADDRESS);
  assert.equal(decoded.version, 0);
  assert.equal(decoded.encoding, 'bech32');
  assert.equal(decoded.program.length, 20);
  assert.equal(isValidBitcoinAddress(ADDRESS.slice(0, -1) + 'f'), false);
  assert.equal(isValidBitcoinAddress('bc1qah8knkscfxfv6r3cuwfz40a4mx8hhfufxf0jud'), false);
  assert.equal(isValidBitcoinAddress('BC1QAH8KNKSCFXFV6R3CUWFZ40A4MX8HHFUFXF0JUE'), true);
  assert.equal(isValidBitcoinAddress('not-an-address'), false);
  assert.equal(isValidBitcoinAddress(''), false);
  assert.equal(isValidBitcoinAddress(null), false);
});

test('usdToBaseSats rounds up to a 1,000-sat boundary', () => {
  assert.equal(usdToBaseSats(29, 50000), 58000);
  assert.equal(usdToBaseSats(79, 50000), 158000);
  assert.equal(usdToBaseSats(29, 60000), 49000);
  assert.equal(usdToBaseSats(29, 65000), 45000);
  assert.throws(() => usdToBaseSats(0, 50000));
  assert.throws(() => usdToBaseSats(29, 0));
});

test('sat formatting and BIP21 URI use exactly eight decimals', () => {
  assert.equal(satsToBtcString(58042), '0.00058042');
  assert.equal(buildBitcoinUri({ address: ADDRESS, amountSats: 58042 }), `bitcoin:${ADDRESS}?amount=0.00058042&label=CrawlHalo`);
  assert.throws(() => satsToBtcString(-1));
  assert.throws(() => satsToBtcString(1.5));
});

test('chooseInvoiceAmount skips used amounts and exhausts after 999 offsets', () => {
  const used = new Set([58000 + 1, 58000 + 2]);
  for (let i = 0; i < 50; i += 1) {
    const amount = chooseInvoiceAmount(58000, used);
    assert.ok(amount >= 58001 && amount <= 58999);
    assert.equal(used.has(amount), false);
  }
  const almostAll = new Set();
  for (let offset = 1; offset <= 998; offset += 1) almostAll.add(58000 + offset);
  assert.equal(chooseInvoiceAmount(58000, almostAll), 58999);
  almostAll.add(58999);
  assert.throws(() => chooseInvoiceAmount(58000, almostAll), InvoiceSlotsExhaustedError);
});

function tx(txid, outputs, confirmed = true, blockHeight = 99) {
  return {
    txid,
    vout: outputs.map(([address, value]) => ({ scriptpubkey_address: address, value })),
    status: { confirmed, block_height: blockHeight },
  };
}

const TXID_A = 'a'.repeat(64);
const TXID_B = 'b'.repeat(64);
const TXID_C = 'c'.repeat(64);

test('evaluatePayment accepts only confirmed exact-amount payments to the configured address', () => {
  const opts = { address: ADDRESS, expectedSats: 58042 };
  assert.equal(evaluatePayment([], opts).status, 'pending');
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 58041]])], opts).status, 'pending');
  assert.equal(evaluatePayment([tx(TXID_A, [['bc1qother', 58042]])], opts).status, 'pending');
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 30000], [ADDRESS, 28042]])], opts).status, 'paid');
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 58042], [ADDRESS, 1]])], opts).status, 'pending');
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 58042]], false)], opts).status, 'confirming');
  const confirmed = evaluatePayment([tx(TXID_A, [[ADDRESS, 58042]], true, 100)], { ...opts, requiredConfirmations: 2, tipHeight: 101 });
  assert.deepEqual(confirmed, { status: 'paid', txid: TXID_A, confirmations: 2 });
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 58042]], true, 100)], { ...opts, requiredConfirmations: 2, tipHeight: 100 }).status, 'confirming');
  assert.equal(evaluatePayment([tx(TXID_A, [[ADDRESS, 58042]], true, 100)], { ...opts, requiredConfirmations: 2, tipHeight: null }).status, 'confirming');
});

test('findMatchingPayment prefers a confirmed transaction over a mempool one', () => {
  const txs = [tx(TXID_B, [[ADDRESS, 58042]], false), tx(TXID_A, [[ADDRESS, 58042]], true, 99), tx('bad-id', [[ADDRESS, 58042]])];
  const match = findMatchingPayment(txs, { address: ADDRESS, expectedSats: 58042 });
  assert.equal(match.txid, TXID_A);
  assert.equal(match.confirmed, true);
  assert.equal(match.confirmations, 1);
  const mempoolOnly = findMatchingPayment([tx(TXID_C, [[ADDRESS, 58042]], false)], { address: ADDRESS, expectedSats: 58042 });
  assert.equal(mempoolOnly.txid, TXID_C);
  assert.equal(mempoolOnly.confirmations, 0);
});

test('fetchBtcUsd falls back across price providers and honours the test override', async () => {
  resetPriceCache();
  const override = await fetchBtcUsd({ TEST_BTC_USD: '50000' }, async () => {
    throw new Error('should not be called');
  });
  assert.equal(override.usd, 50000);
  assert.equal(override.source, 'test');

  let calls = 0;
  const fakeFetch = async (url) => {
    calls += 1;
    if (String(url).includes('coingecko')) return { ok: false, status: 429, body: { cancel: async () => {} } };
    if (String(url).includes('kraken')) {
      return { ok: true, status: 200, json: async () => ({ result: { XXBTZUSD: { c: ['61234.5', '1'] } } }) };
    }
    throw new Error('unexpected provider');
  };
  const price = await fetchBtcUsd({}, fakeFetch);
  assert.equal(price.usd, 61234.5);
  assert.equal(price.source, 'kraken');
  assert.equal(calls, 2);
  resetPriceCache();
});
