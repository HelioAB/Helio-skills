import { getTenantContext } from '../core/tenant.mjs';

export function buildInvoice(input, amountCents) {
  const ctx = getTenantContext(input);
  return { tenantId: ctx.tenantId, amountCents };
}
