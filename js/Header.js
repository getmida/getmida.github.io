// The site header, on every page.
// Smart sticky: clear over the hero, white glass once scrolled; it tucks away on scroll down and returns on scroll
// up. While it is tucked away <html> carries data-header-hidden, so sticky bars below it (the MidaOne sub-nav) can
// move up.
// Desktop: the Our Solutions and About Us panels open on click, or on hover after a ~180ms intent delay; a
// hover-opened panel closes shortly after the pointer leaves the nav (pill + panel), and clicking a hover-opened
// trigger pins it open instead of closing it. An outside click closes; Escape closes and returns focus to the
// trigger.
// Phones and tablets (below 1024): the menu button opens a full-screen menu, built here; the page behind is locked.
// Layout and motion are in css/Header.css.
// @requires js/HeaderMenus.js
(() => {
  "use strict";

  const { h, links, url } = Mida;
  const { aboutMenu, solutionsMenu } = Mida.HeaderMenus;

  // The phone menu's lists. It shows MidaOne's logo in place of its name (alt text is the name) and Voice by Mida's
  // symbol beside its name, so every row is 48px; Tyche, external, is listed separately.
  const solutions = [
    { name: "MidaOne", href: links.midaone, logo: { src: url("/img/menu/logo-midaone.svg"), w: 87, h: 24 } },
    {
      name: "Voice by Mida",
      href: links.voiceByMida,
      symbol: { src: url("/img/logo-voice-symbol.svg"), w: 24, h: 26 },
    },
    { name: "Collections", href: links.midaCollect },
    { name: "Recovery", href: links.midaRecovery },
  ];
  const about = [
    { name: "Mida Technologies", href: links.company },
    { name: "Careers", href: links.careers },
  ];

  function setUpHeader(header) {
    const nav = header.querySelector(".Header_nav");
    const menuButton = header.querySelector(".Header_bar .Header_menuButton");
    const triggers = {
      solutions: nav.querySelector('[aria-controls="nav-solutions"]'),
      about: nav.querySelector('[aria-controls="nav-about"]'),
    };
    const panels = {
      solutions: document.getElementById("nav-solutions"),
      about: document.getElementById("nav-about"),
    };

    // How the page is written. Over a dark hero (Voice by Mida) the clear bar shows the reversed (white) logo and menu
    // icon; once scrolled the bar turns to white glass and they return to ink. Pages that aren't part of the nav (the
    // 404 and legal pages) mark no current item, in the bar or in the phone menu.
    const onDarkHero = header.classList.contains("Header_onDark");
    const noCurrent = !nav.querySelector(".Header_current");
    const here = Mida.path; // the page being shown: "/", "/midaone" …
    const within = (href) => !noCurrent && (here === href || here.startsWith(`${href}/`));
    const onHome = !noCurrent && here === "/";
    const inAbout = about.some((a) => within(a.href));

    // State.
    let open = null; // the open desktop menu: "solutions" | "about" | null
    let mobileOpen = false;
    let mobileSection = "solutions"; // the open group of the phone menu: "solutions" | "about" | null
    let scrolled = false;
    let hidden = false; // tucked away by scrolling down (it still shows while a menu is open)
    let mobileMenu = null; // the phone menu's elements, while it is open

    const setOpen = (id) => {
      open = id;
      update();
    };
    const setMobileOpen = (value) => {
      mobileOpen = value;
      update();
    };

    const menus = {
      solutions: solutionsMenu(panels.solutions, () => setOpen(null)),
      about: aboutMenu(panels.about, () => setOpen(null)),
    };

    // ── Phone menu ──────────────────────────────────────────────────────────────────────────────────────────────

    const closeMobile = () => {
      mobileOpen = false;
      requestAnimationFrame(() => menuButton.focus());
      update();
    };

    // A link of the phone menu: choosing it closes the menu.
    const mobileLink = (attrs, ...children) => {
      const link = h("a", attrs, ...children);
      link.addEventListener("click", () => setMobileOpen(false));
      return link;
    };

    const mobileSubLink = (item, ...title) =>
      h(
        "li",
        null,
        mobileLink(
          { class: "Header_mSubLink", "aria-current": within(item.href) ? "page" : null, href: url(item.href) },
          h("span", { class: "Header_mSubTitle" }, title)
        )
      );

    // A group: its row (a button with a plus / minus) and the list it opens. render() sets the open state.
    const mobileGroup = (id, label, rows) => {
      const icon = h("img", { alt: "", width: "22", height: "22" });
      const button = h("button", { type: "button", class: "Header_mRow", "aria-controls": `m-${id}` }, label, icon);
      button.addEventListener("click", () => {
        mobileSection = mobileSection === id ? null : id;
        update();
      });
      const body = h("div", { class: "Header_mGroup" }, h("ul", { id: `m-${id}`, class: "Header_mSub" }, rows));
      return { button, icon, body };
    };

    const createMobileMenu = () => {
      const image = (src, width, height, alt = "", cls = null) => h("img", { class: cls, alt, width, height, src });
      const logo = image(url("/img/logo-mida-trimmed.png"), 344, 107, "Mida", "Logo_logo Logo_mobile");

      const close = h(
        "button",
        { type: "button", class: "Header_menuButton" },
        image(url("/icons/close.svg"), 24, 24),
        h("span", { class: "visually-hidden" }, "Close menu")
      );
      close.addEventListener("click", closeMobile);

      const groups = {
        solutions: mobileGroup("solutions", "Our Solutions", [
          solutions.map((s) =>
            s.logo
              ? mobileSubLink(s, image(s.logo.src, s.logo.w, s.logo.h, s.name, "Header_mSubLogo"))
              : mobileSubLink(
                  s,
                  s.symbol && image(s.symbol.src, s.symbol.w, s.symbol.h, "", "Header_mSubLogo"),
                  h("span", { class: "Header_mSubName" }, s.name)
                )
          ),
          h(
            "li",
            null,
            h(
              "a",
              {
                href: links.tyche,
                target: "_blank",
                rel: "noopener noreferrer",
                class: "Header_mSubLink Header_mSubExternal",
              },
              h(
                "span",
                { class: "Header_mSubTitle" },
                image(url("/img/logo-tyche.png"), 81, 25, "Tyche", "Header_mSubLogo")
              ),
              image(url("/icons/arrow-up-right.svg"), 16, 16),
              h("span", { class: "visually-hidden" }, " (opens the Tyche website in a new tab)")
            )
          ),
        ]),
        about: mobileGroup(
          "about",
          "About Us",
          about.map((a) => mobileSubLink(a, h("span", { class: "Header_mSubName" }, a.name)))
        ),
      };

      const root = h(
        "div",
        { id: "mobile-menu", class: "Header_mobileMenu", role: "dialog", "aria-modal": "true", "aria-label": "Menu" },
        h(
          "div",
          { class: "Header_mobileTop" },
          mobileLink({ "aria-label": "Mida home", href: url(links.home) }, logo),
          close
        ),
        h(
          "nav",
          { class: "Header_mobileNav", "aria-label": "Main" },
          mobileLink({ class: "Header_mRow", "aria-current": onHome ? "page" : null, href: url(links.home) }, "Home"),
          groups.solutions.button,
          groups.solutions.body,
          groups.about.button,
          groups.about.body,
          mobileLink(
            { href: links.developers, class: "Header_mRow", target: "_blank", rel: "noopener noreferrer" },
            "Developer",
            image(url("/icons/arrow-up-right-ink.svg"), 16, 16),
            h("span", { class: "visually-hidden" }, " (opens the developer portal in a new tab)")
          )
        ),
        h(
          "div",
          { class: "Header_mPinned" },
          h("a", { class: "Button_button Button_primary Button_block", href: url(links.contact) }, "Contact Us")
        )
      );
      return { root, close, groups };
    };

    // Locks the page behind the phone menu. overflow: hidden alone does not stop iOS Safari, so the body is fixed at
    // the current offset and the scroll position is restored on close. While the menu is open Escape closes it, and
    // so does resizing to desktop. Returns the function that undoes all of it.
    const lockPage = () => {
      const y = window.scrollY;
      const body = document.body.style;
      const prev = { overflow: body.overflow, position: body.position, top: body.top, width: body.width };
      body.overflow = "hidden";
      body.position = "fixed";
      body.top = `-${y}px`;
      body.width = "100%";
      const onKey = (e) => {
        if (e.key === "Escape") closeMobile();
      };
      const mq = window.matchMedia("(min-width: 1024px)");
      const onMq = () => {
        if (mq.matches) setMobileOpen(false);
      };
      document.addEventListener("keydown", onKey);
      mq.addEventListener("change", onMq);
      return () => {
        Object.assign(body, prev);
        window.scrollTo(0, y);
        document.removeEventListener("keydown", onKey);
        mq.removeEventListener("change", onMq);
      };
    };

    // ── Desktop menus ───────────────────────────────────────────────────────────────────────────────────────────

    // While a menu is open: an outside click closes it; Escape closes it and returns focus to its trigger. Returns the
    // function that stops watching.
    const watchOutside = (id) => {
      const onPointer = (e) => {
        if (!nav.contains(e.target)) setOpen(null);
      };
      const onKey = (e) => {
        if (e.key === "Escape") {
          triggers[id].focus();
          setOpen(null);
        }
      };
      document.addEventListener("pointerdown", onPointer);
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("pointerdown", onPointer);
        document.removeEventListener("keydown", onKey);
      };
    };

    let hoverTimer = 0;
    let openedByHover = false;

    const toggle = (id) => {
      window.clearTimeout(hoverTimer);
      if (open === id && openedByHover) {
        openedByHover = false; // pinned
        return;
      }
      openedByHover = false;
      setOpen(open === id ? null : id);
    };

    const onTriggerEnter = (id) => (e) => {
      if (e.pointerType !== "mouse") return;
      window.clearTimeout(hoverTimer);
      if (open === id) return;
      // Moving on from a menu that was pinned open keeps the next one pinned: what counts is the menu that was open
      // when the pointer came in.
      const wasOpen = open;
      hoverTimer = window.setTimeout(() => {
        openedByHover = wasOpen === null || openedByHover;
        setOpen(id);
      }, 180);
    };

    const onNavEnter = (e) => {
      if (e.pointerType === "mouse") window.clearTimeout(hoverTimer);
    };

    const onNavLeave = (e) => {
      if (e.pointerType !== "mouse") return;
      window.clearTimeout(hoverTimer);
      if (!open || !openedByHover) return;
      hoverTimer = window.setTimeout(() => {
        openedByHover = false;
        setOpen(null);
      }, 300);
    };

    // Keyboard order: the panels sit after the pill in the markup (the pill's backdrop blur would otherwise become
    // their containing block), so Tab from an open trigger moves into its panel, Shift+Tab from the panel's first link
    // returns to the trigger, and Tab from its last link closes it and moves on to the next nav item.
    const onNavKeyDown = (e) => {
      if (e.key !== "Tab" || !open) return;
      const panel = panels[open];
      const trigger = triggers[open];
      const items = Array.from(panel.querySelectorAll("a[href], button:not([disabled])")).filter(
        (el) => el.getClientRects().length > 0
      );
      if (!items.length) return;
      const t = e.target;
      if (t === trigger && !e.shiftKey) {
        e.preventDefault();
        items[0].focus();
      } else if (panel.contains(t) && e.shiftKey && t === items[0]) {
        e.preventDefault();
        trigger.focus();
      } else if (panel.contains(t) && !e.shiftKey && t === items[items.length - 1]) {
        e.preventDefault();
        const next = trigger.closest("li")?.nextElementSibling?.querySelector("a, button");
        next?.focus();
        setOpen(null);
      }
    };

    // ── Render ──────────────────────────────────────────────────────────────────────────────────────────────────

    const isHidden = () => hidden && !open && !mobileOpen;

    const render = () => {
      header.classList.toggle("Header_scrolled", scrolled);
      header.classList.toggle("Header_hidden", isHidden());
      header.classList.toggle("Header_onDark", onDarkHero && !scrolled && !mobileOpen);

      for (const id of ["solutions", "about"]) {
        triggers[id].classList.toggle("Header_open", open === id);
        triggers[id].setAttribute("aria-expanded", String(open === id));
        menus[id].setHidden(open !== id);
      }
      menuButton.setAttribute("aria-expanded", String(mobileOpen));

      if (!mobileOpen) {
        mobileMenu?.root.remove();
        mobileMenu = null;
        return;
      }
      const opening = !mobileMenu;
      if (opening) mobileMenu = createMobileMenu();
      for (const id of ["solutions", "about"]) {
        const { button, icon, body } = mobileMenu.groups[id];
        const expanded = mobileSection === id;
        button.setAttribute("aria-expanded", String(expanded));
        icon.setAttribute("src", url(expanded ? "/icons/minus.svg" : "/icons/plus.svg"));
        if (expanded) body.setAttribute("data-open", "true");
        else body.removeAttribute("data-open");
      }
      if (opening) {
        header.appendChild(mobileMenu.root);
        mobileMenu.close.focus();
      }
    };

    // What follows from a change of state, after the page shows it.
    let watching = null; // the desktop menu being watched for an outside click and Escape
    let stopWatching = null;
    let unlockPage = null; // set while the page is locked behind the phone menu
    const afterRender = () => {
      if (open !== watching) {
        stopWatching?.();
        stopWatching = open ? watchOutside(open) : null;
        watching = open;
        if (!open) openedByHover = false;
      }
      if (mobileOpen !== (unlockPage !== null)) {
        unlockPage?.();
        unlockPage = mobileOpen ? lockPage() : null;
      }
      document.documentElement.toggleAttribute("data-header-hidden", isHidden());
    };

    /** Call after every change of state. */
    function update() {
      render();
      afterRender();
    }

    // ── Scrolling ───────────────────────────────────────────────────────────────────────────────────────────────

    let lastY = window.scrollY;
    let ticking = false;
    const onFrame = () => {
      const y = window.scrollY;
      scrolled = y > 8;
      if (Math.abs(y - lastY) > 6) {
        hidden = y > lastY && y > 120;
        lastY = y;
      }
      ticking = false;
      update();
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onFrame);
      }
    };

    // ── Wiring ──────────────────────────────────────────────────────────────────────────────────────────────────

    onFrame();
    window.addEventListener("scroll", onScroll, { passive: true });

    nav.addEventListener("pointerenter", onNavEnter);
    nav.addEventListener("pointerleave", onNavLeave);
    nav.addEventListener("keydown", onNavKeyDown);
    for (const id of ["solutions", "about"]) {
      triggers[id].addEventListener("click", () => toggle(id));
      triggers[id].addEventListener("pointerenter", onTriggerEnter(id));
    }
    menuButton.addEventListener("click", () => {
      // Open the group that holds the current page (About Us pages: About Us), otherwise Our Solutions.
      mobileSection = inAbout ? "about" : "solutions";
      setMobileOpen(true);
    });
  }

  const header = document.querySelector(".Header_header");
  if (header) setUpHeader(header);
})();
