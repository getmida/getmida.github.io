// MidaOne "How the capabilities work together": one loan's journey through five stages.
// Desktop (1024 and wider): the section pins under the header + sub-nav while you scroll through it. The active
// stage follows scroll: it expands on the left (description + links to its capability sections), and on the right
// the matching event of the loan record is highlighted and the timeline line fills to it (--active on the section).
// Clicking a stage scrolls to the point where it becomes active.
// Below 1024: no pinning; each stage is a card with its record event inline, and its title is a heading instead of
// a button. Layout and motion are in css/sections/midaone/HowItWorks.css.
(() => {
  "use strict";

  const { h } = Mida;

  const section = document.querySelector(".HowItWorks_section");
  if (!section) return;
  const sticky = section.querySelector(".HowItWorks_sticky");
  const events = Array.from(section.querySelectorAll(".HowItWorks_event"));
  const stages = Array.from(section.querySelectorAll(".HowItWorks_stage"), (item, i) => {
    const title = item.querySelector(".HowItWorks_stageTitle");
    title.addEventListener("click", () => goTo(i));
    return { item, title, name: title.textContent.trim(), capLinks: item.querySelectorAll(".HowItWorks_capLink") };
  });

  const STEP_VH = 0.45;
  const STEP_MAX_PX = 420;

  let active = 0;
  let pinned = true; // desktop layout (matches the page as written)

  // One "step" of scroll per stage: 45vh capped at 420px, matching --step in HowItWorks.css.
  const stepPx = () => Math.min(window.innerHeight * STEP_VH, STEP_MAX_PX);

  /** A stage's title: a button that scrolls to the stage while the section pins, otherwise a heading. */
  const titleElement = (i) => {
    if (!pinned) return h("h3", { class: "HowItWorks_stageTitle" }, stages[i].name);
    const button = h("button", { type: "button", class: "HowItWorks_stageTitle" }, stages[i].name);
    button.addEventListener("click", () => goTo(i));
    return button;
  };

  const render = () => {
    section.style.setProperty("--active", String(active));
    stages.forEach((stage, i) => {
      stage.item.setAttribute("data-state", i === active ? "active" : i < active ? "done" : "next");
      if (pinned && i === active) stage.item.setAttribute("aria-current", "step");
      else stage.item.removeAttribute("aria-current");
      if ((stage.title.localName === "button") !== pinned) {
        const title = titleElement(i);
        stage.title.replaceWith(title);
        stage.title = title;
      }
      for (const link of stage.capLinks) {
        if (pinned && i !== active) link.setAttribute("tabindex", "-1");
        else link.removeAttribute("tabindex");
      }
      events[i].setAttribute("data-state", i === active ? "active" : "done");
    });
  };

  // Scroll-spy: the active stage follows how far the pinned section has been scrolled through.
  let frame = 0;
  const update = () => {
    frame = 0;
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const p = (top - section.getBoundingClientRect().top) / stepPx();
    const next = Math.max(0, Math.min(stages.length - 1, Math.floor(p + 0.5)));
    if (next === active) return;
    active = next;
    render();
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const follow = () => {
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  };
  const unfollow = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
  };

  // Click a stage: scroll to the point where it becomes active.
  function goTo(i) {
    const top = parseFloat(getComputedStyle(sticky).top) || 0;
    const y = section.getBoundingClientRect().top + window.scrollY - top + i * stepPx() + 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
  }

  // The page is written pinned, so the active stage is read from the scroll position once on any screen; below
  // 1024 it then stays as it was read. Pinning again later shows that stage first, then follows scroll.
  const mq = window.matchMedia("(min-width: 1024px)");
  const onMq = () => {
    if (mq.matches === pinned) return;
    pinned = mq.matches;
    render();
    if (pinned) follow();
    else unfollow();
  };
  const start = () => {
    follow();
    onMq();
    mq.addEventListener("change", onMq);
  };

  // That first reading is taken once the page is set up, in a task of its own after DOMContentLoaded: by then the
  // browser has made its own jump to the address’s #fragment (midaone.html#faqs), so a phone that opens the page
  // below this section shows the last stage, as it does further up the page the first. A message channel gives
  // that task at once (a timer would wait for the clock).
  const pageSetUp = new MessageChannel();
  pageSetUp.port1.onmessage = start;
  document.addEventListener("DOMContentLoaded", () => pageSetUp.port2.postMessage(null), { once: true });
})();
