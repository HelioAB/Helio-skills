# Reject Client-Side Quota Cache

Status: Rejected

We evaluated caching remaining tenant quota in the client SDK to reduce server round-trips on hot paths. We rejected this approach because multi-device concurrent callers cause unbounded overage drift and stale cache invalidation across **Quota Window** boundaries creates billing disputes. Quota enforcement must remain server-authoritative.
