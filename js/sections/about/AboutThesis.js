// The Mida thesis (About page): the row nearest the reading line (40% of the viewport) is in full ink and the others
// sit at neutral-400. This script only marks the list ([data-focus]) and the nearest row ([data-active]) as the
// visitor scrolls; the CSS eases the colour over 250ms. Without JavaScript or with reduced motion every row is in
// full ink.
(() => {
  "use strict";

  for (const list of document.querySelectorAll(".AboutThesis_rows")) {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const rows = Array.from(list.children);
    let frame = 0;
    let active = -1;

    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      let best = 0;
      let bestDist = Infinity;
      rows.forEach((row, i) => {
        const r = row.getBoundingClientRect();
        const d = line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      if (best === active) return;
      active = best;
      rows.forEach((row, i) => (i === best ? row.setAttribute("data-active", "") : row.removeAttribute("data-active")));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const start = () => {
      active = -1;
      list.setAttribute("data-focus", "");
      update();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      list.removeAttribute("data-focus");
      rows.forEach((row) => row.removeAttribute("data-active"));
    };
    const sync = () => (motion.matches ? start() : stop());

    sync();
    motion.addEventListener("change", sync);
  }
})();
