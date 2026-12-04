import { getTenantContext } from '../core/tenant.mjs';

export function buildWebhookPayload(input, event) {
  const ctx = getTenantContext(input);
  return { event, tenantId: ctx.tenantId };
}
