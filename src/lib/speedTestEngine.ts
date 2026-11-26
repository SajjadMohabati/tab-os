export interface SpeedTestResult {
  id: string;
  timestamp: number;
  pingMs: number;
  jitterMs: number;
  downloadMbps: number;
  uploadMbps: number;
  ip?: string;
  location?: string;
}

export interface NetworkMeta {
  ip?: string;
  city?: string;
  country?: string;
  isp?: string;
  effectiveType?: string;
  downlink?: number;
}

const HISTORY_KEY = "tabos_speedtest_history_v1";

export function loadSpeedHistory(): SpeedTestResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function saveSpeedResult(res: SpeedTestResult): SpeedTestResult[] {
  const next = [res, ...loadSpeedHistory()].slice(0, 8);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function clearSpeedHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function getBrowserConnectionInfo(): {
  effectiveType?: string;
  downlink?: number;
} {
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string; downlink?: number };
  };
  return {
    effectiveType: nav.connection?.effectiveType?.toUpperCase(),
    downlink: nav.connection?.downlink,
  };
}

export async function fetchNetworkMeta(
  signal?: AbortSignal
): Promise<NetworkMeta> {
  const conn = getBrowserConnectionInfo();
  try {
    const res = await fetch("https://speed.cloudflare.com/meta", {
      cache: "no-store",
      signal,
    });
    if (!res.ok) return conn;
    const data = (await res.json()) as {
      clientIp?: string;
      city?: string;
      country?: string;
      asOrganization?: string;
    };
    return {
      ...conn,
      ip: data.clientIp,
      city: data.city,
      country: data.country,
      isp: data.asOrganization,
    };
  } catch {
    return conn;
  }
}

export async function measurePing(
  signal: AbortSignal,
  rounds = 5
): Promise<{ pingMs: number; jitterMs: number }> {
  const samples: number[] = [];
  for (let i = 0; i < rounds; i++) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    const t0 = performance.now();
    await fetch(
      `https://speed.cloudflare.com/__down?bytes=0&r=${Math.random()}`,
      { cache: "no-store", signal }
    );
    const dt = performance.now() - t0;
    // Discard first warm-up TCP/TLS handshake sample if we have multiple rounds
    if (i > 0 || rounds === 1) {
      samples.push(dt);
    }
  }
  const avg = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length);
  let jitter = 0;
  if (samples.length > 1) {
    let diffs = 0;
    for (let i = 1; i < samples.length; i++) {
      diffs += Math.abs(samples[i] - samples[i - 1]);
    }
    jitter = diffs / (samples.length - 1);
  }
  return {
    pingMs: Math.round(avg),
    jitterMs: Math.round(jitter * 10) / 10,
  };
}

export async function measureDownload(
  signal: AbortSignal,
  bytes: number,
  onProgress?: (liveMbps: number) => void
): Promise<number> {
  const t0 = performance.now();
  const res = await fetch(
    `https://speed.cloudflare.com/__down?bytes=${bytes}&r=${Math.random()}`,
    { cache: "no-store", signal }
  );
  if (!res.ok) throw new Error("Download failed");

  const reader = res.body?.getReader();
  let loaded = 0;
  if (reader) {
    let lastEmit = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      loaded += value.byteLength;
      const now = performance.now();
      const elapsedSec = (now - t0) / 1000;
      if (elapsedSec > 0.08 && now - lastEmit > 90) {
        lastEmit = now;
        onProgress?.((loaded * 8) / (elapsedSec * 1_000_000));
      }
    }
  } else {
    const buf = await res.arrayBuffer();
    loaded = buf.byteLength;
  }

  const totalSec = Math.max(0.05, (performance.now() - t0) / 1000);
  const mbps = (loaded * 8) / (totalSec * 1_000_000);
  const rounded = Math.round(mbps * 10) / 10;
  onProgress?.(rounded);
  return rounded;
}

export async function measureUpload(
  signal: AbortSignal,
  bytes = 1_500_000,
  onProgress?: (liveMbps: number) => void
): Promise<number> {
  const payload = new Uint8Array(bytes);
  const t0 = performance.now();
  const res = await fetch("https://speed.cloudflare.com/__up", {
    method: "POST",
    body: payload,
    cache: "no-store",
    signal,
  });
  if (!res.ok) throw new Error("Upload failed");
  const totalSec = Math.max(0.05, (performance.now() - t0) / 1000);
  const mbps = (bytes * 8) / (totalSec * 1_000_000);
  const rounded = Math.round(mbps * 10) / 10;
  onProgress?.(rounded);
  return rounded;
}
