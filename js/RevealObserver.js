// Scroll reveals for the whole site.
//
// Mark-up:
//   data-reveal-group  — a container whose items reveal together, staggered in DOM order
//   data-reveal-item   — an element to reveal (inside a group, or on its own)
//
// The motion itself is CSS (css/globals.css): opacity + 16px rise, transitions only (off the main thread,
// interruptible). Nothing is hidden until this runs (html.reveal-ready), so content is never stuck invisible if
// JavaScript fails; reduced motion skips hiding entirely.
//
// A MutationObserver re-scans whenever content is added to the page, and registers only targets it hasn't seen.
(() => {
  "use strict";

  function start() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const root = document.documentElement;
    const itemsOf = new Map();
    const seen = new WeakSet();

    const reveal = (target) => itemsOf.get(target)?.forEach((el) => (el.dataset.revealed = ""));

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          reveal(e.target);
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -12% 0px" }
    );

    const scan = () => {
      const fresh = [];
      document.querySelectorAll("[data-reveal-group]").forEach((g) => {
        if (seen.has(g)) return;
        seen.add(g);
        const items = Array.from(g.querySelectorAll("[data-reveal-item]"));
        // Stagger index, capped so long groups don't trail on (70ms × 8 max).
        items.forEach((el, i) => el.style.setProperty("--reveal-i", String(Math.min(i, 8))));
        itemsOf.set(g, items);
        fresh.push(g);
      });
      document.querySelectorAll("[data-reveal-item]").forEach((el) => {
        if (seen.has(el) || el.closest("[data-reveal-group]")) return;
        seen.add(el);
        itemsOf.set(el, [el]);
        fresh.push(el);
      });
      if (!fresh.length) return;

      // Anything already scrolled past (e.g. reload mid-page) shows immediately, without animating.
      root.classList.add("reveal-instant");
      fresh.forEach((t) => {
        if (t.getBoundingClientRect().bottom < 0) reveal(t);
        else io.observe(t);
      });
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("reveal-instant")));
    };

    scan();
    root.classList.add("reveal-ready");

    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        scan();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  start();
})();
