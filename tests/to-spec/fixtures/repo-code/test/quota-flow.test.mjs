import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuotaLimiter } from '../src/quota/limiter.mjs';

function makeInMemoryLedger() {
  const entries = [];
  return {
    async sumForWindow(tenantId, windowId) {
      return entries
        .filter((e) => e.tenantId === tenantId && e.windowId === windowId)
        .reduce((acc, e) => acc + e.units, 0);
    },
    async getFirstExceededAt(tenantId, windowId) {
      const hit = entries.find(
        (e) => e.tenantId === tenantId && e.windowId === windowId && e.exceeded
      );
      return hit ? hit.recordedAt : null;
    },
    async append(entry) {
      entries.push(entry);
    },
  };
}

test('consumeQuota allows usage within limit and grace allowance, then rejects', async () => {
  const limiter = createQuotaLimiter({ ledger: makeInMemoryLedger() });
  const t0 = 1_700_000_000_000;

  const r1 = await limiter.consumeQuota({
    tenantId: 't-1',
    windowId: '2026-12',
    units: 100,
    limit: 100,
    now: t0,
  });
  assert.equal(r1.allowed, true);
  assert.equal(r1.status, 'within_limit');

  const r2 = await limiter.consumeQuota({
    tenantId: 't-1',
    windowId: '2026-12',
    units: 5,
    limit: 100,
    now: t0 + 60_000,
  });
  assert.equal(r2.allowed, true);
  assert.equal(r2.status, 'grace_allowance');

  const r3 = await limiter.consumeQuota({
    tenantId: 't-1',
    windowId: '2026-12',
    units: 10,
    limit: 100,
    now: t0 + 120_000,
  });
  assert.equal(r3.allowed, false);
  assert.equal(r3.status, 'limit_exceeded');
});
