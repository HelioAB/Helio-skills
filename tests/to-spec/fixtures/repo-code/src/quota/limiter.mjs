import { evaluateQuota } from './evaluator.mjs';

export function createQuotaLimiter({ ledger, webhookDispatcher }) {
  return {
    async consumeQuota({ tenantId, windowId, units, limit, now = Date.now() }) {
      const priorUsed = await ledger.sumForWindow(tenantId, windowId);
      const nextUsed = priorUsed + units;
      const firstExceededAt = await ledger.getFirstExceededAt(tenantId, windowId);

      const decision = evaluateQuota({
        used: nextUsed,
        limit,
        firstExceededAt,
        now,
      });

      if (!decision.allowed) {
        return { allowed: false, status: decision.status, used: priorUsed };
      }

      await ledger.append({
        tenantId,
        windowId,
        units,
        recordedAt: now,
        exceeded: nextUsed > limit,
      });

      return {
        allowed: true,
        status: decision.status,
        used: nextUsed,
        webhookReady: Boolean(webhookDispatcher),
      };
    },
  };
}
