// The MidaOne sub-nav: the bar of section links that sticks under the header (it moves up to the top of the window
// while the header is tucked away: <html data-header-hidden>, see js/Header.js and css/sections/midaone/SubNav.css).
// Scroll-spy gives the link of the section being read the pink pill and aria-current. Where the links do not fit
// (phones, tablets, narrow desktops) the row scrolls sideways and keeps the current link in view.
(() => {
  "use strict";

  const list = document.querySelector(".SubNav_subnav .SubNav_links");
  if (!list) return;
  const links = Array.from(list.querySelectorAll(".SubNav_link"));
  // The sections in the bar, in page order: each link carries its section's id (data-id).
  const tracked = links.map((link) => link.dataset.id);

  let active = null; // id of the current section; null above Overview (the hero)

  const render = () => {
    for (const link of links) {
      const current = link.dataset.id === active;
      link.classList.toggle("SubNav_current", current);
      if (current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  };

  // Keep the current link in view (horizontal scroll of the row only, never the page).
  const showCurrent = () => {
    const link = list.querySelector(`[data-id="${active}"]`);
    if (!link || list.scrollWidth <= list.clientWidth) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollTo({
      left: link.offsetLeft - (list.clientWidth - link.offsetWidth) / 2,
      behavior: reduce ? "auto" : "smooth",
    });
  };

  // Scroll-spy: the current section is the last tracked one whose top has passed a reading line halfway down the
  // window (never above the header + bar). A section that isn't in the bar keeps the one before it lit, so
  // Configuration and integrations reads as part of How it works. Above Overview (the hero) nothing is lit.
  // The bar itself leaves with the end of the FAQs: its sticky scope ([data-subnav-scope]) stops before the final CTA.
  let frame = 0;
  const update = () => {
    frame = 0;
    const line = Math.max(window.innerHeight * 0.5, 180);
    let next = null;
    for (const id of tracked) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= line) next = id;
    }
    if (next === active) return;
    active = next;
    render();
    showCurrent();
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const start = () => {
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  };

  // The first reading is taken once the page is set up, in a task of its own after DOMContentLoaded: by then the
  // browser has made its own jump to the address's #fragment (midaone.html#faqs), so the bar starts on the section
  // the page opens at. A message channel gives that task at once (a timer would wait for the clock).
  const pageSetUp = new MessageChannel();
  pageSetUp.port1.onmessage = start;
  document.addEventListener("DOMContentLoaded", () => pageSetUp.port2.postMessage(null), { once: true });
})();
