/** Safari on iPad ignores viewport user-scalable=no; block pinch-zoom via WebKit gesture events. */
export function installWebKitZoomGuard(): void {
  if (!("ongesturestart" in window)) {
    return;
  }

  const blockGesture = (event: Event) => {
    event.preventDefault();
  };

  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    document.addEventListener(type, blockGesture, { passive: false });
  }
}