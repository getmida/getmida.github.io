// A footer link group. On phones (≤599) it is an accordion, collapsed by default ("link groups as accordions"): the
// title becomes a button with a chevron, and the links open with a 180ms height + opacity transition
// (css/Footer.css). Wider screens (and phones without JavaScript) show the title and links as a plain column.
(() => {
  "use strict";

  const { h, svg } = Mida;

  const mq = window.matchMedia("(max-width: 599px)");

  for (const column of document.querySelectorAll(".Footer_column")) {
    const heading = column.querySelector(".Footer_colTitle");
    const body = column.querySelector(".Footer_colBody");
    if (!heading || !body) continue;
    const title = heading.textContent.trim();
    let phone = false;
    let open = false;
    let toggle = null; // the title's button, while the group is an accordion

    const render = () => {
      if (phone) column.setAttribute("data-phone", "true");
      else column.removeAttribute("data-phone");
      if (open) column.setAttribute("data-open", "true");
      else column.removeAttribute("data-open");

      if (phone && !toggle) {
        toggle = h(
          "button",
          { type: "button", class: "Footer_colToggle", "aria-expanded": String(open), "aria-controls": body.id },
          title,
          svg(
            "svg",
            { class: "Footer_colChevron", width: "20", height: "20", viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true" },
            svg("path", { d: "M5 7.5l5 5 5-5", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" })
          )
        );
        toggle.addEventListener("click", () => {
          open = !open;
          render();
        });
        heading.replaceChildren(toggle);
      } else if (!phone && toggle) {
        toggle = null;
        heading.replaceChildren(title);
      }
      if (toggle) toggle.setAttribute("aria-expanded", String(open));
    };

    const sync = () => {
      phone = mq.matches;
      render();
    };
    sync();
    mq.addEventListener("change", sync);
  }
})();
