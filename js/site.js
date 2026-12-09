// Shared helpers for the page scripts. Every page loads this file first; the other scripts reach it through one
// global, Mida:
//
//   const { h, svg, links, url } = Mida;
//
// The scripts are plain files, loaded with <script defer> in the order they are listed in the page. There is no
// build step and no module loader, so the site works on any web host and also when a page is opened straight from
// disk (file://…/index.html).
(() => {
  "use strict";

  // ── Addresses ────────────────────────────────────────────────────────────────────────────────────────────────
  // The pages refer to everything by relative address (css/…, img/…, midaone.html), which is what lets them work
  // from disk. 404.html is the exception: a host serves it for unknown addresses at any depth, where a relative
  // address would point nowhere, so its addresses start at the root (/css/…, /midaone.html).
  // ROOT is that prefix for the page being shown: "" or "/". It is read off this file's own <script src>.
  const ROOT = document.currentScript.getAttribute("src").replace(/js\/site\.js$/, "");
  const FILE = /^\/(css|js|icons|img|video|fonts)\/|^\/[^/]+\.[a-z0-9]+$/;

  /** The address to put in an href or src, given a path from the site root:
   *    url("/icons/close.svg")           → "icons/close.svg"
   *    url("/contact?interest=midaone")  → "contact.html?interest=midaone"
   *    url("/")                          → "index.html"
   *  Anything else (https://…, mailto:…, tel:…, #section) comes back unchanged. */
  function url(path) {
    if (path[0] !== "/" || path[1] === "/") return path;
    if (FILE.test(path)) return ROOT + path.slice(1);
    const [, page, rest] = path.match(/^([^?#]*)(.*)$/);
    return ROOT + (page === "/" ? "index" : page.slice(1)) + ".html" + rest;
  }

  /** The page being shown, as a path from the site root without ".html": "/" for the home page, "/midaone",
   *  "/contact". The same whether the address is getmida.com/midaone, getmida.com/midaone.html or a file on disk. */
  const path = (() => {
    let p = window.location.pathname;
    if (window.location.protocol === "file:") p = p.slice(p.lastIndexOf("/"));
    return p.replace(/\.html$/, "").replace(/\/index$/, "/");
  })();

  /** Every address the site links to, in one place, as paths from the site root. Pass one through url() before
   *  putting it in an href. */
  const links = {
    home: "/",
    midaone: "/midaone",
    voiceByMida: "/voice-by-mida", // was /mida-ai (renamed 26 Nov 2026; mida-ai.html redirects here)
    midaCollect: "/midacollect",
    midaRecovery: "/midarecovery",
    tyche: "https://tychebanking.com/",
    company: "/company",
    careers: "/careers",
    // The careers portal (hosted jobs board), external, new tab: "View Open Roles ↗" on the careers page.
    careersPortal: "https://people.getmida.com/careers",
    // The developer portal (GitBook), external. developers.html redirects to it.
    developers: "https://midatechnologies.gitbook.io/mida-developer-portal",
    contact: "/contact",
    salesEmail: "mailto:sales@getmida.com",
    supportPhone: "tel:+2347063210803",
    // The contact form with an Area of interest pre-ticked.
    contactRecovery: "/contact?interest=midarecovery",
    contactCollections: "/contact?interest=midacollect",
    collectionsDemo: "/contact?interest=midacollect",
    contactVoice: "/contact?interest=voice-by-mida",
    midaoneDemo: "/contact?interest=midaone",
    // Legal pages.
    privacy: "/privacy-policy",
    endUser: "/end-user-policy",
    cookies: "/cookie-policy",
    // Social profiles (to be confirmed by the owner).
    linkedin: "https://www.linkedin.com/company/getmida",
    facebook: "https://www.facebook.com/getmida",
    instagram: "https://www.instagram.com/getmida",
  };

  // ── Building elements ────────────────────────────────────────────────────────────────────────────────────────
  const SVG_NS = "http://www.w3.org/2000/svg";

  function build(el, attrs, children) {
    if (attrs) {
      for (const [name, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;
        el.setAttribute(name, value === true ? "" : String(value));
      }
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      // Each string is its own text node. The browser shapes text one node at a time, so "01", " · " and "Name" as
      // three nodes do not measure exactly like "01 · Name" as one: keep the pieces the markup was designed with.
      el.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  /** Create an HTML element: h("button", { type: "button", class: "x", "aria-expanded": "false" }, "Label", h("span")).
   *  An attribute whose value is null, undefined or false is left off; true writes the bare attribute (hidden,
   *  disabled …); anything else is written as a string, so pass "true" / "false" for aria-* and data-* values. */
  function h(tag, attrs, ...children) {
    return build(document.createElement(tag), attrs, children);
  }

  /** The same, for SVG elements: svg("svg", { viewBox: "0 0 20 20" }, svg("path", { d: "…" })). */
  function svg(tag, attrs, ...children) {
    return build(document.createElementNS(SVG_NS, tag), attrs, children);
  }

  let ids = 0;
  /** A unique id for elements created at run time (to pair a control with what it controls). */
  function uid() {
    return `_r_${(ids++).toString(32)}_`;
  }

  // ── Cookie consent ───────────────────────────────────────────────────────────────────────────────────────────
  // The visitor's choice is kept in localStorage. Analytics and marketing scripts must load only when
  // getCookieConsent() returns "accepted"; listen for CONSENT_EVENT to start them after a later Accept.
  // The site loads no such scripts yet.
  const CONSENT_KEY = "mida-cookie-consent";
  /** Fired on window after a choice: detail = "accepted" | "declined". */
  const CONSENT_EVENT = "mida:cookie-consent";
  /** Fired on window to reopen the banner (Cookie settings in the footer and the Cookie Policy). */
  const OPEN_SETTINGS_EVENT = "mida:cookie-settings";

  /** "accepted", "declined", or null when the visitor has not chosen yet. */
  function getCookieConsent() {
    try {
      const v = window.localStorage.getItem(CONSENT_KEY);
      return v === "accepted" || v === "declined" ? v : null;
    } catch {
      return null;
    }
  }

  function setCookieConsent(value) {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      /* storage blocked: the choice lasts for this page view only */
    }
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
  }

  function openCookieSettings() {
    window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
  }

  // ── Google Tag Manager ───────────────────────────────────────────────────────────────────────────────────────
  // The container the previous site used (GTM-K45GHL4V), with Google's own loader. The cookie policy promises that
  // optional cookies wait for consent, so it is loaded only once the visitor has accepted cookies: at once on a
  // page view after an earlier Accept, or the moment they press Accept on the banner. Declined or not yet answered:
  // nothing is loaded. (Without JavaScript the banner cannot be answered, so the <noscript> iframe is left out.)
  const GTM_ID = "GTM-K45GHL4V";
  let gtmLoaded = false;
  function loadTagManager() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    (function (w, d, s, l, i) {
      w[l] = w[l] || [];
      w[l].push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
      const f = d.getElementsByTagName(s)[0];
      const j = d.createElement(s);
      const dl = l !== "dataLayer" ? "&l=" + l : "";
      j.async = true;
      j.src = "https://www.googletagmanager.com/gtm.js?id=" + i + dl;
      f.parentNode.insertBefore(j, f);
    })(window, document, "script", "dataLayer", GTM_ID);
  }
  if (getCookieConsent() === "accepted") loadTagManager();
  window.addEventListener(CONSENT_EVENT, (e) => {
    if (e.detail === "accepted") loadTagManager();
  });

  // ── Links to the page already shown ─────────────────────────────────────────────────────────────────────────
  // In the original (Next.js), following a link to the very page being shown does not load it again: the view
  // jumps to the top (instantly, even where the page scrolls smoothly) and focus stays on the link. A plain link
  // would reload the page and replay its intro, so such clicks are handled here the same way. Links to a section
  // (#…), to another query, to a new tab or with a modifier key behave as usual.
  const pageOf = (u) => u.origin + u.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "") + u.search;
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const to = new URL(a.href, window.location.href);
    if (to.hash || a.getAttribute("href").includes("#") || pageOf(to) !== pageOf(new URL(window.location.href))) return;
    e.preventDefault();
    const root = document.documentElement;
    const before = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = before;
  });

  window.Mida = {
    url,
    path,
    links,
    h,
    svg,
    uid,
    CONSENT_EVENT,
    OPEN_SETTINGS_EVENT,
    getCookieConsent,
    setCookieConsent,
    openCookieSettings,
  };
})();
