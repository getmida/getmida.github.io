// The three policies, one click apart: a white pill of links, the current page pink-50 + pink-700
// (aria-current="page"). On phones the pill scrolls sideways and bleeds to the right edge; the current tab is
// scrolled into view on load.
(() => {
  "use strict";

  for (const el of document.querySelectorAll(".LegalPage_tabsScroll")) {
    const tab = el.querySelector('[aria-current="page"]');
    if (!tab || el.scrollWidth <= el.clientWidth) continue;
    const right = tab.offsetLeft + tab.offsetWidth + 24;
    if (right > el.clientWidth) el.scrollLeft = right - el.clientWidth;
  }
})();
