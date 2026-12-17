import { useEffect } from 'react';
import { findTapTarget } from './tap-target.ts';

const HOVER_ACTION_SELECTOR =
  '.toolbar-action, .modal-action, :is(button, a):is([class~="bg-blue-200"], [class~="bg-blue-300"], [class~="bg-yellow-200"], [class~="bg-amber-200"], [class~="bg-green-200"], [class~="bg-green-300"]):is([class*="shadow-primary"], [class*="shadow-secondary"], .roomio-button):not(.room-card, .property-card)';

function bounceTouchTarget(element: HTMLElement) {
  element.classList.remove('tap-sink', 'tap-bounce');
  void element.offsetWidth;
  element.classList.add('tap-sink');

  window.setTimeout(() => {
    if (!document.body.contains(element)) return;

    element.classList.remove('tap-sink');
    void element.offsetWidth;
    element.classList.add('tap-bounce');
  }, 100);
}

/** Document-level tap sink/bounce and hover origin — matches roomio apps/web +layout.svelte. */
export function useDocumentTapFeedback() {
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (event.pointerType !== 'touch') return;

      const interactive = findTapTarget(event.target);
      if (!interactive) return;

      bounceTouchTarget(interactive);
    }

    function handlePointerOver(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;

      const action = event.target.closest<HTMLElement>(HOVER_ACTION_SELECTOR);
      if (!action || action.matches(':disabled')) return;
      if (event.relatedTarget instanceof Node && action.contains(event.relatedTarget)) return;

      const bounds = action.getBoundingClientRect();
      action.style.setProperty('--hover-x', `${event.clientX - bounds.left}px`);
      action.style.setProperty('--hover-y', `${event.clientY - bounds.top}px`);
    }

    function handleAnimationEnd(event: AnimationEvent) {
      if (event.animationName !== 'tap-bounce') return;
      if (event.target instanceof HTMLElement) {
        event.target.classList.remove('tap-bounce');
      }
    }

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('animationend', handleAnimationEnd, { passive: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('animationend', handleAnimationEnd);
    };
  }, []);
}