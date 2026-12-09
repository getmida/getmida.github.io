// "On this page". Desktop: a sticky list, 120 from the top, each item with a 2px left rule; the section being read
// is marked (pink-500 rule, ink Medium), updated on scroll (150ms). Below 1024: a 48px bordered button that opens
// the same list in place (180ms height + fade); choosing a section closes it. Without JavaScript the list is simply
// open (css/legal/LegalPage.css).
(() => {
  "use strict";

  for (const toc of document.querySelectorAll(".LegalPage_toc")) {
    const toggle = toc.querySelector(".LegalPage_tocToggle");
    const linkEls = Array.from(toc.querySelectorAll(".LegalPage_tocLink"));
    // The sections, in order: each link points at one (#id).
    const sections = linkEls.map((a) => ({ id: a.getAttribute("href").slice(1), link: a }));

    let current = sections[0]?.id;
    let open = false;

    const render = () => {
      if (open) toc.setAttribute("data-open", "true");
      else toc.removeAttribute("data-open");
      toggle?.setAttribute("aria-expanded", String(open));
      for (const s of sections) {
        if (s.id === current) s.link.setAttribute("aria-current", "location");
        else s.link.removeAttribute("aria-current");
      }
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let id = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 160) id = s.id;
      }
      if (atEnd) {
        // At the very end, the last section that has come into view.
        for (const s of sections) {
          const el = document.getElementById(s.id);
          if (el && el.getBoundingClientRect().top < window.innerHeight) id = s.id;
        }
      }
      current = id;
      render();
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    toggle?.addEventListener("click", () => {
      open = !open;
      render();
    });
    for (const s of sections) {
      s.link.addEventListener("click", () => {
        open = false;
        render();
      });
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  }
})();
