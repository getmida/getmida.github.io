// "Voice by Mida in action" (#in-action): the sample recovery call as a video, with its own player
// (css/sections/voicebymida/VoiceInAction.css).
//
// Before play the card shows a poster: the Voice by Mida logo, the call's first line, one line of description,
// Chinedu's fictional photo and a white play button. Sound never starts on its own: the call plays only when the
// visitor presses play (anywhere on the poster; the button is the accessible control). The poster then gives way to
// the player, and comes back when the call ends, rewound, ready to play again.
// The video (video/voice-by-mida-call.mp4, 80 s: the calling tone, the 01:15 call and the end card with the
// recorded promise to pay) carries the waveform, the speakers and the words as they are spoken, so the player adds
// only its chrome: the call header, and the controls (play/pause, the progress track split at the call's three
// steps, the time, sound). The steps fall where the voice AI agent asks for payment (14.6 s, "Can you make the
// payment this week?") and where the borrower agrees (49.2 s).
// Keyboard: Space (or K) toggles play anywhere in the player; the track is a native range input.
// Narrow cards: the video's own captions are too small to read there, so the current caption is repeated under the
// video as text, filling in word by word like the video's (the CSS shows it on narrow cards only).
(() => {
  "use strict";

  const { h, url } = Mida;

  const card = document.querySelector(".VoiceInAction_card");
  if (!card) return;

  const DURATION = 80.4; // seconds; replaced by the file's own duration once its metadata loads
  const SPLITS = [0, 14.6, 49.2]; // where each of the three steps starts, in seconds

  // The caption pages and the time each word is spoken, as in the video (each turn split at sentence ends).
  const CAPTIONS = [
    { at: 1.79, who: "agent", words: [[1.94, "Hello,"], [2.62, "am"], [2.84, "I"], [2.97, "speaking"], [3.41, "with"], [3.56, "Chinedu?"]] },
    { at: 4.71, who: "borrower", words: [[4.86, "Yes,"], [5.48, "speaking."]] },
    { at: 6.58, who: "agent", words: [[6.72, "I’m"], [7.02, "calling"], [7.39, "about"], [7.60, "your"], [7.73, "loan"], [8.01, "repayment"], [8.68, "of"], [8.99, "₦81,250,"], [11.79, "which"], [11.98, "was"], [12.17, "due"], [12.35, "on"], [12.49, "the"], [12.58, "25th"], [13.35, "of"], [13.50, "October."]] },
    { at: 14.46, who: "agent", words: [[14.61, "Can"], [14.82, "you"], [14.93, "make"], [15.12, "the"], [15.24, "payment"], [15.56, "this"], [15.75, "week?"]] },
    { at: 17.13, who: "borrower", words: [[17.28, "Ah,"], [17.81, "this"], [18.05, "week?"], [19.37, "I’m"], [19.62, "not"], [19.83, "sure."], [20.62, "Things"], [20.94, "have"], [21.15, "been"], [21.28, "a"], [21.44, "bit"], [21.63, "tight"], [21.89, "this"], [22.09, "month."]] },
    { at: 23.01, who: "agent", words: [[23.16, "I"], [23.44, "understand."], [24.60, "Is"], [24.82, "there"], [24.99, "a"], [25.07, "date"], [25.33, "that"], [25.48, "would"], [25.62, "work"], [25.87, "better"], [26.13, "for"], [26.28, "you?"]] },
    { at: 27.31, who: "borrower", words: [[27.46, "My"], [27.67, "salary"], [28.11, "usually"], [28.50, "comes"], [28.90, "in"], [29.03, "on"], [29.18, "the"], [29.31, "30th."], [30.36, "But"], [30.63, "sometimes"], [31.21, "it’s"], [31.41, "late,"], [31.98, "so"], [32.20, "I"], [32.35, "can’t"], [32.61, "promise."]] },
    { at: 33.75, who: "agent", words: [[33.90, "That’s"], [34.23, "okay."], [35.10, "If"], [35.31, "your"], [35.47, "salary"], [35.92, "comes"], [36.25, "in"], [36.37, "on"], [36.47, "the"], [36.56, "30th,"], [37.40, "could"], [37.58, "you"], [37.68, "pay"], [37.85, "that"], [38.06, "day?"]] },
    { at: 39.1, who: "borrower", words: [[39.25, "Is"], [39.43, "it"], [39.56, "the"], [39.65, "full"], [39.85, "amount?"], [41.29, "The"], [41.49, "whole"], [41.70, "81,250?"]] },
    { at: 43.97, who: "agent", words: [[44.12, "Yes,"], [44.86, "the"], [44.95, "amount"], [45.28, "due"], [45.49, "is"], [45.75, "₦81,250."]] },
    { at: 49.07, who: "borrower", words: [[49.22, "Okay…"], [50.41, "Yes,"], [50.88, "I"], [51.07, "think"], [51.30, "I"], [51.44, "can"], [51.66, "do"], [51.80, "the"], [51.95, "30th."]] },
    { at: 53.05, who: "agent", words: [[53.20, "Thank"], [53.52, "you,"], [53.71, "Chinedu."], [54.70, "Just"], [55.02, "to"], [55.12, "confirm,"], [56.08, "you’ll"], [56.25, "pay"], [56.64, "₦81,250"], [59.24, "on"], [59.40, "the"], [59.52, "30th"], [60.09, "of"], [60.21, "October."]] },
    { at: 61.07, who: "agent", words: [[61.22, "Is"], [61.43, "that"], [61.60, "right?"]] },
    { at: 62.46, who: "borrower", words: [[62.61, "Yes,"], [63.30, "that’s"], [63.59, "right."], [64.88, "The"], [65.06, "30th."]] },
    { at: 66.16, who: "agent", words: [[66.31, "Thank"], [66.61, "you."], [67.36, "I’ve"], [67.66, "noted"], [68.08, "that"], [68.21, "you’ll"], [68.39, "pay"], [68.77, "₦81,250"], [71.27, "on"], [71.43, "the"], [71.53, "30th"], [72.06, "of"], [72.17, "October."]] },
    { at: 73.03, who: "agent", words: [[73.18, "Have"], [73.44, "a"], [73.54, "good"], [73.73, "day."]] },
    { at: 74.64, who: "borrower", words: [[74.79, "Okay,"], [75.59, "thank"], [75.89, "you."], [76.99, "Bye."]] },
  ];

  const mmss = (s) => {
    const t = Math.max(0, Math.floor(s));
    return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };
  const clamp01 = (n) => Math.min(1, Math.max(0, n));

  /** The caption page on screen at `time`: the last one to have started, or null before the first. */
  function captionAt(time) {
    let page = -1;
    for (let i = 0; i < CAPTIONS.length && CAPTIONS[i].at <= time; i++) page = i;
    return page >= 0 ? CAPTIONS[page] : null;
  }

  // ── The elements ──
  const player = card.querySelector(".VoiceInAction_player");
  const video = player.querySelector(".VoiceInAction_video");
  const liveCaption = player.querySelector(".VoiceInAction_liveCaption");
  const toggleButton = player.querySelector(".VoiceInAction_toggle");
  const toggleIcon = toggleButton.querySelector("img");
  const seek = player.querySelector(".VoiceInAction_seek");
  const soundButton = player.querySelector(".VoiceInAction_sound");
  const soundIcon = soundButton.querySelector("img");
  const poster = card.querySelector(".VoiceInAction_poster");
  const bigPlay = poster.querySelector(".VoiceInAction_bigPlay");

  // "00:00 / 01:20" is three text nodes: the time, " / ", the length.
  const [timeText, , lengthText] = Array.from(player.querySelector(".VoiceInAction_time").childNodes).filter(
    (node) => node.nodeType === Node.TEXT_NODE
  );

  // The progress track: one segment per step, each with the part played so far. `grow` and `scale` are the styles
  // as last written (the page starts with these), so that a redraw writes a style only when it changes.
  const segments = Array.from(player.querySelectorAll(".VoiceInAction_segment"), (segment, i) => ({
    segment,
    played: segment.querySelector(".VoiceInAction_played"),
    grow: String((SPLITS[i + 1] ?? DURATION) - SPLITS[i]),
    scale: "scaleX(0)",
  }));

  // The repeated caption as it stands in the page: the speaker's label, then one span per word. They are kept from
  // one caption page to the next and rewritten in place.
  let speaker = null;
  const wordSpans = [];

  // ── State ──
  const state = {
    started: false, // the player is showing (false: the poster)
    playing: false,
    muted: false,
    time: 0, // seconds
    duration: DURATION,
  };
  // Focus follows the swap: to the player's button on play, back to the poster's when the call ends.
  let moveFocus = false;
  let raf = 0;
  // The seek input's value as last seen in an event or written by render() (as written: the browser rounds what
  // the input holds to its step). A change is acted on only when the input's value differs from it.
  let seekSeen = seek.value;

  // ── Drawing ──

  /** Writes an attribute only when it changes. */
  function setAttr(el, name, value) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  /** Writes a text node only when it changes. */
  function setText(node, text) {
    if (node.data !== text) node.data = text;
  }

  function renderCaption() {
    const caption = captionAt(state.time);
    if (!caption) {
      if (speaker) {
        liveCaption.replaceChildren();
        speaker = null;
        wordSpans.length = 0;
      }
      return;
    }

    const who = caption.who === "agent" ? "VoiceInAction_agent" : "VoiceInAction_borrower";
    const label = caption.who === "agent" ? "Voice AI agent:" : "Borrower:";
    if (!speaker) speaker = liveCaption.appendChild(h("span", { class: who }, label));
    else {
      setAttr(speaker, "class", who);
      setText(speaker.firstChild, label);
    }

    while (wordSpans.length > caption.words.length) wordSpans.pop().remove();
    caption.words.forEach(([at, word], i) => {
      const spoken = at <= state.time ? "VoiceInAction_spoken" : "VoiceInAction_unspoken";
      if (i === wordSpans.length) {
        // two text nodes: the space, then the word
        wordSpans.push(liveCaption.appendChild(h("span", { class: spoken }, " ", word)));
      } else {
        setAttr(wordSpans[i], "class", spoken);
        setText(wordSpans[i].lastChild, word);
      }
    });
  }

  function renderProgress() {
    const { time, duration } = state;
    SPLITS.forEach((from, i) => {
      const to = SPLITS[i + 1] ?? duration;
      const part = segments[i];
      const grow = String(to - from);
      if (grow !== part.grow) part.segment.style.flexGrow = part.grow = grow;
      const scale = `scaleX(${clamp01((time - from) / (to - from))})`;
      if (scale !== part.scale) part.played.style.transform = part.scale = scale;
    });

    setAttr(seek, "max", String(duration));
    setAttr(seek, "aria-valuetext", `${mmss(time)} of ${mmss(duration)}`);
    // The input's value, and its value attribute with it.
    const value = String(Math.min(time, duration));
    if (seek.value !== value) {
      seek.value = value;
      seekSeen = value;
    }
    if (seek.defaultValue !== value) seek.defaultValue = value;

    setText(timeText, mmss(time));
    setText(lengthText, mmss(duration));
  }

  /** Makes the page show the state. */
  function render() {
    const { started, playing, muted } = state;
    renderCaption();
    setAttr(toggleButton, "aria-label", playing ? "Pause the sample call" : "Play the sample call");
    setAttr(toggleIcon, "src", url(playing ? "/icons/pause-filled-white-16.svg" : "/icons/play-filled-white-16.svg"));
    renderProgress();
    setAttr(soundButton, "aria-label", muted ? "Turn sound on" : "Turn sound off");
    setAttr(soundIcon, "src", url(muted ? "/icons/volume-x-18.svg" : "/icons/volume-2-18.svg"));
    // The player sits under the poster until play is pressed; whichever of the two is not showing is inert.
    player.toggleAttribute("inert", !started);
    poster.toggleAttribute("inert", started);
    if (started) card.setAttribute("data-started", "true");
    else card.removeAttribute("data-started");
  }

  /** Changes the state, redraws, then does what follows from the change. */
  function setState(changes) {
    const before = { ...state };
    Object.assign(state, changes);
    render();

    if (before.playing && !state.playing) cancelAnimationFrame(raf);
    if (state.started !== before.started && moveFocus) {
      moveFocus = false;
      (state.started ? toggleButton : bigPlay).focus({ preventScroll: true });
    }
    if (state.muted !== before.muted) video.muted = state.muted;
    // Smooth progress while playing (timeupdate alone fires only about four times a second).
    if (state.playing && !before.playing) raf = requestAnimationFrame(tick);
  }

  function tick() {
    setState({ time: video.currentTime });
    raf = requestAnimationFrame(tick);
  }

  // ── Playing ──

  const notPlaying = () => setState({ playing: false });

  // Called straight from the click, so the browser lets the call play with sound.
  function start() {
    if (state.started) return;
    moveFocus = true;
    video.play().catch(notPlaying);
    setState({ started: true });
  }

  // The call has ended: back to the poster, rewound, so pressing play starts it again from the top.
  function backToPoster() {
    video.currentTime = 0;
    moveFocus = true;
    setState({ time: 0, started: false });
  }

  function toggle() {
    if (video.paused) video.play().catch(notPlaying);
    else video.pause();
  }

  function seekTo() {
    if (seek.value === seekSeen) return;
    seekSeen = seek.value;
    const t = Number(seek.value);
    video.currentTime = t;
    setState({ time: t });
  }

  video.muted = state.muted;

  video.addEventListener("click", toggle);
  video.addEventListener("play", () => setState({ playing: true }));
  video.addEventListener("pause", notPlaying);
  video.addEventListener("ended", backToPoster);
  video.addEventListener("timeupdate", () => setState({ time: video.currentTime }));
  video.addEventListener("loadedmetadata", () => {
    const d = video.duration;
    if (Number.isFinite(d) && d > 0) setState({ duration: d });
  });

  player.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key.toLowerCase() !== "k") return;
    if (e.target.closest("button")) return; // buttons handle Space themselves
    e.preventDefault();
    toggle();
  });

  toggleButton.addEventListener("click", toggle);
  seek.addEventListener("input", seekTo);
  seek.addEventListener("change", seekTo);
  soundButton.addEventListener("click", () => setState({ muted: !state.muted }));

  // The poster: pressing anywhere on it plays the call; the button is the accessible control (its click arrives
  // here too).
  poster.addEventListener("click", start);
  // A click on the button itself goes no further than the document.
  document.addEventListener("click", (e) => {
    if (bigPlay.contains(e.target)) e.stopPropagation();
  });
})();
