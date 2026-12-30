import { useEffect, useRef } from "react";

/** Reveal the active link without moving the document or stealing keyboard focus. */
export function useCurrentLink(destination: string | null | undefined) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const rail = ref.current;
    const link = rail?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!rail || !link) return;

    function reveal() {
      if (!rail || !link || rail.scrollWidth <= rail.clientWidth) return;
      const { left, right } = rail.getBoundingClientRect();
      const item = link.getBoundingClientRect();
      // Physical offsets handle both positive LTR and negative RTL scrollLeft.
      if (item.left < left) rail.scrollLeft += item.left - left - 8;
      else if (item.right > right) rail.scrollLeft += item.right - right + 8;
    }

    reveal();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reveal);
    observer.observe(rail);
    observer.observe(link);
    return () => observer.disconnect();
  }, [destination]);

  return ref;
}
