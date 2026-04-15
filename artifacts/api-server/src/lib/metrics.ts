/**
 * In-memory request metrics tracker.
 * Collects request counts, error rates, and SSE connection state.
 */

let totalRequests = 0;
let totalErrors = 0;
let sseConnections = 0;

// Sliding window of request timestamps (last 5 min) for req/min calculation
const requestTimestamps: number[] = [];

export function recordRequest(isError = false) {
  totalRequests++;
  requestTimestamps.push(Date.now());
  if (isError) totalErrors++;
  // Prune entries older than 5 minutes
  const cutoff = Date.now() - 5 * 60_000;
  while (requestTimestamps.length > 0 && requestTimestamps[0] < cutoff) {
    requestTimestamps.shift();
  }
}

export function incSSEConnections() {
  sseConnections++;
}

export function decSSEConnections() {
  sseConnections = Math.max(0, sseConnections - 1);
}

export function getRequestMetrics() {
  const now = Date.now();
  const oneMinAgo = now - 60_000;
  const recentRequests = requestTimestamps.filter((t) => t >= oneMinAgo).length;
  const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;
  return {
    total: totalRequests,
    perMinute: recentRequests,
    errors: totalErrors,
    errorRate: Math.round(errorRate * 10) / 10,
    sseConnections,
  };
}
