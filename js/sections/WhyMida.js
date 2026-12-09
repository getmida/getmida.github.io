// "Why Mida" on the home page (css/sections/WhyMida.css).
// Desktop: text blocks scroll on the left; one sticky panel on the right holds all three illustrations layered and
// cross-dissolves (with its background colour) as each block reaches the middle of the viewport. One pinned pill
// fills its dots 1 → 2 → 3, and each text block fades in as it rises to its rest spot and out as it leaves.
// Mobile / reduced motion: each illustration sits with its own text block, static (CSS only; nothing runs here).
// Uses GSAP and ScrollTrigger, loaded by the page before this script (js/vendor).
(() => {
  "use strict";

  const { gsap, ScrollTrigger } = window;

  /* Panel background per step. Build note: pink-600 → navy → pink-300; the Figma frame renders
     panel 3 white (light-grey map dots on white), so the frame is followed here. */
  const PANEL_BG = ["#d10c76", "#002343", "#ffffff"];

  function start(root) {
    gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const panel = root.querySelector("[data-panel]");
        const layers = gsap.utils.toArray("[data-layer]", root);
        const blocks = gsap.utils.toArray("[data-reason]", root);
        const pill = root.querySelector("[data-sticky-pill]");
        let current = 0;

        // Directional crossfade: the illustrations travel the same way as the scrolling text.
        // Scrolling down, the incoming one rises into place from below while the outgoing one drifts up and
        // out; scrolling up, the reverse. Same 0.6s strong ease-out; a 2px blur on the outgoing layer only.
        const DRIFT = 24;
        const EASE = "power3.out";
        const DUR = 0.6;

        const show = (i) => {
          if (i === current) return;
          const dir = i > current ? 1 : -1; // 1 = moving forward (scrolling down)
          current = i;
          pill.dataset.step = String(i + 1); // one pinned pill: fill dots 1 → 2 → 3

          layers.forEach((layer, j) => {
            if (j === i) {
              // Incoming. If it's fully hidden, start it offset on the side it comes from; if it's mid-exit
              // (fast scroll back), take over from wherever it is — never snap.
              const hidden = gsap.getProperty(layer, "autoAlpha") < 0.01;
              if (hidden) gsap.set(layer, { y: DRIFT * dir, filter: "blur(0px)" });
              gsap.to(layer, { autoAlpha: 1, y: 0, filter: "blur(0px)", duration: DUR, ease: EASE, overwrite: true });
            } else if (gsap.getProperty(layer, "autoAlpha") > 0) {
              // Outgoing (or any layer still partly visible): drift out the way the text is going.
              gsap.to(layer, {
                autoAlpha: 0,
                y: -DRIFT * dir,
                filter: "blur(2px)",
                duration: DUR,
                ease: EASE,
                overwrite: true,
              });
            }
          });
          gsap.to(panel, { backgroundColor: PANEL_BG[i], duration: DUR, ease: EASE, overwrite: true });
        };

        // Geometry (re-measured on refresh): H = block height, P = panel height, T = panel's pinned top,
        // pad = space above the panel inside a block. A block's text "rests" with its title at T + 72
        // (just under the pinned pill) when the block's top + pad reaches T.
        const geo = () => {
          const H = blocks[0].offsetHeight;
          const P = panel.offsetHeight;
          const T = window.innerHeight / 2 - P / 2;
          return { H, P, T, pad: (H - P) / 2, rest: T + 72 };
        };
        // Text visibility along the title's position (px from the viewport top), relative to its rest spot:
        //   fade in  from rest + (H − 134)  — i.e. exactly as the previous text finishes fading, so there's no blank gap
        //            to rest + 0.25H · hold → rest − 24 · fade out → rest − 134 (passing under the pill)
        const HOLD_PAST = 24;
        const FADE_OUT = 110;
        const IN_TO = 0.25;
        const inFrom = (H) => H - HOLD_PAST - FADE_OUT;

        // Trigger points are given as scroll positions worked out here, not as "top 450px"-style strings. A string is
        // resolved by ScrollTrigger jumping the page to the top while it measures, and on a reload part-way down the
        // browser can still be restoring the old position then: every point came out off by that much and the
        // section stopped responding. Same points, measured from the element's place on the page.
        const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;
        const pageBottom = (el) => el.getBoundingClientRect().bottom + window.scrollY;

        blocks.forEach((block, i) => {
          const text = block.querySelector("[data-reason-text]");
          const first = i === 0;
          const last = i === blocks.length - 1;

          // Illustration + pill switch when this block's rest line passes halfway through the handover.
          ScrollTrigger.create({
            trigger: block,
            start: () => {
              const g = geo();
              return pageTop(block) + g.pad - (g.T + g.H / 2); // block top + pad at T + H/2
            },
            end: () => {
              const g = geo();
              return pageBottom(block) + g.pad - (g.T + g.H / 2); // block bottom + pad at T + H/2
            },
            invalidateOnRefresh: true,
            onToggle: (self) => self.isActive && show(i),
            onLeaveBack: () => first && show(0),
          });

          // Text: fades in as it rises to its rest spot (not block 1 — it arrives with the section), and fades out
          // as it scrolls up under the pill (not block 3 — the panel releases there and everything leaves together).
          if (first && last) return;
          const g0 = geo();
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: text,
              start: () => {
                const g = geo();
                return pageTop(text) - (first ? g.rest : g.rest + inFrom(g.H));
              },
              end: () => {
                const g = geo();
                return pageTop(text) - (last ? g.rest + g.H * IN_TO : g.rest - HOLD_PAST - FADE_OUT);
              },
              scrub: true,
              invalidateOnRefresh: true,
            },
          });
          // Durations are px of scroll, so the timeline maps 1:1 onto the trigger range.
          if (!first) {
            tl.fromTo(text, { opacity: 0 }, { opacity: 1, ease: "none", duration: inFrom(g0.H) - g0.H * IN_TO });
          }
          if (!last) {
            tl.to(text, { opacity: 1, duration: (first ? 0 : g0.H * IN_TO) + HOLD_PAST }); // hold
            tl.to(text, { opacity: 0, ease: "none", duration: FADE_OUT });
          }
        });
      });
    }, root);
  }

  const section = document.querySelector(".WhyMida_section");
  if (section) {
    gsap.registerPlugin(ScrollTrigger);
    start(section);
  }
})();
