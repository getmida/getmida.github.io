// Customer logos (home page). The logos drift right to left in a seamless loop: the drift is CSS
// (css/sections/CustomerProof.css, a transform animation over exactly one set of logos), and so is pausing on hover
// and on keyboard focus. This script pauses the drift while the row is off-screen: data-paused="true" | "false" on
// the row. Reduced motion: no drift; a static row you can scroll sideways (CSS only).
(() => {
  "use strict";

  for (const viewport of document.querySelectorAll(".CustomerProof_viewport")) {
    if (!("IntersectionObserver" in window)) continue; // the row stays as served: paused

    let offscreen = true; // as served

    const render = () => viewport.setAttribute("data-paused", offscreen ? "true" : "false");

    const io = new IntersectionObserver(([entry]) => {
      offscreen = !entry.isIntersecting;
      render();
    });
    io.observe(viewport);
  }
})();
