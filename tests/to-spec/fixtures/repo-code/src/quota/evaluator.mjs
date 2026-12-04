// Evaluates a tenant's usage against their Quota Window limit,
// including an optional Grace Allowance soft-overage buffer.

export function evaluateQuota({
  used,
  limit,
  graceAllowanceRatio = 0.05,
  graceWindowMinutes = 15,
  firstExceededAt = null,
  now = Date.now(),
}) {
  if (used <= limit) {
    return { allowed: true, status: 'within_limit' };
  }

  const maxWithGrace = Math.floor(limit * (1 + graceAllowanceRatio));
  const graceExpiresAt = firstExceededAt
    ? firstExceededAt + graceWindowMinutes * 60_000
    : now + graceWindowMinutes * 60_000;

  if (used <= maxWithGrace && now <= graceExpiresAt) {
    return {
      allowed: true,
      status: 'grace_allowance',
      graceExpiresAt,
    };
  }

  return { allowed: false, status: 'limit_exceeded' };
}
