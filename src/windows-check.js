'use strict';

const MIN_WINDOWS_11_BUILD = 22000;

function parseWindowsBuild(release) {
  if (typeof release !== 'string') return null;
  const parts = release.trim().split('.');
  if (parts.length < 3) return null;
  const major = Number.parseInt(parts[0], 10);
  const build = Number.parseInt(parts[2], 10);
  if (!Number.isFinite(major) || !Number.isFinite(build)) return null;
  return { major, build };
}

function isWindows11(platform, release) {
  if (platform !== 'win32') return false;
  const parsed = parseWindowsBuild(release);
  if (!parsed) return false;
  return parsed.major >= 10 && parsed.build >= MIN_WINDOWS_11_BUILD;
}

function getWindows11SupportMessage(platform, release) {
  if (platform !== 'win32') {
    return 'YouTube Desktop is built exclusively for Windows 11 (64-bit, Build 22000 or newer).';
  }
  const parsed = parseWindowsBuild(release);
  const detected = parsed ? `Windows build ${parsed.build}` : `OS release ${release}`;
  return `YouTube Desktop only supports Windows 11 (Build ${MIN_WINDOWS_11_BUILD} or newer).\n\nDetected: ${detected}`;
}

module.exports = {
  MIN_WINDOWS_11_BUILD,
  parseWindowsBuild,
  isWindows11,
  getWindows11SupportMessage,
};
