// Stacking cards for "Our other solutions" on the home page (the [data-stacked-panels] container).
// Pinning is plain CSS `position: sticky` (each panel sticks a little lower than the one before, so covered panels
// peek out as a staircase — see css/sections/OtherSolutions.css). This script lines the panels' bottom edges up so
// the stack lets go all at once, and GSAP scrubs the depth effect: as panel j slides up to its resting spot, every
// panel beneath it scales down one more step (origin: top centre).
(() => {
  "use strict";

  const { gsap, ScrollTrigger } = window;

  /** How much each covered panel shrinks per panel stacked on top of it. */
  const STEP = 0.05;

  function stackPanels(container) {
    gsap.context(() => {
      const mm = gsap.matchMedia();

      // Release the stack all at once. A sticky panel lets go when the container's bottom reaches its own
      // bottom edge (margin box). Panels differ in height, so Voice by Mida (96 + 760 = 856) would let go ~120px
      // before Tyche (128 + 607 = 735) and slide away on its own. Give each shorter panel an invisible
      // margin-bottom so every bottom edge lines up, and cancel it with a matching negative margin-top on the
      // next panel so the visible spacing doesn't change. Applies whenever panels are sticky (motion or not).
      mm.add("(min-width: 1024px) and (min-height: 720px)", () => {
        const panels = gsap.utils.toArray(container.children);
        const BOTTOM_GAP = 24;
        const clear = () => panels.forEach((p) => (p.style.marginTop = p.style.marginBottom = p.style.top = ""));
        const equalise = () => {
          clear();
          // A panel taller than the space below its pin line (Voice by Mida shows its whole call card) would pin
          // with its bottom off-screen and get covered before it's ever fully seen. Pin it bottom-aligned
          // instead: it scrolls until its bottom is 24px above the viewport edge, then sticks.
          const STEP_PX = 16; // minimum staircase step between visible pinned tops
          let prevTop = -Infinity;
          panels.forEach((p) => {
            let top = parseFloat(getComputedStyle(p).top) || 0;
            const fit = window.innerHeight - BOTTOM_GAP - p.offsetHeight;
            if (top > fit) top = fit;
            // Keep the staircase: on short screens several panels get pulled up, and a later card must never
            // pin above an earlier one's visible strip (only matters if that strip is actually on screen).
            if (prevTop >= 0) top = Math.max(top, prevTop + STEP_PX);
            p.style.top = `${Math.round(top)}px`;
            prevTop = top;
          });
          const bottom = (p) => (parseFloat(getComputedStyle(p).top) || 0) + p.offsetHeight;
          const maxBottom = Math.max(...panels.map(bottom));
          panels.forEach((p, i) => {
            const extra = Math.round(maxBottom - bottom(p));
            if (!extra) return;
            p.style.marginBottom = `${extra}px`;
            if (i < panels.length - 1) panels[i + 1].style.marginTop = `${-extra}px`;
          });
        };
        equalise();
        window.addEventListener("resize", equalise);
        return () => {
          window.removeEventListener("resize", equalise);
          clear();
        };
      });

      // Same conditions as the sticky CSS; no depth scaling for reduced motion (panels still stack).
      mm.add("(min-width: 1024px) and (min-height: 720px) and (prefers-reduced-motion: no-preference)", () => {
        const panels = gsap.utils.toArray(container.children);
        gsap.set(panels, { transformOrigin: "50% 0%" });

        // Sticky elements report their *stuck* position, so measure each panel's natural (in-flow)
        // document position from the non-sticky container instead. offsetTop/offsetHeight ignore transforms.
        const flowTop = (j) => {
          const containerTop = container.getBoundingClientRect().top + window.scrollY;
          const paddingTop = parseFloat(getComputedStyle(container).paddingTop) || 0;
          const gap = parseFloat(getComputedStyle(container).rowGap) || 0;
          let y = containerTop + paddingTop;
          for (let i = 0; i < j; i++) y += panels[i].offsetHeight + gap;
          return y;
        };

        const restTop = (el) => parseFloat(getComputedStyle(el).top) || 0;
        const RADIUS = 32;
        const inset = (px) => `inset(0px 0px ${px}px 0px round ${RADIUS}px)`;

        // Panels differ in height (Voice by Mida is tallest), so a covered panel could poke out *below*
        // the card on top. Clip its bottom (in its own unscaled px) to the top card's bottom edge.
        const clipFor = (k, top) => {
          if (top <= k) return 0;
          const scale = 1 - STEP * (top - k);
          // Use the covering card at its *smallest* (it shrinks too as later cards arrive);
          // over-clipping is invisible because that strip is behind the covering card anyway.
          const topMinScale = 1 - STEP * (panels.length - 1 - top);
          const topBottom = restTop(panels[top]) + panels[top].offsetHeight * topMinScale;
          const kBottom = restTop(panels[k]) + panels[k].offsetHeight * scale;
          return Math.max(0, (kBottom - topBottom) / scale);
        };

        panels.forEach((incoming, j) => {
          if (j === 0) return;
          const below = panels.slice(0, j);

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: container,
              start: () => flowTop(j) - window.innerHeight, // incoming panel enters the viewport
              end: () => flowTop(j) - restTop(incoming), // …and reaches its sticky position
              scrub: true,
              invalidateOnRefresh: true,
            },
          });

          below.forEach((panel, k) => {
            const depthBefore = j - 1 - k;
            tl.fromTo(
              panel,
              { scale: 1 - STEP * depthBefore },
              { scale: 1 - STEP * (depthBefore + 1), duration: 1, ease: "none", immediateRender: false },
              0
            );

            // Tightening the clip can track the scroll; relaxing it must wait until the incoming
            // card has fully landed, or a sliver of this panel shows in the gap below it.
            const tightens = clipFor(k, j) >= clipFor(k, j - 1);
            if (tightens) {
              tl.fromTo(
                panel,
                { clipPath: () => inset(clipFor(k, j - 1)) },
                { clipPath: () => inset(clipFor(k, j)), duration: 1, ease: "none", immediateRender: false },
                0
              );
            } else {
              tl.set(panel, { clipPath: () => inset(clipFor(k, j)) }, 1);
            }
          });
        });
      });
    }, container);
  }

  const containers = document.querySelectorAll("[data-stacked-panels]");
  if (containers.length) {
    gsap.registerPlugin(ScrollTrigger);
    containers.forEach(stackPanels);
  }
})();
