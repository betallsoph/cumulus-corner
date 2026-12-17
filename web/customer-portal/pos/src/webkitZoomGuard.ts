function isWebKitEngine(): boolean {
  if ("ongesturestart" in window) {
    return true;
  }
  const ua = navigator.userAgent;
  return /AppleWebKit/i.test(ua) && !/(Chrome|Chromium|Edg)\//i.test(ua);
}

/** Safari on iPad ignores viewport user-scalable=no; block pinch-zoom via WebKit gesture events. */
export function installWebKitZoomGuard(): void {
  if (!isWebKitEngine()) {
    return;
  }

  const blockGesture = (event: Event) => {
    event.preventDefault();
  };

  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(type, blockGesture, { passive: false });
  }
}