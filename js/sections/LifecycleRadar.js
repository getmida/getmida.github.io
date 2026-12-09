// The rotating radar of the home page's lending lifecycle section (css/sections/LifecycleOverview.css).
// The whole radar (rings, shape, dots, cards) turns slowly; cards counter-rotate to stay upright.
// Only the card passing the active position is shown (9 o'clock on desktop, facing the text; 12 o'clock on mobile):
// it fades/scales in on approach and out on leaving, so stages appear 01 → 06 and loop. The radar turns
// anticlockwise so that 02 (60° clockwise of 01) is next to reach the active position.
// Paused off-screen; with reduced motion, CSS shows all six as a static list and nothing runs here.
// Uses GSAP and ScrollTrigger, loaded by the page before this script (js/vendor).
(() => {
  "use strict";

  const { gsap, ScrollTrigger } = window;

  const TURN = 30; // seconds per full revolution → a new stage every 5s (build note says 36s)
  // Slow-and-settle: each 60° step eases so a card slows as it passes the active spot (easier to read) and
  // moves faster between stages. Blend of linear + sine-in-out so it never fully stops: minimum speed ≈ 35%.
  const SETTLE = 0.65;
  const settle = (p) => (1 - SETTLE) * p + SETTLE * (0.5 - Math.cos(Math.PI * p) / 2);
  // Hierarchy: only the card at the active spot is at full strength; arriving/leaving cards cap at 60% / 95%.
  const FOCUS_RANGE = 30; // degrees over which a card gains full emphasis as it reaches the spot
  // Visibility window around the active position (degrees): fully shown within ±hold, fully faded by ±gone.
  // Cards are 60° apart, so gone > 30 means the next stage fades in while the previous one is still visible.
  const WINDOW = {
    // Desktop: the next stage starts to appear halfway through the previous stage's time on screen.
    // A stage is on screen across ±gone around the active spot, so its halfway point is the active spot itself.
    // Cards are 60° apart, so with gone = 60 the next card enters at the moment the previous one is centred.
    // Fully shown within ±12°, fading linearly out to ±60°; two cards are visible at a time, ~240px apart.
    desktop: { hold: 12, gone: 60 },
    // Mobile: the radar is small (cards only ~165px apart at the handover, but ~320px wide), so overlapping
    // would stack one card on the other. Hand over back-to-back instead: next fades in as the previous fades out.
    mobile: { hold: 22, gone: 30 },
  };
  // Must match --s / the initial rotation in css/sections/LifecycleOverview.css.
  const LAYOUT = {
    // Desktop: text left, radar right (cut by the right edge) → stages surface at 9 o'clock, facing the text.
    desktop: { scale: 0.9, active: -90 },
    // Mobile: text above, radar below (cut by the bottom) → stages surface at 12 o'clock.
    mobile: { scale: 0.62, active: 0 },
  };

  function spinRadar(root) {
    gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          const { scale: s, active } = ctx.conditions.mobile ? LAYOUT.mobile : LAYOUT.desktop;
          const { hold, gone } = ctx.conditions.mobile ? WINDOW.mobile : WINDOW.desktop;
          const group = root.querySelector("[data-radar-group]");
          const orbit = root.querySelector("[data-radar-orbit]");
          const cards = gsap.utils.toArray("[data-stage]", root);

          // Reset x/y explicitly: GSAP parses the cards' pre-JS CSS transform (translate(-50%,-50%) rotate scale)
          // and can keep part of the centring as a stray px offset (seen: −159px on one card), shifting it off its spot.
          gsap.set(cards, { x: 0, y: 0, xPercent: -50, yPercent: -50 });
          const setGroupRot = gsap.quickSetter([group, orbit], "rotation", "deg");
          const wrap = gsap.utils.wrap(-180, 180);
          const clamp = gsap.utils.clamp(0, 1);

          const render = (rot) => {
            setGroupRot(rot);
            cards.forEach((card, i) => {
              const d = Math.abs(wrap(i * 60 + rot - active)); // degrees from the active position
              // Visibility: linear in angle across the window (±gone), full within ±hold.
              const v = clamp((gone - d) / (gone - hold));
              // Emphasis: 1 at the active spot, 0 from ±FOCUS_RANGE out → arriving/leaving cards at 60% / 95%.
              const f = clamp(1 - d / FOCUS_RANGE);
              gsap.set(card, {
                rotation: -rot, // stay upright
                scale: (0.95 + 0.05 * f) / s, // true size even when the radar is scaled down
                opacity: v * (0.6 + 0.4 * f), // opacity only (not visibility) so all six stay readable by screen readers
              });
            });
          };

          // Start with Stage 01 at the active position, then turn anticlockwise so 02, 03… follow.
          // A linear "step" counter (0 → 6 per turn) drives it; each step is eased with `settle`, so the radar
          // slows as every stage reaches the spot.
          const state = { step: 0 };
          const update = () => {
            const whole = Math.floor(state.step);
            render(active - 60 * (whole + settle(state.step - whole)));
          };
          update();
          const spin = gsap.to(state, {
            step: 6,
            duration: TURN,
            ease: "none",
            repeat: -1,
            paused: true,
            onUpdate: update,
          });

          // Play only while on screen and not being looked at closely: pause on hover / keyboard focus
          // (WCAG 2.2.2 — moving content needs a way to stop). Ease the speed down/up instead of a hard stop.
          let onScreen = false;
          let held = false;
          const sync = () => {
            const run = onScreen && !held;
            if (run && spin.paused()) spin.play();
            gsap.to(spin, {
              timeScale: run ? 1 : 0,
              duration: 0.5,
              ease: "power2.out",
              overwrite: true,
              onComplete: () => {
                if (!run) spin.pause();
              },
            });
          };
          ScrollTrigger.create({
            trigger: root,
            // "top bottom" → "bottom top", as scroll positions (see WhyMida.js: strings come out wrong after a reload
            // part-way down the page).
            start: () => root.getBoundingClientRect().top + window.scrollY - window.innerHeight,
            end: () => root.getBoundingClientRect().bottom + window.scrollY,
            onToggle: (self) => {
              onScreen = self.isActive;
              sync();
            },
          });
          const pauseSpin = () => {
            held = true;
            sync();
          };
          const resumeSpin = () => {
            held = false;
            sync();
          };
          const resumeOnBlur = (e) => {
            if (!root.contains(e.relatedTarget)) resumeSpin();
          };
          root.addEventListener("pointerenter", pauseSpin);
          root.addEventListener("pointerleave", resumeSpin);
          root.addEventListener("focusin", pauseSpin);
          root.addEventListener("focusout", resumeOnBlur);
          return () => {
            root.removeEventListener("pointerenter", pauseSpin);
            root.removeEventListener("pointerleave", resumeSpin);
            root.removeEventListener("focusin", pauseSpin);
            root.removeEventListener("focusout", resumeOnBlur);
          };
        }
      );
    }, root);
  }

  // The radar itself is focusable (tabindex="0" in the page) so keyboard users can pause the rotation (focusin/out
  // above). Not the rotating list inside it, or the focus ring would spin with it.
  const radar = document.querySelector(".LifecycleOverview_stage");
  if (radar) {
    gsap.registerPlugin(ScrollTrigger);
    spinRadar(radar);
  }
})();
