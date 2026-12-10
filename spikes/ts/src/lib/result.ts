export type ProbeStatus = "pass" | "fail" | "skip" | "error";

export interface ProbeResult {
  status: ProbeStatus;
  duration_ms: number;
  reason?: string | null;
  evidence?: Record<string, unknown>;
}

export interface Metrics {
  install_s: number;
  cold_start_ms: number;
  rss_kb: number;
  loc: number;
}

export interface SpikeResult {
  candidate: "ts";
  runtime: string;
  probes: Record<string, ProbeResult>;
  metrics: Metrics;
  summary: {
    pass: number;
    fail: number;
    skip: number;
    error: number;
  };
}

export class Skip extends Error {}

export class InfraError extends Error {}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function probe(
  fn: () => Promise<Record<string, unknown> | void>,
): Promise<ProbeResult> {
  const start = performance.now();
  try {
    const evidence = (await fn()) ?? {};
    return {
      status: "pass",
      duration_ms: round(performance.now() - start),
      evidence,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const status = error instanceof Skip ? "skip" : error instanceof InfraError ? "error" : "fail";
    return {
      status,
      duration_ms: round(performance.now() - start),
      reason,
    };
  }
}

export function summarize(probes: Record<string, ProbeResult>): SpikeResult["summary"] {
  const summary = { pass: 0, fail: 0, skip: 0, error: 0 };
  for (const result of Object.values(probes)) {
    summary[result.status] += 1;
  }
  return summary;
}
