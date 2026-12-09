// The 404 window's address bar: "getmida.com/" then the path the visitor tried, on one line with an ellipsis.
// Plain text, not an input; screen readers hear "Address you tried: …". The page is served for every unknown URL,
// so the path ([data-tried-path]) is filled in here, from the address the visitor is actually on.
(() => {
  "use strict";

  let path = window.location.pathname.replace(/^\//, "");
  try {
    path = decodeURIComponent(path);
  } catch {
    /* keep it encoded */
  }
  for (const el of document.querySelectorAll("[data-tried-address] [data-tried-path]")) el.textContent = path;
})();
