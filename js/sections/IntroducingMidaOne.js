// Home page, "Introducing MidaOne": the MidaOne showreel and the Pause / Play control under it.
//
// The film (45 s, silent, looping) starts on its own when the visitor scrolls to it: it plays while at least half of it
// is in view (or it fills half the screen, for a film taller than a small screen) and pauses when scrolled away. If
// the browser refuses to start it on its own, it starts on the visitor's first click, tap or key press.
// The control is a real button, so it works from the keyboard (WCAG 2.2.2). Its label names what a press will do
// ("Pause" / "Play") and aria-pressed says whether the visitor has paused the film.
// Reduced motion: no autoplay — the poster shows and the control reads "Play".
// The showreel has no sound track yet, so there is no sound toggle: a toggle that changes nothing would mislead.
(() => {
  "use strict";

  const { h, svg, url } = Mida;

  const pauseIcon = () => h("img", { src: url("/icons/pause-white.svg"), alt: "", width: "16", height: "16" });
  const playIcon = () =>
    svg(
      "svg",
      { width: "16", height: "16", viewBox: "0 0 16 16", "aria-hidden": "true" },
      svg("path", { d: "M5 3.5v9l7-4.5z", fill: "currentColor" })
    );

  for (const section of document.querySelectorAll(".IntroducingMidaOne_section")) {
    const video = section.querySelector(".IntroducingMidaOne_video");
    const control = section.querySelector(".IntroducingMidaOne_control");
    if (!video || !control) continue;
    // The control holds an icon, the word "Pause" or "Play" (a text node), and " video" for screen readers.
    const label = Array.from(control.childNodes).find((n) => n.nodeType === Node.TEXT_NODE && n.data.trim());
    // The page is indented, so that text node also holds the line breaks around the word. Swap the word only: the
    // control is a flex container, and without the white space after the word the indent that follows " video" would
    // be laid out as an empty flex item (one 8px gap wider).
    const setLabel = (word) => (label.data = label.data.replace(/\S+/, word));

    // State. `inView`: enough of the film is on screen. `userPaused`: the visitor (or reduced motion) has paused it.
    // `playing`: what the film was last told to do.
    let inView = false;
    let userPaused = false;
    let playing = false;

    const renderControl = () => {
      control.setAttribute("aria-pressed", String(userPaused));
      control.firstElementChild.replaceWith(userPaused ? playIcon() : pauseIcon());
      setLabel(userPaused ? "Play" : "Pause");
    };

    // The film plays while in view, unless the visitor has paused it. Acts only when that answer changes.
    const syncPlayback = () => {
      const shouldPlay = inView && !userPaused;
      if (shouldPlay === playing) return;
      playing = shouldPlay;
      if (playing) {
        if (video.preload !== "auto") video.preload = "auto";
        video.play().catch(startOnFirstGesture);
      } else {
        video.pause();
      }
    };

    // Autoplay refused (some browsers, battery savers): try again on the visitor's first gesture.
    const gestures = ["pointerdown", "keydown", "touchend"];
    const retry = () => {
      gestures.forEach((g) => window.removeEventListener(g, retry, true));
      if (playing) video.play().catch(() => setUserPaused(true));
    };
    function startOnFirstGesture() {
      gestures.forEach((g) => window.addEventListener(g, retry, { capture: true, passive: true }));
    }
    const setUserPaused = (value) => {
      if (value === userPaused) return;
      userPaused = value;
      renderControl();
      syncPlayback();
    };

    // Reduced motion: no autoplay — the poster shows and Pause becomes Play.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pauseIfReducedMotion = () => {
      if (reducedMotion.matches) setUserPaused(true);
    };
    pauseIfReducedMotion();
    reducedMotion.addEventListener("change", pauseIfReducedMotion);

    // Muted (there is no sound toggle); it starts once scrolled into view, unless reduced motion asked for the poster.
    video.muted = true;
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        ([e]) => {
          const screen = e.rootBounds ? e.rootBounds.height : window.innerHeight;
          inView = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= screen * 0.5);
          syncPlayback();
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] }
      );
      io.observe(video);
    } else {
      inView = true;
      syncPlayback();
    }

    control.addEventListener("click", () => setUserPaused(!userPaused));
  }
})();
