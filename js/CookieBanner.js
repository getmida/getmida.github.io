// Cookie banner. Shown on the first visit until the visitor chooses; "Cookie settings" (footer, Cookie Policy:
// any [data-cookie-settings] button) reopens it.
// A white card: 900 wide, centred, 24 above the bottom on desktop; on phones 12 from the sides and the bottom (plus
// the safe area), the buttons side by side (css/CookieBanner.css). Decline and Accept are both Secondary (equal
// weight).
// Not a modal: no focus trap and the page stays usable; a region labelled "Cookie consent", in the tab order.
// Motion: slides up 16px and fades in (240ms ease-out) after first paint; slides down on a choice (180ms).
// Reduced motion: instant.
(() => {
  "use strict";

  const { h, links, url, getCookieConsent, OPEN_SETTINGS_EVENT, setCookieConsent } = Mida;

  // State. `mounted`: the banner is in the page. `visible`: it is in its shown position ([data-visible]).
  let mounted = false;
  let visible = false;
  let banner = null;
  let returnFocus = null;
  let focusOnShow = false;

  function create() {
    const decline = h("button", { type: "button", class: "Button_button Button_secondary" }, "Decline");
    const accept = h("button", { type: "button", class: "Button_button Button_secondary" }, "Accept");
    decline.addEventListener("click", () => choose("declined"));
    accept.addEventListener("click", () => choose("accepted"));
    return h(
      "section",
      { class: "CookieBanner_banner", "aria-label": "Cookie consent", tabindex: "-1" },
      h(
        "p",
        { class: "CookieBanner_text" },
        "We use cookies to enhance your experience. By continuing to visit this site you agree to our use of cookies. Learn more in our ",
        h("a", { href: url(links.cookies) }, "Cookie Policy"),
        "."
      ),
      h("div", { class: "CookieBanner_actions" }, decline, accept)
    );
  }

  function render() {
    if (!mounted) {
      if (banner) banner.remove();
      banner = null;
      return;
    }
    if (!banner) {
      banner = create();
      document.body.appendChild(banner);
    }
    if (visible) banner.setAttribute("data-visible", "true");
    else banner.removeAttribute("data-visible");
  }

  function setVisible(value) {
    if (value === visible) return;
    visible = value;
    render();
    if (visible && focusOnShow) {
      focusOnShow = false;
      banner?.focus({ preventScroll: true });
    }
  }

  function show(fromSettings) {
    focusOnShow = fromSettings;
    returnFocus = fromSettings ? document.activeElement : null;
    mounted = true;
    render();
    // Two frames: the card renders in its start state before it moves.
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  }

  function choose(value) {
    setCookieConsent(value);
    const hadFocus = banner ? banner.contains(document.activeElement) : false;
    setVisible(false);
    window.setTimeout(() => {
      mounted = false;
      render();
      if (hadFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    }, 180);
  }

  if (getCookieConsent() === null) show(false);
  window.addEventListener(OPEN_SETTINGS_EVENT, () => show(true));

  // "Cookie settings": reopens the banner. Footer legal bar and the Cookie Policy.
  for (const button of document.querySelectorAll("[data-cookie-settings]")) {
    button.addEventListener("click", () => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT)));
  }
})();
