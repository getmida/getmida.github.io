// Country / market on the contact form: a searchable list of countries (an ARIA 1.2 combobox). The visitor types to
// filter, the arrows move through the list, Enter picks, Escape closes. The country the browser's language points to
// (e.g. en-NG → Nigeria) is listed first while nothing is typed, but nothing is filled in for them. Names come from
// Intl.DisplayNames.
// The form (js/sections/contact/ContactForm.js) owns the field's text and the chosen country; this script owns the
// list: whether it is open and which row is active. The markup is in the page; the rows are built here.
// @requires js/lib/contact.js
(() => {
  "use strict";

  const { h } = Mida;
  const { COUNTRY_CODES } = Mida.contact;

  /** Every country as { code, name }, by English name, and `suggested`: the code of the country the browser's
   *  language points to, or "". */
  function loadCountries() {
    let names = null;
    try {
      names = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      names = null;
    }
    const list = COUNTRY_CODES.map((code) => ({ code, name: names?.of(code) ?? code }))
      .filter((c) => c.name && c.name !== c.code)
      .sort((a, b) => a.name.localeCompare(b.name, "en"));
    let suggested = "";
    for (const lang of navigator.languages ?? [navigator.language]) {
      const region = lang.split("-")[1]?.toUpperCase();
      if (region && list.some((c) => c.code === region)) {
        suggested = region;
        break;
      }
    }
    return { list, suggested };
  }

  /** Writes an attribute; a value of undefined takes it off. */
  function setAttribute(el, name, value) {
    if (value === undefined) el.removeAttribute(name);
    else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  /** Wires the combobox in `wrap` (.ContactForm_comboWrap).
   *  `listen(target, type, handler)` is the form's way to listen: after the handler it brings the page up to date.
   *  `onText(text)` runs when the visitor types, `onSelect(code, name)` when a country is chosen, `onBlur()` when
   *  the field is left.
   *  Returns { render, afterRender, isStale }: `render(props)` draws the field for
   *  props = { text, code, invalid, describedBy } (without props: the same ones again); `afterRender()` is the work
   *  that follows every render; `isStale()` says whether the list changed since it was drawn. */
  function countryCombobox(wrap, { listen, onText, onSelect, onBlur }) {
    const control = wrap.querySelector(".ContactForm_control");
    const input = control.querySelector("input");
    const chevron = control.querySelector(".ContactForm_iconRight");
    const listbox = wrap.querySelector(".ContactForm_listbox");
    const { list, suggested } = loadCountries();

    // State.
    let open = false;
    let active = 0; // index of the highlighted row
    let stale = true; // the countries above are not drawn yet

    // As last drawn.
    let props = null;
    let options = []; // the countries listed, in order
    let rows = []; // their rows: { country, el, hint }
    let emptyRow = null; // "No country matches …"
    let typed = input.value; // the input's value as last seen: a change is acted on once
    let scrolledFor = { active, open };

    const setOpen = (value) => {
      if (value === open) return;
      open = value;
      stale = true;
    };
    const setActive = (value) => {
      if (value === active) return;
      active = value;
      stale = true;
    };

    /** The countries to list for the field's text: all of them (the suggested one first) while nothing is typed or
     *  the text is the chosen country's name; otherwise the names that start with the text, then those that contain
     *  it. */
    function optionsFor({ text, code }) {
      const q = text.trim().toLowerCase();
      const picked = list.find((c) => c.code === code);
      if (!q || (picked && picked.name === text)) {
        const s = list.find((c) => c.code === suggested);
        return s ? [s, ...list.filter((c) => c.code !== suggested)] : list;
      }
      const starts = list.filter((c) => c.name.toLowerCase().startsWith(q));
      const contains = list.filter((c) => !c.name.toLowerCase().startsWith(q) && c.name.toLowerCase().includes(q));
      return [...starts, ...contains];
    }

    function render(next = props) {
      props = next;
      stale = false;
      const { text, invalid, describedBy } = props;
      options = optionsFor(props);

      control.classList.toggle("ContactForm_controlInvalid", invalid);
      input.setAttribute("aria-expanded", String(open));
      setAttribute(input, "aria-activedescendant", open && options[active] ? `${listbox.id}-${options[active].code}` : undefined);
      setAttribute(input, "aria-invalid", invalid ? "true" : undefined);
      setAttribute(input, "aria-describedby", describedBy);
      if (input.value !== text) input.value = text;
      typed = text;
      if (input.defaultValue !== text) input.defaultValue = text; // the value attribute follows the text
      chevron.classList.toggle("ContactForm_iconFlip", open);

      renderRows(open ? options : []);
      renderEmptyRow(open && !options.length);
      listbox.hidden = !open;
    }

    /** Makes the list's rows match `countries`. A row is kept while its country stays listed, and only the rows
     *  that have to move are moved, so the list keeps its scroll position. */
    function renderRows(countries) {
      const { text, code } = props;
      const old = new Map(rows.map((row, index) => [row.country.code, { row, index }]));
      const placed = new Set(); // rows that are new, or that now come before a row they used to follow
      let lastKept = 0;
      const next = countries.map((country) => {
        const kept = old.get(country.code);
        if (!kept) {
          const el = h("li", { id: `${listbox.id}-${country.code}`, role: "option", class: "ContactForm_option" }, country.name);
          const row = { country, el, hint: null };
          placed.add(row);
          return row;
        }
        old.delete(country.code);
        if (kept.index < lastKept) placed.add(kept.row);
        else lastKept = kept.index;
        return kept.row;
      });

      for (const { row } of old.values()) row.el.remove();
      // Each placed row goes in before the next row that stays where it is (at the end if there is none).
      const before = [];
      let staying = null;
      for (let i = next.length - 1; i >= 0; i--) {
        before[i] = staying;
        if (!placed.has(next[i])) staying = next[i].el;
      }
      next.forEach((row, i) => {
        if (placed.has(row)) listbox.insertBefore(row.el, before[i]);
      });
      rows = next;

      rows.forEach((row, i) => {
        setAttribute(row.el, "data-i", String(i));
        setAttribute(row.el, "aria-selected", String(row.country.code === code));
        row.el.classList.toggle("ContactForm_optionActive", i === active);
        const hinted = row.country.code === suggested && !text.trim();
        if (hinted && !row.hint) row.hint = row.el.appendChild(h("span", { class: "ContactForm_optionHint" }, "Suggested"));
        if (!hinted && row.hint) {
          row.hint.remove();
          row.hint = null;
        }
      });
    }

    function renderEmptyRow(shown) {
      if (!shown) {
        if (emptyRow) emptyRow.remove();
        emptyRow = null;
        return;
      }
      if (!emptyRow) {
        emptyRow = h("li", { class: "ContactForm_optionEmpty", "aria-disabled": "true" });
        listbox.appendChild(emptyRow);
      }
      emptyRow.replaceChildren("No country matches “", props.text.trim(), "”");
    }

    /** Keeps the active row in view: runs after a render in which the list opened or the active row changed. */
    function afterRender() {
      if (scrolledFor.active === active && scrolledFor.open === open) return;
      scrolledFor = { active, open };
      if (!open) return;
      listbox.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
    }

    const pick = (country) => {
      onSelect(country.code, country.name);
      setOpen(false);
    };

    // Typing filters the list and opens it.
    const onInput = () => {
      if (input.value === typed) return;
      typed = input.value;
      onText(input.value);
      setOpen(true);
      setActive(0);
    };
    listen(input, "input", onInput);
    listen(input, "change", onInput);

    listen(input, "click", () => setOpen(true));

    listen(input, "keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          setActive(Math.max(0, options.findIndex((c) => c.code === props.code)));
        } else setActive(Math.min(active + 1, options.length - 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (open) setActive(Math.max(active - 1, 0));
      } else if (event.key === "Enter") {
        if (open && options[active]) {
          event.preventDefault();
          pick(options[active]);
        }
      } else if (event.key === "Escape") {
        if (open) {
          event.preventDefault();
          setOpen(false);
        }
      } else if (event.key === "Tab") {
        setOpen(false);
      }
    });

    listen(input, "blur", () => {
      setOpen(false);
      // A typed name that matches a country exactly counts as choosing it.
      const { text, code } = props;
      if (!code || list.find((c) => c.code === code)?.name !== text) {
        const exact = list.find((c) => c.name.toLowerCase() === text.trim().toLowerCase());
        if (exact) onSelect(exact.code, exact.name);
      }
      onBlur();
    });

    listen(control, "mousedown", (event) => {
      // Clicking the icons or padding focuses the input and toggles the list.
      if (event.target !== input) {
        event.preventDefault();
        input.focus();
        setOpen(!open);
      }
    });

    // The rows: pressing one keeps the focus in the input; the pointer moves the highlight; a click picks.
    const rowOf = (event) => rows[event.target.closest('[role="option"]')?.dataset.i];
    listbox.addEventListener("mousedown", (event) => {
      if (rowOf(event)) event.preventDefault();
    });
    listen(listbox, "mousemove", (event) => {
      const row = rowOf(event);
      if (row) setActive(rows.indexOf(row));
    });
    listen(listbox, "click", (event) => {
      const row = rowOf(event);
      if (row) pick(row.country);
    });

    return { render, afterRender, isStale: () => stale };
  }

  Mida.CountryCombobox = { countryCombobox };
})();
