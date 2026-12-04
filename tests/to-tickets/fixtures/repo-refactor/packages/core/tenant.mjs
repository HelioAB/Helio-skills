// Core identity helper — currently exports tenantId / getTenantContext across all packages.

export function getTenantContext(input) {
  if (!input?.tenantId) {
    throw new Error('Missing tenantId');
  }
  return { tenantId: input.tenantId, plan: input.plan || 'free' };
}
