// A [data-play] element flips from "0" to "1" the first time enough of it is in view, then stops watching.
// CSS drives the motion off that attribute: pre-states live under `.js [data-play="0"]` inside
// `prefers-reduced-motion: no-preference`, so without JavaScript or with reduced motion the final state shows as drawn.
//
// How much must be in view: data-play-threshold (a fraction, 0–1); 0.4 when the attribute is absent.
(() => {
  "use strict";

  for (const el of document.querySelectorAll("[data-play]")) {
    if (!("IntersectionObserver" in window)) {
      el.dataset.play = "1";
      continue;
    }
    const threshold = el.dataset.playThreshold ? Number(el.dataset.playThreshold) : 0.4;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.dataset.play = "1";
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
  }
})();
