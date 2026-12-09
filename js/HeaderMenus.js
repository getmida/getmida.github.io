// The header's desktop dropdown panels (js/Header.js opens and closes them; the markup is in the page).
// Our Solutions: the five solutions on the left and, on the right, a preview of the hovered or focused one. Each row
// is followed in the markup by its own preview, so a preview's links follow their solution in the tab order; only
// the active preview is shown. Tyche (external) has no preview: the right side keeps the last one.
// About Us: two cards, Mida Technologies and Careers.
(() => {
  "use strict";

  /** Wires the Our Solutions panel. `onNavigate` runs when one of its links to a page of the site is chosen.
   *  Returns { setHidden }, for the header to show and hide the panel. */
  function solutionsMenu(panel, onNavigate) {
    // The solutions that have a preview, in order (MidaOne first): the row and the preview that follows it.
    const items = Array.from(panel.querySelectorAll(".Header_solItem:not(.Header_solExternal)"), (li) => ({
      row: li.querySelector(".Header_solRow"),
      preview: li.querySelector(".Header_preview"),
    }));
    const externalRow = panel.querySelector(".Header_solExternal .Header_solRow");

    let hidden = true;
    let active = items[0];
    let timer = 0;
    const trail = []; // the pointer's last four positions over the panel

    const render = () => {
      panel.hidden = hidden;
      for (const item of items) {
        item.row.classList.toggle("Header_solActive", item === active);
        item.preview.hidden = item !== active;
      }
    };
    const setActive = (item) => {
      active = item;
      render();
    };
    const cancelSwitch = () => window.clearTimeout(timer);

    // Hover switches the preview after ~100ms. Forgiving path: while the pointer is heading right toward the preview
    // (inside the triangle from where it was to the preview's left edge), wait longer so crossing other rows on the
    // way doesn't switch it; entering the preview cancels the pending switch.
    const onRowEnter = (item) => (e) => {
      if (e.pointerType !== "mouse") return;
      window.clearTimeout(timer);
      let delay = 100;
      if (trail.length >= 2) {
        const from = trail[0];
        const to = { x: e.clientX, y: e.clientY };
        const r = panel.getBoundingClientRect();
        const edge = r.left + 321; // left column is 320 + border
        const dx = to.x - from.x;
        if (dx > 0 && edge > from.x) {
          const s = (to.y - from.y) / dx;
          const sTop = (r.top - from.y) / (edge - from.x);
          const sBottom = (r.bottom - from.y) / (edge - from.x);
          if (s > sTop && s < sBottom) delay = 320;
        }
      }
      timer = window.setTimeout(() => setActive(item), delay);
    };

    panel.addEventListener("pointermove", (e) => {
      trail.push({ x: e.clientX, y: e.clientY });
      if (trail.length > 4) trail.shift();
    });
    for (const item of items) {
      item.row.addEventListener("pointerenter", onRowEnter(item));
      item.row.addEventListener("focus", () => {
        cancelSwitch();
        setActive(item);
      });
      item.row.addEventListener("click", onNavigate);
      item.preview.addEventListener("pointerenter", cancelSwitch);
      for (const link of item.preview.querySelectorAll("a")) link.addEventListener("click", onNavigate);
    }
    externalRow.addEventListener("pointerenter", cancelSwitch);

    // MidaOne shows first every time the panel opens. The panel is first shown as it was left, and goes back to
    // MidaOne in a task of its own right after (a message, not a timer: it must not wait for the timers' turn). When
    // the browser paints in between, which it mostly does after a click, the row that was active and MidaOne's
    // cross-fade.
    const reset = new MessageChannel();
    reset.port1.onmessage = () => setActive(items[0]);

    return {
      setHidden(value) {
        if (value === hidden) return;
        hidden = value;
        render();
        window.clearTimeout(timer);
        if (!hidden) reset.port2.postMessage(0);
      },
    };
  }

  /** Wires the About Us panel. `onNavigate` runs when the Mida Technologies card is chosen. Returns { setHidden }. */
  function aboutMenu(panel, onNavigate) {
    panel.querySelector(".Header_thesis").addEventListener("click", onNavigate);
    return {
      setHidden(value) {
        panel.hidden = value;
      },
    };
  }

  Mida.HeaderMenus = { solutionsMenu, aboutMenu };
})();
