import { getTenantContext } from '../core/tenant.mjs';

export function formatCliReport(input) {
  const ctx = getTenantContext(input);
  return `tenant=${ctx.tenantId} plan=${ctx.plan}`;
}
