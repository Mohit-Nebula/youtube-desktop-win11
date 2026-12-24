'use strict';

function isAllowedInternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com') ||
      host === 'accounts.google.com' ||
      host === 'myaccount.google.com' ||
      host === 'consent.youtube.com' ||
      host === 'consent.google.com' ||
      host === 'studio.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'tv.youtube.com'
    );
  } catch {
    return false;
  }
}

function isAllowedOAuthPopupUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'accounts.google.com' ||
      host === 'accounts.youtube.com' ||
      host === 'myaccount.google.com' ||
      host === 'gds.google.com' ||
      host === 'consent.google.com' ||
      host === 'consent.youtube.com'
    );
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractYouTubeUrlFromArgs(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv.slice(1)) {
    if (typeof arg !== 'string') continue;
    if (!arg.startsWith('http://') && !arg.startsWith('https://')) continue;
    try {
      const url = new URL(arg);
      const host = url.hostname.toLowerCase();
      if (
        host === 'youtube.com' ||
        host.endsWith('.youtube.com') ||
        host === 'youtu.be'
      ) {
        return url.toString();
      }
    } catch {
      // Ignore malformed CLI arguments
    }
  }
  return null;
}

function buildCleanUserAgent(rawUa) {
  if (typeof rawUa !== 'string' || !rawUa) {
    return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  }
  return rawUa
    .replace(/\sElectron\/[^\s]+/gi, '')
    .replace(/\syoutube-desktop\/[^\s]+/gi, '')
    .trim();
}

module.exports = {
  isAllowedInternalUrl,
  isAllowedOAuthPopupUrl,
  isSafeExternalUrl,
  extractYouTubeUrlFromArgs,
  buildCleanUserAgent,
};
