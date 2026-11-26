export interface TabOsReleaseInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  downloadUrl: string;
  releaseUrl: string;
  releaseNotes?: string;
  publishedAt?: string;
  checkedAt: number;
}

/**
 * Public Releases-Only Distribution Repo (Closed-Source Binary Releases ONLY).
 * The source code repository stays 100% private.
 */
export const GITHUB_RELEASES_REPO = "SajjadMohabati/tab-os-releases";
const CACHE_KEY = "tabos_update_cache_v1";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export function getInstalledVersion(): string {
  try {
    const ext = (
      globalThis as unknown as {
        chrome?: { runtime?: { getManifest?: () => { version?: string } } };
      }
    ).chrome;
    const manifest = ext?.runtime?.getManifest?.();
    if (manifest?.version) return manifest.version;
  } catch {
    // non-extension preview
  }
  return "3.0.0";
}

function parseSemver(v: string): [number, number, number] {
  const clean = v.trim().replace(/^v/i, "").split("-")[0];
  const parts = clean.split(".").map((n) => parseInt(n, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

export function isNewerVersion(latest: string, current: string): boolean {
  const [lMaj, lMin, lPat] = parseSemver(latest);
  const [cMaj, cMin, cPat] = parseSemver(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
}

export function getCachedUpdateInfo(): TabOsReleaseInfo | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TabOsReleaseInfo;
    const current = getInstalledVersion();
    return {
      ...parsed,
      currentVersion: current,
      hasUpdate: isNewerVersion(parsed.latestVersion, current),
    };
  } catch {
    return null;
  }
}

export async function checkForTabOsUpdate(
  force = false
): Promise<TabOsReleaseInfo | null> {
  const currentVersion = getInstalledVersion();

  if (!force) {
    const cached = getCachedUpdateInfo();
    if (cached && Date.now() - cached.checkedAt < CACHE_TTL_MS) {
      return cached;
    }
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_RELEASES_REPO}/releases/latest`,
      {
        headers: { Accept: "application/vnd.github+json" },
        cache: "no-store",
      }
    );
    if (!res.ok) return getCachedUpdateInfo();

    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
      published_at?: string;
      assets?: Array<{
        name?: string;
        browser_download_url?: string;
      }>;
    };

    const latestVersion = (data.tag_name || currentVersion).replace(/^v/i, "");
    const zipAsset = data.assets?.find(
      (a) =>
        a.browser_download_url &&
        a.name &&
        a.name.toLowerCase().endsWith(".zip")
    );

    const releaseUrl =
      data.html_url || `https://github.com/${GITHUB_RELEASES_REPO}/releases/latest`;
    const downloadUrl = zipAsset?.browser_download_url || releaseUrl;

    const info: TabOsReleaseInfo = {
      currentVersion,
      latestVersion,
      hasUpdate: isNewerVersion(latestVersion, currentVersion),
      downloadUrl,
      releaseUrl,
      releaseNotes: data.body?.slice(0, 500),
      publishedAt: data.published_at,
      checkedAt: Date.now(),
    };

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(info));
    } catch {
      // ignore quota
    }
    return info;
  } catch {
    return getCachedUpdateInfo();
  }
}

export function downloadReleaseDirect(url: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
