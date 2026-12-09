// The sample recovery call in the Voice by Mida hero (css/sections/voicebymida/VoiceHero.css).
//
// Sample data: a fictional borrower and a masked loan, the page's one sample call: Chinedu O., loan ••4417,
// ₦81,250 due on 25 October, promise to pay on 30 October. The lines are quoted word for word from that call; the
// loop skips from the request for payment to Chinedu agreeing. Nothing claims to be live; the alt text says it is
// a sample. The page holds the still frame: "…Can you make" spoken, "the payment this week?" still to come.
// Motion (one loop of about 18s): the call carries on from the still frame. The waveform moves while someone
// speaks, caption words fill in as they are spoken, the borrower answers, the agent confirms, the step marker moves
// to Record the outcome, and when the call ends the outcome slot fills with the promise to pay (the chip scales in,
// 200ms). Then the window slides up and away and a new window comes forward as the next call (600ms, ease-out).
// No Pause button (owner, 29 Nov 2026): the owner accepts the WCAG 2.2.2 shortfall. The call stops while the hero
// is off screen or the tab is hidden. Reduced motion: the still frame, and this script does nothing. No sound.
// Accessibility: the composition is one image with alt text; its UI text is hidden from screen readers.
(() => {
  "use strict";

  const { h, svg, url } = Mida;

  const LINES = [
    { who: "agent", text: "Hello, am I speaking with Chinedu?" },
    { who: "borrower", text: "Yes, speaking." },
    {
      who: "agent",
      text: "I’m calling about your loan repayment of ₦81,250, which was due on the 25th of October. Can you make the payment this week?",
    },
    { who: "borrower", text: "Okay… Yes, I think I can do the 30th." },
    { who: "agent", text: "Thank you. I’ve noted that you’ll pay ₦81,250 on the 30th of October." },
  ];
  const WORDS = LINES.map((l) => l.text.split(" "));
  const SPEAKER = { agent: "Voice AI agent", borrower: "Borrower" };
  const STEPS = ["Remind", "Ask for payment", "Record the outcome"];

  // Waveform: 84 bars, 3 wide, across 600px. Each bar's peak while it moves (--k), as a multiple of its drawn height,
  // is kept inside the 72px row; --d staggers the bars.
  const BARS = [
    6, 18, 10, 9, 14, 23, 25, 22, 21, 13, 27, 18, 42, 18, 28, 18, 34, 36, 44, 41, 27, 25, 28, 57, 23, 54, 26, 30, 36,
    57, 53, 46, 36, 29, 54, 33, 70, 27, 38, 29, 55, 50, 59, 49, 31, 37, 36, 68, 28, 54, 25, 37, 37, 58, 47, 40, 27, 28,
    49, 29, 53, 20, 23, 22, 41, 33, 38, 28, 16, 24, 21, 36, 15, 23, 11, 18, 15, 22, 15, 12, 6, 9, 16, 9,
  ];
  const SWING = [0.55, 1.35, 0.75, 1.2, 0.6, 1.5, 0.85];
  const BAR_STYLE = BARS.map((height, i) => {
    const k = Math.min(SWING[i % SWING.length], 72 / height).toFixed(2);
    return `height:${height}px;--k:${k};--d:${(i * 53) % 420}ms`;
  });

  // Timeline in ms. Words are spoken 300ms apart; the line after next starts 550ms after a line ends.
  const WORD = 300;
  const GAP = 550;
  const SEGMENTS = (() => {
    let start = 0;
    return [2, 3, 4].map((line) => {
      const seg = { line, start, end: start + WORDS[line].length * WORD };
      start = seg.end + GAP;
      return seg;
    });
  })();
  const CALL_END = SEGMENTS[2].end;
  const LEAVE = CALL_END + 2800; // the window slides away
  const LOOP = LEAVE + 300; // the next call comes forward
  const STILL_T = 19 * WORD; // the still frame: "…Can you make" spoken, "the payment this week?" still to come
  // The timer reads 00:13 at the still frame, as the call's own timer does there (the player's video counts from when
  // the call connects).
  const CALL_START_SECONDS = 13.5 - STILL_T / 1000;

  /** What the window shows t ms into the loop:
   *  line: the current caption line (index into LINES); spoken: words of it spoken so far; bars: waveform bars spoken
   *  so far; speaking; now: the step in progress (0–2), or 3 once the call has ended; ended; leaving; seconds. */
  function frameAt(t) {
    const seg = SEGMENTS.find((s, i) => t < (SEGMENTS[i + 1]?.start ?? Infinity)) ?? SEGMENTS[2];
    const n = WORDS[seg.line].length;
    const spoken = Math.max(0, Math.min(n, Math.floor((t - seg.start) / WORD)));
    const frac = Math.max(0, Math.min(1, (t - seg.start) / (seg.end - seg.start)));
    const ended = t >= CALL_END;
    return {
      line: seg.line,
      spoken,
      bars: Math.round(frac * BARS.length),
      speaking: t >= seg.start && t < seg.end,
      now: ended ? 3 : seg.line === 4 ? 2 : 1,
      ended,
      leaving: t >= LEAVE,
      seconds: Math.floor(CALL_START_SECONDS + Math.min(t, CALL_END) / 1000),
    };
  }

  /* The still frame (the page's markup, and reduced motion): 53 of the 84 bars spoken. */
  const STILL = { ...frameAt(STILL_T), bars: 53, speaking: false };

  const sig = (f) => `${f.line}|${f.spoken}|${f.bars}|${f.speaking}|${f.now}|${f.ended}|${f.leaving}|${f.seconds}`;
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  // ── Small DOM helpers ──

  /** Sets an element's classes (names that are not strings are skipped); with none, there is no class attribute. */
  function setClass(el, ...names) {
    const value = names.filter(Boolean).join(" ");
    if (!value) el.removeAttribute("class");
    else if (el.getAttribute("class") !== value) el.setAttribute("class", value);
  }

  /** Writes the text of an element that holds nothing but text, keeping its text node. */
  function setText(el, text) {
    if (!el.firstChild) el.append(text);
    else if (el.firstChild.data !== text) el.firstChild.data = text;
  }

  /** A text node that is only there while it has text: made (before `next`) when its text appears, changed in place,
   *  removed when it has none. Returns the node, or null. */
  function syncTextNode(parent, node, text, next) {
    if (!text) {
      node?.remove();
      return null;
    }
    if (!node) return parent.insertBefore(document.createTextNode(text), next);
    if (node.data !== text) node.data = text;
    return node;
  }

  const doneMark = () => h("img", { src: url("/icons/check-voice-navy-14.svg"), alt: "", width: "14", height: "14" });

  const checkIcon = (stroke) =>
    svg(
      "svg",
      { width: "14", height: "14", viewBox: "0 0 14 14", fill: "none", "aria-hidden": "true" },
      svg("path", {
        d: "M11.667 3.5 5.25 9.917 2.333 7",
        stroke,
        "stroke-width": "1.5",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      })
    );

  // ── The call window ──

  /** A new call window. Everything that changes during a call is left for render() to fill in. */
  function createWindow() {
    return h(
      "div",
      { class: "VoiceHero_window", "aria-hidden": "true" },
      h(
        "div",
        { class: "VoiceHero_topbar" },
        h(
          "div",
          { class: "VoiceHero_identity" },
          h(
            "span",
            { class: "VoiceHero_iconCircle" },
            h("img", { src: url("/icons/audio-lines-cyan-20.svg"), alt: "", width: "20", height: "20" })
          ),
          h(
            "span",
            { class: "VoiceHero_name" },
            h("span", { class: "VoiceHero_product" }, "Voice by Mida"),
            h("span", { class: "VoiceHero_muted13" }, "Recovery call · on the lender’s behalf")
          )
        ),
        h(
          "div",
          { class: "VoiceHero_topRight" },
          h(
            "span",
            { class: "VoiceHero_status" },
            h("span", { class: "VoiceHero_liveDot" }),
            h("span", { class: "VoiceHero_statusLabel" }),
            h("span", { class: "VoiceHero_timer" })
          )
        )
      ),
      h(
        "div",
        { class: "VoiceHero_callBody" },
        h(
          "div",
          { class: "VoiceHero_transcript" },
          h(
            "div",
            { class: "VoiceHero_borrower" },
            h("span", { class: "VoiceHero_borrowerName" }, "Chinedu O."),
            h("span", { class: "VoiceHero_muted13" }, "Loan ••4417 · 31–60 days past due")
          ),
          h(
            "div",
            { class: "VoiceHero_wave" },
            BAR_STYLE.map((style) => h("span", { style }))
          ),
          h("div", { class: "VoiceHero_captions" })
        ),
        h(
          "div",
          { class: "VoiceHero_rail" },
          h("span", { class: "VoiceHero_muted13m" }, "On this call"),
          h(
            "ol",
            { class: "VoiceHero_steps" },
            STEPS.map((name) =>
              h(
                "li",
                { class: "VoiceHero_step" },
                h("span", { class: "VoiceHero_marker" }),
                h("span", { class: "VoiceHero_stepName" }, name)
              )
            )
          ),
          h("span", { class: "VoiceHero_divider" }),
          h(
            "div",
            { class: "VoiceHero_outcome" },
            h("span", { class: "VoiceHero_muted13m" }, "Outcome"),
            h(
              "div",
              { class: "VoiceHero_slot" },
              h("span", { class: "VoiceHero_muted13" }, "Recorded when the call ends:"),
              h(
                "span",
                { class: "VoiceHero_chips" },
                h("span", { class: "VoiceHero_chip" }, "Promise to pay"),
                h("span", { class: "VoiceHero_chip" }, "Callback requested")
              )
            )
          )
        )
      )
    );
  }

  /** The parts of a call window that render() works on. `cycle`: which call this is (0: the window in the page).
   *  `lines`: the caption lines on show, by key; `speech`: the pieces of the current line's text. */
  function viewOf(win, cycle) {
    const wave = win.querySelector(".VoiceHero_wave");
    return {
      win,
      cycle,
      status: win.querySelector(".VoiceHero_status"),
      statusLabel: win.querySelector(".VoiceHero_statusLabel"),
      timer: win.querySelector(".VoiceHero_timer"),
      wave,
      bars: Array.from(wave.children),
      captions: win.querySelector(".VoiceHero_captions"),
      lines: new Map(),
      speech: null,
      steps: Array.from(win.querySelectorAll(".VoiceHero_step")),
      slot: win.querySelector(".VoiceHero_slot"),
    };
  }

  /** The window in the page, which shows the still frame: its two earlier lines and its current line, whose text is
   *  the spoken words, a space and the words to come (in their own span). */
  function adoptWindow(win) {
    const view = viewOf(win, 0);
    const [older, newer] = win.querySelectorAll(".VoiceHero_earlier");
    const current = win.querySelector(".VoiceHero_current");
    const text = current.querySelector(".VoiceHero_currentText");
    const ahead = text.querySelector(".VoiceHero_ahead");
    view.lines.set(`earlier ${STILL.line - 2}`, older);
    view.lines.set(`earlier ${STILL.line - 1}`, newer);
    view.lines.set(`current ${STILL.line}`, current);
    view.speech = { text, said: text.firstChild, gap: ahead.previousSibling, ahead };
    return view;
  }

  function earlierLine(i) {
    return h(
      "div",
      { class: "VoiceHero_earlier" },
      h("span", { class: "VoiceHero_earlierWho" }, SPEAKER[LINES[i].who]),
      h("span", { class: "VoiceHero_earlierText" }, LINES[i].text)
    );
  }

  /** The current line, without its text. It fades in (currentIn), except the still frame's line on the first call. */
  function currentLine(line, cycle) {
    const who = LINES[line].who;
    const whoClass = who === "agent" ? "VoiceHero_currentWho VoiceHero_agentWho" : "VoiceHero_currentWho";
    return h(
      "div",
      { class: cycle + line > 2 ? "VoiceHero_current VoiceHero_currentIn" : "VoiceHero_current" },
      h("span", { class: whoClass }, SPEAKER[who]),
      h("span", { class: "VoiceHero_currentText" })
    );
  }

  /** Captions: the two lines before the current one (the older one dimmer), then the current line. A line that stays
   *  on show keeps its element; a line that becomes an earlier line is a new element, written out in full. */
  function renderCaptions(view, line, spoken) {
    const wanted = new Map();
    [line - 2, line - 1].forEach((i, k) => {
      const el = view.lines.get(`earlier ${i}`) ?? earlierLine(i);
      setClass(el, "VoiceHero_earlier", k === 0 && "VoiceHero_older");
      wanted.set(`earlier ${i}`, el);
    });
    let current = view.lines.get(`current ${line}`);
    if (!current) {
      current = currentLine(line, view.cycle);
      view.speech = { text: current.querySelector(".VoiceHero_currentText"), said: null, gap: null, ahead: null };
    }
    wanted.set(`current ${line}`, current);

    for (const [key, el] of view.lines) if (!wanted.has(key)) el.remove();
    let next = null;
    for (const el of Array.from(wanted.values()).reverse()) {
      if (el.parentNode !== view.captions) view.captions.insertBefore(el, next);
      next = el;
    }
    view.lines = wanted;

    // The current line: spoken words in white, then a space and the words still to come, dimmed.
    const words = WORDS[line];
    const said = words.slice(0, spoken).join(" ");
    const ahead = words.slice(spoken).join(" ");
    const { speech } = view;
    if (!ahead) {
      speech.ahead?.remove();
      speech.ahead = null;
    } else if (!speech.ahead) {
      speech.ahead = speech.text.appendChild(h("span", { class: "VoiceHero_ahead" }, ahead));
    } else {
      setText(speech.ahead, ahead);
    }
    speech.gap = syncTextNode(speech.text, speech.gap, said && ahead ? " " : "", speech.ahead);
    speech.said = syncTextNode(speech.text, speech.said, said, speech.gap ?? speech.ahead);
  }

  /** A step of the rail: done (a check in its marker), now (the "Now" tag after its name) or next. */
  function renderStep(step, state) {
    step.setAttribute("data-state", state);
    const marker = step.querySelector(".VoiceHero_marker");
    const mark = marker.firstElementChild;
    if (state === "done" && !mark) marker.append(doneMark());
    else if (state !== "done" && mark) mark.remove();
    const tag = step.querySelector(".VoiceHero_nowTag");
    if (state === "now" && !tag) step.append(h("span", { class: "VoiceHero_nowTag" }, "Now"));
    else if (state !== "now" && tag) tag.remove();
  }

  /** The outcome slot fills when the call ends: its two spans become the promise-to-pay chip and a note. (A call ends
   *  once: the next call has a new window.) */
  function renderOutcome(slot, ended) {
    if (!ended || slot.classList.contains("VoiceHero_slotDone")) return;
    const [chip, note] = slot.children;
    setClass(slot, "VoiceHero_slot", "VoiceHero_slotDone");
    setClass(chip, "VoiceHero_chipDone");
    chip.replaceChildren(checkIcon("#13B9DD"), "Promise to pay · 30 Oct");
    setClass(note, "VoiceHero_muted13");
    note.replaceChildren("Recorded when the call ended.");
  }

  /** Makes a window show a frame. */
  function render(view, frame) {
    const { line, spoken, bars, speaking, now, ended, leaving, seconds } = frame;
    const who = LINES[line].who;

    setClass(view.win, "VoiceHero_window", view.cycle > 0 && "VoiceHero_entering", leaving && "VoiceHero_leaving");
    setClass(view.status, "VoiceHero_status", ended ? "VoiceHero_statusEnded" : "VoiceHero_statusLive");
    setText(view.statusLabel, ended ? "Call ended" : "On call");
    setText(view.timer, mmss(seconds));

    setClass(view.wave, "VoiceHero_wave", who === "borrower" && "VoiceHero_waveBorrower");
    if (speaking) view.wave.setAttribute("data-speaking", "true");
    else view.wave.removeAttribute("data-speaking");
    view.bars.forEach((bar, i) => setClass(bar, i < bars && "VoiceHero_on"));

    renderCaptions(view, line, spoken);

    view.steps.forEach((step, i) => renderStep(step, i < now ? "done" : i === now ? "now" : "next"));
    renderOutcome(view.slot, ended);
  }

  // ── Playing the call ──

  function play(wrap) {
    let frame = STILL;
    let cycle = 0;
    let view = adoptWindow(wrap.querySelector(".VoiceHero_window"));

    const update = () => {
      if (cycle === view.cycle) {
        render(view, frame);
        return;
      }
      // The next call: a new window takes the place of the one that left.
      const next = viewOf(createWindow(), cycle);
      render(next, frame);
      view.win.replaceWith(next.win);
      view = next;
    };
    update(); // motion is on: the status dot pulses

    let inView = true;
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
    });
    io.observe(wrap);

    let t = STILL_T;
    let last = performance.now();
    let shown = sig(STILL);
    const tick = (now) => {
      const dt = Math.min(100, now - last); // no jump after a background tab
      last = now;
      if (inView && !document.hidden) {
        let changed = false;
        t += dt;
        if (t >= LOOP) {
          t = 0;
          cycle += 1;
          changed = true;
        }
        const f = frameAt(t);
        const s = sig(f);
        if (s !== shown) {
          shown = s;
          frame = f;
          changed = true;
        }
        if (changed) update();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  for (const wrap of document.querySelectorAll(".VoiceHero_callWrap")) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) continue; // the still frame stays
    play(wrap);
  }
})();
