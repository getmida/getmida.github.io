// The thank-you page (success.html), where the form service sends the visitor after the contact form is posted.
// The page reads well on its own; when the contact form left what was sent in sessionStorage ("mida-contact-sent"),
// the line under the heading names the reply address, the areas and the country, and an "Explore …" link for the
// first area ticked joins "See how MidaOne works". The heading takes the focus, as the form's thank-you state did.
(() => {
  "use strict";

  const { h, links, url } = Mida;

  const panel = document.querySelector(".ContactForm_success");
  if (!panel) return;
  const title = panel.querySelector(".ContactForm_successTitle");
  const line = panel.querySelector(".ContactForm_successLine");
  const paths = panel.querySelector(".ContactForm_paths");

  // MidaOne, Partnerships and Other get no Explore link: "See how MidaOne works" covers MidaOne, and the other two
  // have no page.
  const EXPLORE = {
    "Voice by Mida": { label: "Explore Voice by Mida", href: links.voiceByMida },
    Collections: { label: "Explore Collections", href: links.midaCollect },
    Recovery: { label: "Explore Recovery", href: links.midaRecovery },
    Tyche: { label: "Explore Tyche", href: links.tyche, external: true },
    "Developer/API": { label: "Explore the developer portal", href: links.developers, external: true },
  };

  let sent = null;
  try {
    sent = JSON.parse(sessionStorage.getItem("mida-contact-sent") || "null");
  } catch {
    sent = null;
  }

  if (sent && sent.email && Array.isArray(sent.interests)) {
    line.replaceChildren(
      "We’ll reply to ",
      sent.email,
      ". Here’s what you sent: ",
      sent.interests.join(", "),
      sent.country ? ` · ${sent.country}` : "",
      "."
    );
    const explore = sent.interests.length ? EXPLORE[sent.interests[0]] : undefined;
    if (explore) {
      const arrow = h("img", { src: url("/icons/contact/arrow-right-pink-16.svg"), alt: "", width: "16", height: "16" });
      paths.prepend(
        explore.external
          ? h(
              "a",
              { class: "ContactForm_link", href: url(explore.href), target: "_blank", rel: "noopener noreferrer" },
              explore.label,
              arrow,
              h("span", { class: "visually-hidden" }, " (opens in a new tab)")
            )
          : h("a", { class: "ContactForm_link", href: url(explore.href) }, explore.label, arrow)
      );
    }
  }

  title.focus({ preventScroll: true });
})();
