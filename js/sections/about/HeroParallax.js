// The About hero's photo cards drift with scroll at their own speeds (data-speed, a fraction of the scroll: 4–12%).
// Desktop only (≥1024, where the cards float on the grid) and only while motion is allowed; otherwise they stay as
// drawn. transform is written per card (no inherited custom property), once per frame.
(() => {
  "use strict";

  for (const root of document.querySelectorAll("[data-hero-parallax]")) {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-width: 1024px)");
    const cards = Array.from(root.querySelectorAll("[data-speed]"));
    let frame = 0;

    const apply = () => {
      frame = 0;
      const y = Math.min(window.scrollY, 1200); // past the hero nothing is visible to move
      for (const el of cards) el.style.transform = `translate3d(0, ${(-y * Number(el.dataset.speed)).toFixed(1)}px, 0)`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const sync = () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (motion.matches) {
        window.addEventListener("scroll", onScroll, { passive: true });
        apply();
      } else {
        for (const el of cards) el.style.transform = "";
      }
    };

    sync();
    motion.addEventListener("change", sync);
  }
})();
