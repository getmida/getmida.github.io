// "Go back" on the 404 page ([data-go-back]): browser back when the previous history entry is a page on this site;
// otherwise (direct visit, or arrival from another site) the homepage.
(() => {
  "use strict";

  const { links, url } = Mida;

  function cameFromThisSite() {
    // Navigation API (Chromium, Safari 26+): entries() only lists this origin's entries, so canGoBack is true exactly
    // when the previous entry is one of our pages.
    const nav = window.navigation;
    if (nav && typeof nav.canGoBack === "boolean") return nav.canGoBack;

    // Fallbacks. First check whether this URL differs from the one the document was loaded on: if so, we arrived here
    // from another page of the site without a full load.
    const loaded = performance.getEntriesByType("navigation")[0];
    if (loaded) {
      try {
        const first = new URL(loaded.name);
        if (first.pathname + first.search !== window.location.pathname + window.location.search) return true;
      } catch {
        /* ignore */
      }
    }
    // Full page load: a same-origin referrer and something to go back to.
    try {
      return (
        document.referrer !== "" &&
        new URL(document.referrer).origin === window.location.origin &&
        window.history.length > 1
      );
    } catch {
      return false;
    }
  }

  for (const button of document.querySelectorAll("[data-go-back]")) {
    button.addEventListener("click", () => {
      if (cameFromThisSite()) window.history.back();
      else window.location.assign(url(links.home));
    });
  }
})();
