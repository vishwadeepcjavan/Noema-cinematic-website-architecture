export function canUseWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isSmallScreen() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 768;
}

/**
 * Detects a visitor who has asked to conserve data or is on a slow connection.
 * Used to skip heavy 3D assets (multi-MB GLB) in favour of static imagery.
 */
export function hasLimitedConnectivity() {
  if (typeof navigator === 'undefined') return false;
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  return typeof conn.effectiveType === 'string'
    && ['slow-2g', '2g', '3g'].includes(conn.effectiveType);
}
