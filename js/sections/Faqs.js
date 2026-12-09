// FAQ section: the "chat replies" pattern, shared by MidaOne, Voice by Mida, Collections and Recovery, so FAQs work
// the same way across the site.
//
// The questions stay in order; the open one turns into the dark question bubble in place and its answer replies
// under it from the right (styling and motion: css/sections/Faqs.css). One open at a time; the first is open by
// default. "Also asked" labels the other questions while the first one is open, and hides while another is.
// Accessibility: disclosure pattern — each question is a <button aria-expanded aria-controls> inside an <h3>; all
// answers stay in the page.
// Deep links: #faq-… opens the matching question and scrolls to it. Opening a question puts its #faq-… in the
// address bar; closing it takes the hash out again.
(() => {
  "use strict";

  for (const section of document.querySelectorAll(".Faqs_section")) {
    // The questions, in order. Each answer row carries the question's id (faq-…): the deep-link target.
    const items = Array.from(section.querySelectorAll(".Faqs_item"), (li) => {
      const answerRow = li.querySelector(".Faqs_answerRow");
      return { id: answerRow.id, li, question: li.querySelector(".Faqs_question"), answerRow };
    });
    const alsoAsked = section.querySelector(".Faqs_alsoAsked");

    let open = 0; // index of the open question, or null when none is

    const render = () => {
      items.forEach((item, i) => {
        const isOpen = open === i;
        if (isOpen) item.li.setAttribute("data-open", "true");
        else item.li.removeAttribute("data-open");
        item.question.setAttribute("aria-expanded", String(isOpen));
        item.answerRow.hidden = !isOpen;
      });
      // Hidden unless the first question is open.
      alsoAsked.hidden = open !== 0;
    };

    // Click: keep the clicked question where it was on screen while the one above collapses. The address comes
    // last: should the browser refuse to change it, the question has opened or closed all the same.
    const toggle = (i) => {
      const { id, li } = items[i];
      const top = li.getBoundingClientRect().top;
      open = open === i ? null : i;
      render();
      const delta = li.getBoundingClientRect().top - top;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
      history.replaceState(null, "", open === null ? window.location.pathname : `#${id}`);
    };

    // Deep links: #faq-… opens that question, then scrolls to it; scroll-padding keeps it clear of the header
    // (+ sub-nav on MidaOne).
    const fromHash = () => {
      const i = items.findIndex((item) => `#${item.id}` === window.location.hash);
      if (i < 0) return;
      open = i;
      render();
      items[i].li.scrollIntoView({ block: "start" });
    };

    items.forEach((item, i) => item.question.addEventListener("click", () => toggle(i)));
    window.addEventListener("hashchange", fromHash);

    // The hash the page was opened with is handled as soon as the page is set up, in a task of its own: after
    // every script of the page has run (the scroll reveal among them: the question is scrolled to where it sits
    // before it is revealed), and after the browser has made its own jump to the #fragment, so that this scroll is
    // the one that stays. A message channel gives that task at once (a timer would wait for the clock).
    const pageSetUp = new MessageChannel();
    pageSetUp.port1.onmessage = fromHash;
    document.addEventListener("DOMContentLoaded", () => pageSetUp.port2.postMessage(null), { once: true });
  }
})();
