const INTERACTIVE_SELECTOR = 'button, a[href], [role="button"]';
const ROOMIO_TAP_TARGET_SELECTOR =
  '[class*="shadow-primary"], [class*="shadow-secondary"], .roomio-card, .roomio-blue-card, .roomio-button, .roomio-button-white';

function isRoomioTapTarget(element: HTMLElement): boolean {
  if (element.classList.contains('room-card') || element.classList.contains('property-card')) {
    return true;
  }

  return element.matches(ROOMIO_TAP_TARGET_SELECTOR);
}

function isElement(target: EventTarget | null): target is HTMLElement {
  return (
    !!target &&
    typeof target === 'object' &&
    'closest' in target &&
    typeof (target as HTMLElement).closest === 'function'
  );
}

function getViewport(viewport?: { width: number; height: number }): {
  width: number;
  height: number;
} {
  if (viewport) return viewport;

  if (typeof window !== 'undefined') {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  return { width: 0, height: 0 };
}

function isFullViewportSurface(
  element: HTMLElement,
  viewport: { width: number; height: number },
): boolean {
  if (viewport.width <= 0 || viewport.height <= 0) return false;

  const rect = element.getBoundingClientRect();
  return rect.width >= viewport.width * 0.8 && rect.height >= viewport.height * 0.5;
}

export function findTapTarget(
  target: EventTarget | null,
  viewport?: { width: number; height: number },
): HTMLElement | null {
  if (!isElement(target)) return null;

  const interactive = target.closest<HTMLElement>(INTERACTIVE_SELECTOR);
  if (!interactive || interactive.dataset.tapImmediate === 'true') return null;
  if (interactive.closest('[data-tap-zone="plain"]')) return null;
  if (interactive.matches(':disabled, [aria-disabled="true"]')) return null;
  if (interactive.dataset.tapZone === 'overlay') return null;
  if (interactive.classList.contains('ghost-tab')) return null;
  if (interactive.matches('[role="tab"]') || interactive.classList.contains('roomio-tab')) {
    return null;
  }
  if (!isRoomioTapTarget(interactive)) return null;

  const resolvedViewport = getViewport(viewport);
  if (isFullViewportSurface(interactive, resolvedViewport)) return null;

  return interactive;
}