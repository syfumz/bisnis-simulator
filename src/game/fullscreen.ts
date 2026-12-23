/**
 * Safe cross-browser Fullscreen API wrapper for PC, Web, and Android.
 * Never claims fullscreen succeeded unless the browser resolves and reflects it.
 */

interface VendorDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface VendorElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as VendorDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function requestAppFullscreen(
  element?: HTMLElement | null,
): Promise<{ ok: boolean; active: boolean; reason?: string }> {
  if (typeof document === 'undefined') {
    return { ok: false, active: false, reason: 'unavailable' };
  }
  const target = (element ?? document.documentElement) as VendorElement;
  const fn = target.requestFullscreen ?? target.webkitRequestFullscreen;
  if (!fn || !isFullscreenSupported()) {
    return { ok: false, active: isFullscreenActive(), reason: 'unsupported' };
  }
  try {
    await fn.call(target);
    const active = isFullscreenActive();
    return { ok: active, active, reason: active ? undefined : 'denied' };
  } catch {
    return { ok: false, active: isFullscreenActive(), reason: 'denied' };
  }
}

export async function exitAppFullscreen(): Promise<{ ok: boolean; active: boolean }> {
  if (typeof document === 'undefined') {
    return { ok: false, active: false };
  }
  const doc = document as VendorDocument;
  if (!isFullscreenActive()) {
    return { ok: true, active: false };
  }
  const fn = doc.exitFullscreen ?? doc.webkitExitFullscreen;
  if (!fn) {
    return { ok: false, active: isFullscreenActive() };
  }
  try {
    await fn.call(doc);
    return { ok: !isFullscreenActive(), active: isFullscreenActive() };
  } catch {
    return { ok: false, active: isFullscreenActive() };
  }
}

export function subscribeFullscreenChange(callback: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => callback(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
