import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * SSR-safe media query hook backed by useSyncExternalStore.
 * Use ONLY for conditional mounting/behavior (e.g. mounting ResumePreview in desktop pane vs mobile modal),
 * never for choosing responsive CSS layouts (use Tailwind/CSS media queries for layout).
 */
export function useMediaQuery(query: string, serverFallback = false): boolean {
  const subscribe = (onStoreChange: () => void) => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return () => {};
    }
    const mql = window.matchMedia(query);
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", onStoreChange);
      return () => mql.removeEventListener("change", onStoreChange);
    }
    mql.addListener(onStoreChange);
    return () => mql.removeListener(onStoreChange);
  };

  const getSnapshot = () => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return serverFallback;
    }
    return window.matchMedia(query).matches;
  };

  return useSyncExternalStore(subscribe, getSnapshot, () => serverFallback);
}

/** True at >= 1024px (lg) or during print media so A4/Letter PDF export never unmounts #resume-print-area. */
export function useIsDesktopLayout(): boolean {
  return useMediaQuery("(min-width: 1024px), print", true);
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "range", "button", "submit", "reset", "color", "file"].includes(
      type,
    );
  }
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  return (el as HTMLElement).isContentEditable === true;
}

/**
 * Detects when an on-screen software keyboard is likely open on touch devices,
 * so fixed bottom action bars can hide and never collide with focused inputs.
 */
export function useVirtualKeyboardOpen(enabled: boolean): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setOpen(false);
      return;
    }

    const update = () => {
      const active = document.activeElement;
      const focusedInput = isEditableElement(active);
      const vv = window.visualViewport;
      if (vv) {
        const heightShrink = window.innerHeight - vv.height;
        if (heightShrink > 140) {
          setOpen(true);
          return;
        }
      }
      const isCoarse =
        typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
      setOpen(Boolean(isCoarse && focusedInput));
    };

    const handleFocusIn = (e: FocusEvent) => {
      update();
      if (isEditableElement(e.target as Element | null)) {
        // Ensure focused field is never hidden behind sticky bars
        window.setTimeout(() => {
          (e.target as HTMLElement | null)?.scrollIntoView?.({
            behavior: "smooth",
            block: "nearest",
          });
        }, 120);
      }
    };

    const handleFocusOut = () => {
      window.setTimeout(update, 60);
    };

    window.addEventListener("focusin", handleFocusIn);
    window.addEventListener("focusout", handleFocusOut);
    window.visualViewport?.addEventListener("resize", update);
    update();

    return () => {
      window.removeEventListener("focusin", handleFocusIn);
      window.removeEventListener("focusout", handleFocusOut);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [enabled]);

  return open;
}
