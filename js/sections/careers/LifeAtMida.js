// Life at Mida (careers page): the row of team photos drifts left in a seamless loop. The drift is CSS
// (css/sections/careers/LifeAtMida.css, a transform animation over exactly one set of photos), and so is pausing on
// hover. This script pauses the drift while the row is off-screen: data-paused="true" | "false" on the row.
// Reduced motion: no drift; a static row that can be scrolled sideways (CSS only).
(() => {
  "use strict";

  for (const row of document.querySelectorAll(".LifeAtMida_row")) {
    let offscreen = true; // as served

    const render = () => row.setAttribute("data-paused", offscreen ? "true" : "false");

    if (!("IntersectionObserver" in window)) {
      // Nothing to tell us when the row is seen: let it drift.
      offscreen = false;
      render();
      continue;
    }

    const io = new IntersectionObserver(([entry]) => {
      offscreen = !entry.isIntersecting;
      render();
    });
    io.observe(row);
  }
})();
