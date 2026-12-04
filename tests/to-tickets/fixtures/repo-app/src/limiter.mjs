// Legacy monolithic request handler — mixes config parsing, window math, and logging.
// Natural Prefactoring candidate before adding per-route burst overrides or audit hooks.

export function handleRequest(req, ledger, rawLimits) {
  const tenantId = req.tenantId;
  const routeKey = req.routeKey || 'default';
  const limit = Number(rawLimits?.[tenantId] ?? 100);
  const windowStart = Math.floor(req.timestampMs / 60000) * 60000;

  const prior = ledger.listEvents(
    (e) =>
      e.type === 'request.accepted' &&
      e.tenantId === tenantId &&
      e.routeKey === routeKey &&
      e.windowStart === windowStart,
  );

  if (prior.length >= limit) {
    return { allowed: false, remaining: 0, retryAfterMs: windowStart + 60000 - req.timestampMs };
  }

  ledger.appendEvent({
    type: 'request.accepted',
    tenantId,
    routeKey,
    windowStart,
    timestampMs: req.timestampMs,
  });

  return { allowed: true, remaining: limit - prior.length - 1, retryAfterMs: 0 };
}
