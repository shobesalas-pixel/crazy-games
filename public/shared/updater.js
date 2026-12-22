/**
 * Crazy Games — In-App Update Checker (via GitHub Releases API).
 * Gracefully handles offline mode with zero errors or crashes.
 */

export const APP_VERSION = '1.3.7';
export const RELEASES_REPO = 'shobesalas-pixel/crazy-games';
export const PERMANENT_APK_URL = `https://github.com/${RELEASES_REPO}/releases/latest/download/CrazyGames-release.apk`;
export const RELEASES_PAGE_URL = `https://github.com/${RELEASES_REPO}/releases/latest`;

export function compareSemver(a = '0.0.0', b = '0.0.0') {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

export async function checkForUpdates(repo = RELEASES_REPO, currentVersion = APP_VERSION) {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    });
    if (timer) clearTimeout(timer);

    if (!res.ok) {
      return {
        checked: false,
        updateAvailable: false,
        currentVersion,
        error: res.status === 404 ? 'No public release found yet.' : `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const latestVersion = String(data.tag_name || '').replace(/^v/i, '') || currentVersion;
    const apkAsset = (data.assets || []).find((a) => String(a.name || '').toLowerCase().endsWith('.apk'));
    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;

    return {
      checked: true,
      updateAvailable,
      currentVersion,
      latestVersion,
      releaseName: data.name || `v${latestVersion}`,
      downloadUrl: apkAsset?.browser_download_url || PERMANENT_APK_URL,
      releaseUrl: data.html_url || RELEASES_PAGE_URL,
      notes: String(data.body || '').slice(0, 400),
    };
  } catch (err) {
    return {
      checked: false,
      updateAvailable: false,
      currentVersion,
      error: 'Offline or unable to reach GitHub.',
    };
  }
}
