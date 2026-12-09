// A figure that counts up from 0 when its [data-play] stage starts playing ("0" → "1", see InViewPlay.js).
// The page shows the final value as written, without JavaScript and with reduced motion. Used inside aria-hidden
// visuals only.
// On the element: data-countup, data-value (the final number), and optionally data-suffix (appended as is, e.g. "%"),
// data-duration (ms, default 900) and data-delay (ms, default 0). Grouped with commas (1,084).
(() => {
  "use strict";

  for (const el of document.querySelectorAll("[data-countup]")) {
    const value = Number(el.dataset.value);
    const duration = el.dataset.duration ? Number(el.dataset.duration) : 900;
    const delay = el.dataset.delay ? Number(el.dataset.delay) : 0;
    const stage = el.closest("[data-play]");
    if (!stage || window.matchMedia("(prefers-reduced-motion: reduce)").matches) continue;
    if (stage.dataset.play === "1") continue; // already played (or in view on load): keep the final value

    // The number is the element's first text node; the suffix, if any, is a text node of its own after it.
    const number = Array.from(el.childNodes).find((n) => n.nodeType === Node.TEXT_NODE);
    if (!number) continue;
    const show = (n) => (number.data = n.toLocaleString("en-US"));

    show(0);
    const run = () => {
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
        show(Math.round(value * eased));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const mo = new MutationObserver(() => {
      if (stage.dataset.play !== "1") return;
      mo.disconnect();
      window.setTimeout(run, delay);
    });
    mo.observe(stage, { attributes: true, attributeFilter: ["data-play"] });
  }
})();
