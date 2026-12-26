import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** All values in unscaled CSS pixels. `gap` is the on-screen space between two sheets. */
export interface PageGeometry {
  pageHeight: number;
  gap: number;
  marginTop: number;
  marginBottom: number;
}

const FIT_TOLERANCE = 0.05;
const PUSH_ATTR = "data-pb-push";
const PUSH_VAR = "--pb-push";

/**
 * How far a block must move down so it starts at the top of the next page.
 * Returns 0 when the block fits on its page, or can never fit on any page.
 */
export function computePush(top: number, bottom: number, g: PageGeometry): number {
  const stride = g.pageHeight + g.gap;
  const page = Math.max(0, Math.floor(top / stride));
  const limit = page * stride + g.pageHeight - g.marginBottom;
  if (bottom <= limit + FIT_TOLERANCE) return 0;
  const usable = g.pageHeight - g.marginTop - g.marginBottom;
  if (bottom - top > usable) return 0;
  return (page + 1) * stride + g.marginTop - top;
}

/**
 * How far the first block after a page break must move down to open the next page.
 * Returns 0 when it already sits at the top of a page.
 */
export function computeBreakPush(top: number, g: PageGeometry): number {
  const stride = g.pageHeight + g.gap;
  const page = Math.max(0, Math.floor(top / stride));
  if (top <= page * stride + g.marginTop + 1) return 0;
  return (page + 1) * stride + g.marginTop - top;
}

/** Number of sheets needed for content whose lowest edge is at `contentBottom`. */
export function countPages(contentBottom: number, g: PageGeometry): number {
  const stride = g.pageHeight + g.gap;
  return Math.max(1, Math.ceil((contentBottom - FIT_TOLERANCE + g.gap) / stride));
}

/**
 * Moves every `[data-pb]` block that would cross a page edge to the next page and
 * returns the page count. A `[data-pb-break]` section always starts on a new page. A `data-pb="keep"` block stays with the block after it
 * when both sit in the same `[data-pb-scope]`. Safe to run repeatedly.
 */
export function paginate(root: HTMLElement, g: PageGeometry): number {
  root.querySelectorAll<HTMLElement>(`[${PUSH_ATTR}]`).forEach((el) => {
    el.removeAttribute(PUSH_ATTR);
    el.style.removeProperty(PUSH_VAR);
  });

  const rootRect = root.getBoundingClientRect();
  if (rootRect.width <= 0) return 1;
  // The sheet is drawn zoomed; its own CSS width is the unzoomed one.
  const cssWidth = parseFloat(getComputedStyle(root).width) || rootRect.width;
  const scale = cssWidth > 0 ? rootRect.width / cssWidth : 1;
  const measure = (el: HTMLElement) => {
    const rootTop = root.getBoundingClientRect().top;
    const r = el.getBoundingClientRect();
    return { top: (r.top - rootTop) / scale, bottom: (r.bottom - rootTop) / scale };
  };

  const units = Array.from(root.querySelectorAll<HTMLElement>("[data-pb]"));
  const usable = g.pageHeight - g.marginTop - g.marginBottom;

  const extentBottom = (index: number): number => {
    const el = units[index];
    if (!el) return 0;
    const own = measure(el).bottom;
    if (el.getAttribute("data-pb") !== "keep") return own;
    const next = units[index + 1];
    const scope = el.closest("[data-pb-scope]");
    if (!next || !scope || !scope.contains(next)) return own;
    const nextBottom = extentBottom(index + 1);
    return el.contains(next) ? nextBottom : Math.max(own, nextBottom);
  };

  // The first block inside a `[data-pb-break]` section opens a new page.
  const brokenSections = new Set<Element>();
  const opensNewPage = (el: HTMLElement): boolean => {
    const section = el.closest("[data-pb-break]");
    if (!section || brokenSections.has(section)) return false;
    brokenSections.add(section);
    return true;
  };

  let contentBottom = 0;
  units.forEach((el, index) => {
    const own = measure(el);
    if (own.bottom - own.top <= 0) return;
    let bottom = extentBottom(index);
    if (bottom - own.top > usable) bottom = own.bottom;
    const forced = opensNewPage(el) ? computeBreakPush(own.top, g) : 0;
    const push = forced > 0 ? forced : computePush(own.top, bottom, g);
    if (push > 0) {
      const base = parseFloat(getComputedStyle(el).marginTop) || 0;
      const target = own.top + push;
      let amount = push;
      // Collapsing margins can swallow part of the push, so correct after measuring.
      for (let attempt = 0; attempt < 3; attempt += 1) {
        el.setAttribute(PUSH_ATTR, "");
        el.style.setProperty(
          PUSH_VAR,
          `calc(${(base + amount - g.gap).toFixed(2)}px + var(--pb-gap, 0px))`,
        );
        const off = target - measure(el).top;
        if (Math.abs(off) < 0.25) break;
        amount += off;
      }
    }
    contentBottom = Math.max(contentBottom, measure(el).bottom);
  });

  return countPages(contentBottom, g);
}

/**
 * Keeps the sheet paginated when geometry or `layoutKey` changes and after fonts or images load.
 * Pass the rendered content object (e.g. `resume`) as `layoutKey` so unrelated parent re-renders
 * don't re-run full DOM pagination on every render.
 */
const RESIZE_DEBOUNCE_MS = 80;

export function usePagedLayout(
  ref: RefObject<HTMLElement | null>,
  geometry: PageGeometry,
  layoutKey?: unknown,
  zoom?: number,
): number {
  const [pages, setPages] = useState(1);
  const isPaginatingRef = useRef(false);
  const run = () => {
    const root = ref.current;
    if (!root) return;
    isPaginatingRef.current = true;
    try {
      const next = paginate(root, geometry);
      setPages((current) => (current === next ? current : next));
    } finally {
      isPaginatingRef.current = false;
    }
  };
  const runRef = useRef(run);
  runRef.current = run;

  const rafIdRef = useRef<number | null>(null);
  const scheduleRun = useRef(() => {
    if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      runRef.current();
      return;
    }
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
    }
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      runRef.current();
    });
  }).current;

  const { pageHeight, gap, marginTop, marginBottom } = geometry;

  useLayoutEffect(() => {
    scheduleRun();
    return () => {
      if (rafIdRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [pageHeight, gap, marginTop, marginBottom, layoutKey, zoom, scheduleRun]);

  // Fonts and images change block sizes without a render, so watch the sheet and its blocks.
  const observerRef = useRef<ResizeObserver | null>(null);
  const observedRef = useRef(new WeakSet<Element>());
  useEffect(() => {
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const debouncedSchedule = () => {
      if (isPaginatingRef.current) return;
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        scheduleRun();
      }, RESIZE_DEBOUNCE_MS);
    };
    const observer = new ResizeObserver(debouncedSchedule);
    observerRef.current = observer;
    observedRef.current = new WeakSet<Element>();
    const rerun = () => scheduleRun();
    document.fonts?.addEventListener("loadingdone", rerun);
    return () => {
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      if (rafIdRef.current !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      observer.disconnect();
      observerRef.current = null;
      document.fonts?.removeEventListener("loadingdone", rerun);
    };
  }, [scheduleRun]);

  useEffect(() => {
    const observer = observerRef.current;
    const root = ref.current;
    if (!observer || !root) return;
    if (!observedRef.current.has(root)) {
      observedRef.current.add(root);
      observer.observe(root);
    }
    root.querySelectorAll("[data-pb]").forEach((el) => {
      if (observedRef.current.has(el)) return;
      observedRef.current.add(el);
      observer.observe(el);
    });
  }, [ref, pageHeight, gap, marginTop, marginBottom, layoutKey, zoom]);

  return pages;
}
