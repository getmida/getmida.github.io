// The "calls by loan bucket" diagram on the Voice by Mida page (css/sections/voicebymida/VoiceLoanBuckets.css):
// loan buckets → the Voice by Mida node → calls by loan bucket → outcomes recorded.
//
// Wide layout (from 1280): the diagram keeps its 1240×440 geometry and is scaled down to fit its column. This
// script measures the column and sets --k (the scale, 1 at most) on the wrapper; the stacked layout below 1280
// ignores --k.
// The live call's path (the one pink connector) draws left to right once, when the diagram is well into view:
// the wrapper gets data-draw="ready" (path hidden) when this script runs and data-draw="play" the first time 45%
// of it is on screen; the motion itself is a CSS transition. With reduced motion or without JavaScript the path is
// simply there.
(() => {
  "use strict";

  const DIAGRAM_W = 1240;

  const wrap = document.querySelector(".VoiceLoanBuckets_wrap");
  if (!wrap) return;

  // Scale the 1240-wide diagram to the column (wide layout only; the stacked layout ignores --k).
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(([entry]) => {
      wrap.style.setProperty("--k", String(Math.min(1, entry.contentRect.width / DIAGRAM_W)));
    });
    ro.observe(wrap);
  }

  // The live call's path draws in once, when the diagram is well into view. Hidden only once JS has run.
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  wrap.dataset.draw = "ready";
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting) {
        wrap.dataset.draw = "play";
        io.disconnect();
      }
    },
    { threshold: 0.45 }
  );
  io.observe(wrap);
})();
