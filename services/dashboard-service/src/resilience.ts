import { calculateBackoffDelay } from "../../../shared/src/backoff.js";

export type CircuitState = "closed" | "open" | "half_open";

export class CircuitOpenError extends Error {
  constructor() {
    super("alert-service circuit is open");
    this.name = "CircuitOpenError";
  }
}

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failures = 0;
  private openedAt = 0;
  private halfOpenTrialInProgress = false;

  constructor(
    private readonly failureThreshold: number,
    private readonly resetTimeoutMs: number,
    private readonly now: () => number = Date.now
  ) {}

  getState(): CircuitState {
    if (this.state === "open" && this.now() - this.openedAt >= this.resetTimeoutMs) {
      this.state = "half_open";
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.getState();
    if (state === "open" || (state === "half_open" && this.halfOpenTrialInProgress)) {
      throw new CircuitOpenError();
    }

    if (state === "half_open") this.halfOpenTrialInProgress = true;

    try {
      const result = await operation();
      this.state = "closed";
      this.failures = 0;
      return result;
    } catch (error) {
      if (state === "half_open") {
        this.openedAt = this.now();
        this.state = "open";
      } else {
        this.failures += 1;
        if (this.failures >= this.failureThreshold) {
          this.openedAt = this.now();
          this.state = "open";
        }
      }
      throw error;
    } finally {
      this.halfOpenTrialInProgress = false;
    }
  }
}

type RetryOptions = {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  jitterMs: number;
  shouldRetry: (error: unknown) => boolean;
  sleep?: (delayMs: number) => Promise<void>;
  random?: () => number;
};

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs));

export async function retryTransient<T>(
  operation: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  let attempt = 0;

  while (true) {
    try {
      return await operation();
    } catch (error) {
      attempt += 1;
      if (attempt >= options.maxAttempts || !options.shouldRetry(error)) throw error;

      // Backoff-i zbatohet vetëm për gabime të përkohshme dhe ka kufi të qartë.
      const delay = calculateBackoffDelay(attempt - 1, options, options.random);
      await (options.sleep ?? wait)(delay);
    }
  }
}
