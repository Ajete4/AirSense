export type BackoffOptions = {
  initialDelayMs: number;
  maxDelayMs: number;
  jitterMs: number;
};

export function calculateBackoffDelay(
  attempt: number,
  options: BackoffOptions,
  random: () => number = Math.random
): number {
  const exponentialDelay = Math.min(
    options.maxDelayMs,
    options.initialDelayMs * 2 ** Math.max(0, attempt)
  );
  const jitter = Math.floor(Math.max(0, Math.min(random(), 0.999_999)) * (options.jitterMs + 1));

  return Math.min(options.maxDelayMs, exponentialDelay + jitter);
}
