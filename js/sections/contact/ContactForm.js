// The contact form (contact.html): every field, validation and sending. The form's markup is in the page; the
// messages and notes that come and go are built here.
// Pre-fill: contact.html?interest=midaone|voice-by-mida|midacollect|midarecovery|… ticks that area (the site's
// CTAs link here that way); without ?interest nothing is ticked.
// Short fields pair up (name | email, company | job title, country | phone) and stack where the panel is narrow.
// Areas of interest (at least one) is a fieldset of eight checkbox tiles; ticking Tyche or Developer/API shows a
// note with a link to their own site. Then the message, then "How did you hear about us?" (optional).
// Validation: a field is checked when the visitor leaves it after typing in it, and every field on send. On a
// failed send the error summary opens the panel (role=alert, focused), with one link per field; values are kept.
// Errors clear as they are fixed.
// Sending (as on the previous site): once every field is valid, the enquiry is posted as an ordinary form to the
// un-static form service, under the field names the previous site used (fullName, emailAddress, companyName, …).
// The service stores it and sends the browser on to success.html, the thank-you page (its address is set in the
// service's dashboard). While the page is being sent the button is disabled and reads "Sending…". What was sent is
// kept for the thank-you page in sessionStorage ("mida-contact-sent"), which shows it where it can.
// Spam: a honeypot field ("website"), no visual CAPTCHA: when it is filled in, nothing is posted and the visitor
// goes straight to the thank-you page.
// Layout and motion are in css/sections/contact/ContactForm.css.
// @requires js/lib/contact.js
// @requires js/sections/contact/CountryCombobox.js
(() => {
  "use strict";

  const { h, links, url } = Mida;

  // The form service the previous site posted to; it redirects to success.html.
  const FORM_ENDPOINT = "https://forms.un-static.com/forms/ce364f05b5eceeea1dc4b4158e7414f2df33a3e8";
  const SENT_KEY = "mida-contact-sent";
  const { AREAS, FIELD_ORDER, areaFromParam, dialOf, isCountryCode, validateAll, validateField } = Mida.contact;
  const { countryCombobox } = Mida.CountryCombobox;

  const form = document.querySelector("form.ContactForm_panel");
  if (!form) return;

  const FIELD_ID = {
    name: "contact-name",
    email: "contact-email",
    company: "contact-company",
    country: "contact-country",
    interest: "contact-interest",
    message: "contact-message",
    phone: "contact-phone",
  };

  // ── The form's elements ──────────────────────────────────────────────────────────────────────────────────────
  const named = (name) => form.querySelector(`[name="${name}"]`);
  const comboWrap = form.querySelector(".ContactForm_comboWrap");
  const dial = form.querySelector(".ContactForm_dial");
  const dialText = dial.querySelector("span").firstChild;
  const dialSelect = dial.querySelector("select");
  const fieldset = form.querySelector("fieldset");
  const areas = fieldset.querySelector(".ContactForm_areas");
  const boxes = Array.from(areas.querySelectorAll("input")); // one per area, in order; a box's value is its area
  const source = named("source");
  const submitGroup = form.querySelector(".ContactForm_submitGroup");
  const submit = submitGroup.querySelector("button");

  // ── State ────────────────────────────────────────────────────────────────────────────────────────────────────
  const initialArea = areaFromParam(new URLSearchParams(window.location.search).get("interest"));
  let values = {
    name: "",
    email: "",
    company: "",
    jobTitle: "",
    countryCode: "", // ISO 3166-1 alpha-2, from the country list
    country: "", // its English name, as shown
    interests: initialArea ? [initialArea] : [],
    message: "",
    source: "",
    phoneCode: "NG",
    phone: "",
  };
  let honeypot = "";
  let errors = {}; // field → { summary, inline }
  let summaryOpen = false;
  let status = "idle"; // "idle" | "sending"
  let focusRequest = null; // "summary": what the next render moves the focus to
  const dirty = new Set(); // the fields the visitor has changed
  let stale = false; // the state changed since the form was drawn

  // What is in the page, of the things that come and go.
  let summary = null; // the error summary: { box, count, noun, list, items }
  const messages = {}; // field → { p, text }: the message under a field
  let tycheNote = null;
  let developerNote = null;
  let submitLabel = "Submit";

  // ── Bringing the page up to date ─────────────────────────────────────────────────────────────────────────────
  // An event handler only changes the state. When it returns, the page is drawn once from the state, and then the
  // work that follows a render runs (keeping the country list's active row in view, moving the focus). Handlers
  // nest (focusing one field blurs another): the page is drawn when the outermost one returns, and what a handler
  // changes while the focus is being moved is drawn right after.
  let handling = 0;
  let updating = false;

  function listen(target, type, handler) {
    target.addEventListener(type, (event) => {
      handling++;
      try {
        handler(event);
      } finally {
        handling--;
        updatePage();
      }
    });
  }

  function updatePage() {
    if (handling || updating) return;
    updating = true;
    while (stale || combobox.isStale()) {
      if (stale) render();
      else combobox.render(); // only the country list changed
      combobox.afterRender();
      afterRender();
    }
    updating = false;
  }

  // ── Changing the state ───────────────────────────────────────────────────────────────────────────────────────
  function check(field, v) {
    const error = validateField(field, v, isCountryCode);
    if (!error && !errors[field]) return;
    errors = { ...errors };
    if (error) errors[field] = error;
    else delete errors[field];
    stale = true;
  }

  function update(patch, field) {
    values = { ...values, ...patch };
    stale = true;
    if (!field) return;
    dirty.add(field);
    // A field already in error is re-checked as it changes, so the error clears once it's fixed.
    if (errors[field]) check(field, values);
  }

  // Leaving a field the visitor has typed in checks it (inline validation on blur).
  function blur(field) {
    if (dirty.has(field) || errors[field]) check(field, values);
  }

  /** A text control that the script writes as well as the visitor. `onChange(value)` runs when the visitor changes
   *  it. Returns the function that writes it (the value attribute follows, as it did on the original site). */
  function textControl(control, onChange) {
    let seen = control.value;
    const changed = () => {
      if (control.value === seen) return;
      seen = control.value;
      onChange(control.value);
    };
    listen(control, "input", changed);
    listen(control, "change", changed);
    return (value) => {
      if (control.value !== value) control.value = value;
      seen = value;
      if (control.defaultValue !== value) control.defaultValue = value;
    };
  }

  // The text fields that are checked. For each: its control, the function that writes it, and the box that is
  // outlined while it has an error (the phone's is around the dialling code and the number).
  const fields = {};
  for (const name of ["name", "email", "company", "phone", "message"]) {
    const control = named(name);
    fields[name] = {
      control,
      box: name === "phone" ? control.parentElement : control,
      write: textControl(control, (value) => update({ [name]: value }, name)),
    };
    listen(control, "blur", () => blur(name));
  }
  const writeJobTitle = textControl(named("jobTitle"), (value) => update({ jobTitle: value }));
  const writeHoneypot = textControl(named("website"), (value) => {
    honeypot = value;
    stale = true;
  });

  const combobox = countryCombobox(comboWrap, {
    listen,
    onText: (text) => update({ country: text, countryCode: "" }, "country"),
    onSelect(code, name) {
      const patch = { country: name, countryCode: code };
      // The dialling code follows the country while the phone number is still empty.
      if (!values.phone && dialOf(code)) patch.phoneCode = code;
      update(patch, "country");
    },
    onBlur: () => blur("country"),
  });

  listen(dialSelect, "change", () => update({ phoneCode: dialSelect.value }));
  listen(source, "change", () => update({ source: source.value }));

  for (const box of boxes) {
    listen(box, "change", () => {
      const ticked = box.checked ? [...values.interests, box.value] : values.interests.filter((x) => x !== box.value);
      update({ interests: AREAS.filter((x) => ticked.includes(x)) }, "interest");
    });
  }

  listen(form, "submit", (event) => {
    event.preventDefault();
    if (status === "sending") return;
    errors = validateAll(values, isCountryCode);
    stale = true;
    if (Object.keys(errors).length) {
      summaryOpen = true;
      status = "idle";
      focusRequest = "summary";
      return;
    }
    summaryOpen = false;
    status = "sending";
    send();
  });

  /** Posts the enquiry to the form service as an ordinary form (the page then leaves for the thank-you page). */
  function send() {
    const v = values;
    try {
      sessionStorage.setItem(SENT_KEY, JSON.stringify({ email: v.email, interests: v.interests, country: v.country }));
    } catch {
      /* storage blocked: the thank-you page shows its general wording */
    }
    if (honeypot) {
      window.location.assign(url("/success")); // a bot: nothing is posted
      return;
    }
    const fields = {
      fullName: v.name,
      emailAddress: v.email,
      companyName: v.company,
      companyRole: v.jobTitle,
      companyLocation: v.country,
      phoneNumber: `${dialOf(v.phoneCode)} ${v.phone}`.trim(),
      product: v.interests.join(", "),
      hearAboutUs: v.source,
      additionalInformation: v.message,
    };
    const post = h("form", { action: FORM_ENDPOINT, method: "post", hidden: "" });
    for (const [name, value] of Object.entries(fields)) post.append(h("input", { type: "hidden", name, value }));
    document.body.append(post);
    post.submit();
  }

  // Back from the form service or the thank-you page, the browser may show this page as it was left: sending.
  listen(window, "pageshow", (event) => {
    if (!event.persisted || status !== "sending") return;
    status = "idle";
    stale = true;
  });

  // ── Drawing ──────────────────────────────────────────────────────────────────────────────────────────────────
  /** Writes an attribute; a value of undefined takes it off. */
  function setAttribute(el, name, value) {
    if (value === undefined) el.removeAttribute(name);
    else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  /** The ids of what describes a field: `extra` (its helper text), then its error message while it has one. */
  const describe = (field, extra) =>
    [extra, errors[field] ? `${FIELD_ID[field]}-error` : undefined].filter(Boolean).join(" ") || undefined;

  const countryProps = () => ({
    text: values.country,
    code: values.countryCode,
    invalid: !!errors.country,
    describedBy: describe("country"),
  });

  function render() {
    stale = false;

    renderSummary();

    for (const name of ["name", "email", "company"]) renderTextField(name);
    writeJobTitle(values.jobTitle);

    combobox.render(countryProps());
    renderMessage("country", (p) => comboWrap.after(p));

    dialText.data = dialOf(values.phoneCode);
    if (dialSelect.value !== values.phoneCode) dialSelect.value = values.phoneCode;
    renderTextField("phone");

    for (const box of boxes) {
      box.checked = values.interests.includes(box.value);
      setAttribute(box, "aria-invalid", errors.interest ? "true" : undefined);
    }
    renderMessage("interest", (p) => areas.after(p));
    renderAreaNotes();

    renderTextField("message", "contact-message-help");

    source.classList.toggle("ContactForm_placeholder", !values.source);
    if (source.value !== values.source) source.value = values.source;
    writeHoneypot(honeypot);

    renderSubmit();
  }

  function renderTextField(name, help) {
    const { control, box, write } = fields[name];
    write(values[name]);
    box.classList.toggle("ContactForm_controlInvalid", !!errors[name]);
    setAttribute(control, "aria-invalid", errors[name] ? "true" : undefined);
    setAttribute(control, "aria-describedby", describe(name, help));
    renderMessage(name, (p) => box.after(p));
  }

  /** The message under a field: there while the field has an error. `place` puts a new one in the page. */
  function renderMessage(field, place) {
    const error = errors[field];
    if (!error) {
      if (messages[field]) messages[field].p.remove();
      delete messages[field];
      return;
    }
    if (!messages[field]) {
      const text = document.createTextNode(error.inline);
      const p = h(
        "p",
        { id: `${FIELD_ID[field]}-error`, class: "ContactForm_error" },
        h("img", { src: url("/icons/contact/alert-16.svg"), alt: "", width: "16", height: "16" }),
        h("span", null, h("span", { class: "visually-hidden" }, "Error: "), text)
      );
      messages[field] = { p, text };
      place(p);
    }
    if (messages[field].text.data !== error.inline) messages[field].text.data = error.inline;
  }

  /** The error summary at the top of the form: there after a failed send, while any field has an error. */
  function renderSummary() {
    const list = FIELD_ORDER.filter((f) => errors[f]);
    if (!(summaryOpen && list.length > 0)) {
      if (summary) summary.box.remove();
      summary = null;
      return;
    }
    if (!summary) {
      summary = {
        count: document.createTextNode(""),
        noun: document.createTextNode(""),
        list: h("ul", { class: "ContactForm_summaryLinks" }),
        items: new Map(), // field → { li, text }
      };
      summary.box = h(
        "div",
        { class: "ContactForm_alertBox", role: "alert", tabindex: "-1" },
        h("img", { src: url("/icons/contact/alert-20.svg"), alt: "", width: "20", height: "20" }),
        h(
          "div",
          { class: "ContactForm_alertText" },
          h("h2", { class: "ContactForm_alertTitle" }, "Check ", summary.count, " ", summary.noun, " before sending"),
          summary.list
        )
      );
      form.prepend(summary.box);
    }
    summary.count.data = String(list.length);
    summary.noun.data = list.length === 1 ? "field" : "fields";

    // One link per field in error, in the form's order.
    for (const [field, item] of summary.items) {
      if (errors[field]) continue;
      item.li.remove();
      summary.items.delete(field);
    }
    let previous = null;
    for (const field of list) {
      let item = summary.items.get(field);
      if (!item) {
        item = summaryItem(field);
        summary.items.set(field, item);
        if (previous) previous.after(item.li);
        else summary.list.prepend(item.li);
      }
      item.text.data = errors[field].summary;
      previous = item.li;
    }
  }

  function summaryItem(field) {
    const text = document.createTextNode("");
    const link = h("a", { href: `#${FIELD_ID[field]}` }, text);
    listen(link, "click", (event) => {
      event.preventDefault();
      const el = document.getElementById(FIELD_ID[field]);
      el?.focus();
      el?.scrollIntoView({ block: "center" });
    });
    return { li: h("li", null, link), text };
  }

  /** What follows the area tiles: which elements describe the group, and the notes for Tyche and Developer/API
   *  (each links to its own site). */
  function renderAreaNotes() {
    const tyche = values.interests.includes("Tyche");
    const developer = values.interests.includes("Developer/API");
    setAttribute(
      fieldset,
      "aria-describedby",
      describe(
        "interest",
        ["contact-interest-help", tyche ? "contact-interest-tyche" : "", developer ? "contact-interest-dev" : ""]
          .filter(Boolean)
          .join(" ")
      )
    );

    const newTab = () => h("span", { class: "visually-hidden" }, " (opens in a new tab)");
    if (tyche && !tycheNote) {
      tycheNote = h(
        "p",
        { id: "contact-interest-tyche", class: "ContactForm_note" },
        "Tyche has its own website.",
        " ",
        h("a", { href: url(links.tyche), target: "_blank", rel: "noopener noreferrer" }, "Visit tychebanking.com", newTab()),
        " ",
        "if that’s where you meant to go, or carry on here."
      );
      fieldset.insertBefore(tycheNote, developerNote);
    } else if (!tyche && tycheNote) {
      tycheNote.remove();
      tycheNote = null;
    }
    if (developer && !developerNote) {
      developerNote = h(
        "p",
        { id: "contact-interest-dev", class: "ContactForm_note" },
        "Looking for technical details?",
        " ",
        h("a", { href: url(links.developers), target: "_blank", rel: "noopener noreferrer" }, "Read the API documentation", newTab()),
        ", or carry on here."
      );
      fieldset.appendChild(developerNote);
    } else if (!developer && developerNote) {
      developerNote.remove();
      developerNote = null;
    }
  }

  /** The button: disabled with a spinner while sending. */
  function renderSubmit() {
    const sending = status === "sending";
    submit.disabled = sending;
    const label = sending ? "Sending…" : "Submit";
    if (label === submitLabel) return;
    submitLabel = label;
    if (sending) submit.replaceChildren(h("span", { class: "ContactForm_spinner", "aria-hidden": "true" }), label);
    else submit.replaceChildren(label);
  }

  /** After a render: move the focus where the last change asked for it. */
  function afterRender() {
    if (!focusRequest) return;
    if (focusRequest === "summary") summary?.box.focus();
    focusRequest = null;
    stale = true;
  }

  // ── On load ──────────────────────────────────────────────────────────────────────────────────────────────────
  // The page is the same for every address, so the area that ?interest=… names is ticked here: the box is ticked
  // by default, and its note (Tyche, Developer/API) is shown.
  for (const box of boxes) if (values.interests.includes(box.value)) box.defaultChecked = true;
  renderAreaNotes();
  combobox.render(countryProps());
})();
