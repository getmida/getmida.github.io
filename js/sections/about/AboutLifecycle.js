// "Designed in from day one" (About page): the lending lifecycle as a semicircle with five stages. The pink progress
// arc is drawn with scroll and the stage nodes switch as it reaches them: each stage is "passed", "current" or
// "upcoming" ([data-stage]), and the CSS draws the nodes (and, below 1024, the rail) from that. Without JavaScript or
// with reduced motion: the full arc, all nodes passed.
(() => {
  "use strict";

  for (const section of document.querySelectorAll(".AboutLifecycle_section")) {
    const arc = section.querySelector(".AboutLifecycle_arcProgress");
    if (!arc) continue;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const items = Array.from(section.querySelectorAll("[data-stage]"));
    const svg = section.querySelector("svg");
    const list = section.querySelector("ol");
    let frame = 0;

    const update = () => {
      frame = 0;
      // The arc's box (y 320–820 of the 1060 stage), or the list where the arc is hidden (below 1024).
      let top;
      let height;
      const b = svg.getBoundingClientRect();
      if (b.height > 0) {
        const s = b.height / 1060;
        top = b.top + 320 * s;
        height = 500 * s;
      } else {
        const l = list.getBoundingClientRect();
        top = l.top;
        height = l.height;
      }
      // 0 when the arc's top reaches 80% of the viewport, 1 when its baseline reaches 55%.
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.8 - top) / (height + vh * 0.25)));
      // The progress path has pathLength 1, so its dash offset is 1 − progress.
      arc.style.strokeDashoffset = String(1 - p);
      let current = -1;
      items.forEach((_, i) => {
        if (p >= i / 4 - 0.001) current = i;
      });
      items.forEach((el, i) => {
        el.dataset.stage = i < current ? "passed" : i === current ? "current" : "upcoming";
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const start = () => {
      section.setAttribute("data-live", "");
      update();
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      section.removeAttribute("data-live");
      arc.style.strokeDashoffset = "";
      items.forEach((el) => (el.dataset.stage = "passed"));
    };
    const sync = () => (motion.matches ? start() : stop());

    sync();
    motion.addEventListener("change", sync);
  }
})();
