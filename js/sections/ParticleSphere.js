// Particle sphere ("globe") behind the home page hero, drawn on the hero's <canvas class="HeroL5_globe">.
//
// Figma, 1440×840 frame: sphere r 630, centre (720, 1080), so the cap rises from the bottom edge with its top 25px
// above the bottom of the CTAs. A white radial light fills it (0.95 → 0.70 @55% → 0.25 @85% → 0). ~2,100 visible
// navy-900 points in four depth tiers (front = bigger + more opaque):
//   1.2px @ 13% · 1.6px @ 25% · 2.0px @ 42% · 2.4px @ 63%
// Pink-500 signal points, halo at 25%.
//
// Motion: turns about its vertical axis once every ~60s (linear). Signals ride the rotation and fade out as they
// turn behind the horizon. Three signal behaviours:
//   "blink": ~14 on screen, r 3 core + r 9 halo, each blinking on and off on its own slow cycle. Fixed layout.
//   "pulse": ~9 on screen, sized by depth: small (4px core / 12px halo) near the edges and horizon, medium (6/18)
//     mid-sphere, large (8/26) toward the front, growing and shrinking as they turn. They stay lit and their halos
//     pulse in turn (scale 1 → 1.6, staggered over ~3s). No signal within 80px below the CTAs. Placed at random on
//     each load: signals are abstract, never locations or a coverage map.
//   "network" (the homepage hero): 16 pink signals (sized by depth as in "pulse") and 46 small navy network nodes,
//     each linked to its 3 nearest neighbours within 0.6 rad. Chains fire along the surface: a new one every
//     0.38–0.9s while fewer than 5 hops are running; each hop takes 0.42s + 0.9s per radian, with a pink-600 pulse
//     head; on arrival the point pings (pink-500 ring 4 → 22px over 0.9s; nodes flash pink for 1.1s, signals' halos
//     swell for 0.9s), the link leaves a pink-300 trail that fades over 2.6s, and the chain carries on (75%) for up
//     to 5 hops. Points are random each load and sit only in the band below the 80px clear zone. Reduced motion /
//     low power: a still frame with a few links. No vendor, place or data-flow meaning.
// Canvas 2D (no WebGL dependency): only the front hemisphere is drawn, ~2k squares a frame, at DPR ≤ 2.
// Pauses off-screen. prefers-reduced-motion, and low-power devices (≤2 cores / ≤2GB, or the first seconds running
// under ~36fps, e.g. battery saver), get one still frame with every signal lit (the frame as drawn).
// Mobile: smaller sphere, and fewer points because density stays constant.
//
// The arithmetic below decides every pixel: change its order or its number types and the picture changes.
(() => {
  "use strict";

  const TURN_S = 60;
  const POINTS_AT_630 = 13500; // full-sphere count at r 630 → ≈2,100 visible in the Figma frame
  // Signals on the whole band; about half face the viewer at any time.
  //   blink: ~60% of the facing ones are lit → ~10 visible. pulse: all facing ones lit → ~9.
  // A smaller globe (mobile) gets proportionally fewer, down to `min`.
  const SIGNALS = { blink: { count: 32, min: 14 }, pulse: { count: 18, min: 8 } };
  // pulse: [depth z, core r, halo r] anchors, interpolated (S 4/12 · M 6/18 · L 8/26 px diameters).
  const SIGNAL_DEPTH = [
    [0.3, 2, 6],
    [0.6, 3, 9],
    [0.9, 4, 13],
  ];
  const signalSize = (z) => {
    const d = SIGNAL_DEPTH;
    if (z <= d[0][0]) return [d[0][1], d[0][2]];
    for (let k = 0; k < d.length - 1; k++) {
      if (z <= d[k + 1][0]) {
        const f = (z - d[k][0]) / (d[k + 1][0] - d[k][0]);
        return [d[k][1] + (d[k + 1][1] - d[k][1]) * f, d[k][2] + (d[k + 1][2] - d[k][2]) * f];
      }
    }
    const e = d[d.length - 1];
    return [e[1], e[2]];
  };
  const CLEAR_BELOW_CTAS = 80; // pulse: no signal within 80px below the CTAs
  const PULSE_S = 3; // pulse: each halo pulses once every 3s, phases spread so they go in turn
  const PULSE_ON = 0.4; // fraction of the cycle spent growing and shrinking
  // [depth z, size px, alpha] anchors, interpolated between (no popping as points turn toward the viewer).
  const DEPTH = [
    [0.15, 1.2, 0.13],
    [0.42, 1.6, 0.25],
    [0.65, 2.0, 0.42],
    [0.85, 2.4, 0.63],
  ];
  const LUT = 64;
  const SIZE = new Float32Array(LUT);
  const ALPHA = new Float32Array(LUT);
  for (let i = 0; i < LUT; i++) {
    const z = i / (LUT - 1);
    let k = 0;
    while (k < DEPTH.length - 2 && z > DEPTH[k + 1][0]) k++;
    const [z0, s0, a0] = DEPTH[k];
    const [z1, s1, a1] = DEPTH[k + 1];
    const f = Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
    SIZE[i] = s0 + (s1 - s0) * f;
    ALPHA[i] = a0 + (a1 - a0) * f;
  }

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // Seeded PRNG: fixed seed = same signals on every load (blink); random seed per load, stable across resizes (pulse).
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Globe text timings: one line every 1.5s in a fixed order, each holding ≈3.3s, in over 320ms (ease-out from 90%
  // scale) and out over 280ms. At most 3 lines on desktop, 2 on tablet, 1 on phones.
  const TAG = { enter: 320, exit: 280 };
  // Where a line sits relative to its point: beside it ("right" / "left" of the point), or centred "above" / "below"
  // it. Lines above/below re-centre on their point every frame, clamped to the margins, so they can follow it as the
  // globe turns even on narrow screens.
  const hit = (a, b, pad) =>
    !(a.x + a.w + pad < b.x || b.x + b.w + pad < a.x || a.y + a.h + pad < b.y || b.y + b.h + pad < a.y);

  // "network" mode (signal network): counts and timings from the approved prototype.
  const NET = {
    signals: 16,
    nodes: 46,
    neighbours: 3,
    maxAngle: 0.6, // rad: only nearby points link, along the surface
    maxHops: 5, // running at once
    chainHops: 5, // per chain
    carryOn: 0.75, // chance a chain continues from the point it reached
    nextChainMs: [380, 900],
    hopMs: (angle) => 420 + angle * 900,
    trailMs: 2600,
    pingMs: 900,
    nodeFlashMs: 1100,
    signalFlashMs: 900,
  };
  const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  function slerp(a, b, t) {
    const om = angleBetween(a, b);
    if (om < 1e-4) return a;
    const so = Math.sin(om), k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }

  /**
   * Draw the globe on `canvas`, which must be a direct child of the section it fills (it sizes itself to its parent).
   *  - anchorSelector: the element (inside the section) the globe rises beneath: its top sits just under this
   *    element's bottom edge.
   *  - signalMode: "blink" (default), "pulse" or "network".
   *  - labels: network mode only, [{ line, name }]: short lines that pop out of points on the globe ("globe text").
   *    They need their layer in the page: an empty <div class="{labelClassNames.layer}" aria-hidden="true"> right
   *    after the canvas.
   *  - labelClassNames: { layer, chip, line, name }, the class names of the label layer and of the chips created in
   *    it (one per line shown).
   */
  function particleSphere(canvas, { anchorSelector, signalMode = "blink", labels, labelClassNames }) {
    const section = canvas.parentElement;
    const anchor = section.querySelector(anchorSelector);
    const ctx = canvas.getContext("2d");
    if (!ctx || !anchor) return;
    const hasLabels = signalMode === "network" && labels && labelClassNames;
    const layer = hasLabels ? section.querySelector(`:scope > .${labelClassNames.layer}`) : null;

    const css = getComputedStyle(document.documentElement);
    const navy = css.getPropertyValue("--navy-900").trim() || "#002343";
    const pink = css.getPropertyValue("--pink-500").trim() || "#ed0f84";
    const pink300 = css.getPropertyValue("--pink-300").trim() || "#f791c6";
    const pink600 = css.getPropertyValue("--pink-600").trim() || "#d10c76";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lowPower = (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2;
    const still = () => reduced.matches || lowPower;

    let W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
    let px = new Float32Array(0), py = new Float32Array(0), pz = new Float32Array(0);
    let signals = []; // { i, period, phase }

    let anchorBottom = 0;
    let built = "";
    const seed = signalMode === "blink" ? 2072731 : (Math.random() * 2 ** 32) | 0;

    // Signal network state (ms clock).
    let netNodes = []; // { v: [x, y, z], signal, flash, nb: [nodes], tag }
    let hops = []; // { a, b, t0, dur, h }
    let trails = []; // { a, b, t0 }
    let pings = []; // { n, t0 }
    let nextChain = 0;
    let clipTop = 0;

    // Globe text state (ms clock).
    let tags = []; // { el, node, side, w, h, t0, life }
    let seqIx = 0;
    let nextTag = 0;
    let sideL = 16, sideR = 0, guideBottom = 0, lastW = 0, fold = 0;

    function layout() {
      const sr = section.getBoundingClientRect();
      W = section.clientWidth;
      H = section.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);

      anchorBottom = anchor.getBoundingClientRect().bottom - sr.top;

      // Globe text bounds: below the lower guide (24px under the copy block), inside the grid's outer columns.
      guideBottom = anchorBottom + 24;
      // Bottom of the first screenful, in section coordinates (the section may be taller than the viewport).
      fold = Math.min(H, window.innerHeight - (sr.top + window.scrollY));
      const edge = section.querySelector("[data-globe-edge]")?.getBoundingClientRect();
      sideL = W > 700 && edge ? edge.left - sr.left + 8 : 16;
      sideR = W > 700 && edge ? edge.right - sr.left - 8 : W - 16;
      if (W !== lastW) {
        lastW = W;
        clearTags();
      }
      R = W >= 1024 ? Math.min(630, W * 0.4375) : W >= 640 ? W * 0.55 : W * 0.95;
      const top = anchorBottom + (W >= 1024 ? -25 : 20);
      cx = W / 2;
      cy = top + R;
      // Rebuild when the globe or the visible band moves (width, height, or the copy reflowing).
      const key = `${Math.round(R)}|${Math.round(cy)}|${Math.round(H)}`;
      if (key !== built) {
        built = key;
        build();
      }
    }

    // Fibonacci sphere. Rotation is about the vertical axis, so a point's height never changes: keep only the
    // band that can ever be on screen.
    function build() {
      const n = Math.round(POINTS_AT_630 * (R / 630) ** 2);
      const golden = Math.PI * (3 - Math.sqrt(5));
      const xs = [], ys = [], zs = [];
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n;
        const sy = cy - y * R;
        if (sy < -4 || sy > H + 4) continue;
        const r = Math.sqrt(1 - y * y);
        const phi = i * golden;
        xs.push(Math.cos(phi) * r);
        ys.push(y);
        zs.push(Math.sin(phi) * r);
      }
      px = Float32Array.from(xs);
      py = Float32Array.from(ys);
      pz = Float32Array.from(zs);

      if (signalMode === "network") {
        buildNetwork();
        return;
      }

      // Signals: spread over the visible cap, clear of the CTAs above and the bottom edge.
      const rand = rng(seed);
      const minY = signalMode === "pulse" ? anchorBottom + CLEAR_BELOW_CTAS : cy - R + 40;
      const pool = [];
      for (let i = 0; i < py.length; i++) {
        const sy = cy - py[i] * R;
        if (sy > minY && sy < H - 16) pool.push(i);
      }
      signals = [];
      const cfg = SIGNALS[signalMode];
      const count = Math.max(cfg.min, Math.round(cfg.count * Math.min(1, (R / 630) ** 2)));
      for (let k = 0; k < count && pool.length; k++) {
        const j = Math.floor(rand() * pool.length);
        const i = pool.splice(j, 1)[0];
        signals.push(
          signalMode === "pulse"
            ? { i, period: PULSE_S, phase: ((k * 0.618034) % 1) * PULSE_S } // golden-ratio spread → "in turn"
            : { i, period: 5 + rand() * 4, phase: rand() * 9 }
        );
      }
    }

    // Signal network: nodes in the band of the cap below the clear zone (heights never change as the globe turns
    // about its vertical axis, so they can't drift into it), each linked to its nearest neighbours.
    function buildNetwork() {
      const rand = rng(seed);
      clipTop = anchorBottom + CLEAR_BELOW_CTAS - 24;
      const yHi = Math.min(0.95, (cy - (anchorBottom + CLEAR_BELOW_CTAS)) / R);
      const yLo = Math.max(-0.95, (cy - (H - 16)) / R);
      clearTags();
      hops = [];
      trails = [];
      pings = [];
      netNodes = [];
      if (yHi <= yLo) return;
      const k = Math.min(1, (R / 630) ** 2); // smaller globe (mobile) → fewer points
      const counts = [Math.max(8, Math.round(NET.signals * k)), Math.max(20, Math.round(NET.nodes * k))];
      counts.forEach((count, kind) => {
        for (let i = 0; i < count; i++) {
          const y = yLo + rand() * (yHi - yLo);
          const r = Math.sqrt(1 - y * y);
          const th = rand() * Math.PI * 2;
          netNodes.push({ v: [Math.cos(th) * r, y, Math.sin(th) * r], signal: kind === 0, flash: -1e9, nb: [] });
        }
      });
      for (const n of netNodes) {
        n.nb = netNodes
          .filter((m) => m !== n)
          .map((m) => [m, angleBetween(n.v, m.v)])
          .filter(([, d]) => d < NET.maxAngle)
          .sort((a, b) => a[1] - b[1])
          .slice(0, NET.neighbours)
          .map(([m]) => m);
      }
    }

    // Rotate a unit vector by the current turn (same rotation as the dots) -> [screen x, screen y, depth z].
    let rc = 1, rs = 0;
    const proj = (v, lift = 1) => [
      cx + (v[0] * rc + v[2] * rs) * R * lift,
      cy - v[1] * R * lift,
      v[2] * rc - v[0] * rs,
    ];
    const setTurn = (t) => {
      const a = (t / TURN_S) * Math.PI * 2;
      rc = Math.cos(a);
      rs = Math.sin(a);
    };

    function hopFrom(n, prev, ms, h) {
      // Chains never step onto a point that carries a line, so two labelled points are never joined (the globe
      // mustn't suggest that the products share data).
      const options = n.nb.filter((m) => m !== prev && !m.tag && proj(m.v)[2] > 0.12);
      if (!options.length) return;
      const m = options[Math.floor(Math.random() * options.length)];
      hops.push({ a: n, b: m, t0: ms, dur: NET.hopMs(angleBetween(n.v, m.v)), h });
    }

    // Advance the network to time `ms`: start chains, finish hops (trail + ping + maybe carry on), expire effects.
    function stepNetwork(ms) {
      setTurn(ms / 1000);
      if (ms >= nextChain) {
        nextChain = ms + NET.nextChainMs[0] + Math.random() * (NET.nextChainMs[1] - NET.nextChainMs[0]);
        if (hops.length < NET.maxHops) {
          const starts = netNodes.filter((n) => {
            const q = proj(n.v);
            return !n.tag && q[2] > 0.3 && q[1] < H - 16;
          });
          if (starts.length) {
            const s0 = starts[Math.floor(Math.random() * starts.length)];
            s0.flash = ms;
            hopFrom(s0, null, ms, 0);
          }
        }
      }
      for (let k = hops.length - 1; k >= 0; k--) {
        const hp = hops[k];
        if (ms - hp.t0 < hp.dur) continue;
        hops.splice(k, 1);
        trails.push({ a: hp.a, b: hp.b, t0: ms });
        pings.push({ n: hp.b, t0: ms });
        hp.b.flash = ms;
        if (hp.h < NET.chainHops - 1 && Math.random() < NET.carryOn) hopFrom(hp.b, hp.a, ms, hp.h + 1);
      }
      trails = trails.filter((tr) => ms - tr.t0 < NET.trailMs);
      pings = pings.filter((pg) => ms - pg.t0 < NET.pingMs);
    }

    // ── Globe text ──
    const projAt = (v, ms) => {
      const a = (ms / 1000 / TURN_S) * Math.PI * 2;
      const c = Math.cos(a), sn = Math.sin(a);
      return [cx + (v[0] * c + v[2] * sn) * R, cy - v[1] * R, v[2] * c - v[0] * sn];
    };
    const maxTags = () => (W > 900 ? 3 : W > 600 ? 2 : 1);
    const holdMs = () => (W > 600 ? 3300 : 3000);
    const gapMs = () => (W > 900 ? 1500 : W > 600 ? 1800 : 1100);

    function clearTags() {
      for (const g of tags) {
        g.el.remove();
        g.node.tag = null;
      }
      tags = [];
    }

    function makeChip(item) {
      const cls = labelClassNames;
      const el = document.createElement("div");
      el.className = cls?.chip ?? "";
      const line = document.createElement("span");
      line.className = cls?.line ?? "";
      line.textContent = item.line;
      const name = document.createElement("span");
      name.className = cls?.name ?? "";
      name.textContent = item.name;
      el.append(line, name);
      layer.appendChild(el);
      return el;
    }

    // A placed line: its box { x, y, w, h }, its point on screen (nx, ny) and the point's depth z.
    const GAP = 14;
    const place = (q, side, w, h) => {
      const mid = Math.min(Math.max(q[0] - w / 2, sideL), sideR - w);
      const x = side === "right" ? q[0] + GAP : side === "left" ? q[0] - GAP - w : mid;
      const y = side === "above" ? q[1] - GAP - h : side === "below" ? q[1] + GAP : q[1] - h / 2;
      return { x, y, w, h, nx: q[0], ny: q[1], z: q[2] };
    };
    const rectAt = (n, side, w, h, ms) => place(projAt(n.v, ms), side, w, h);
    const ORIGIN = { right: "left center", left: "right center", above: "center bottom", below: "center top" };
    // A line fits when its point faces the viewer and both point and line stay below the lower guide, inside the
    // grid margins and the first screenful of the hero (the hero runs past the fold), and clear of the pause control.
    const fits = (r) =>
      r.z > 0.32 &&
      r.ny > guideBottom + 10 &&
      r.ny < fold - 10 &&
      r.nx >= sideL &&
      r.nx <= sideR &&
      r.x >= sideL &&
      r.x + r.w <= sideR &&
      r.y >= guideBottom + 10 &&
      r.y + r.h <= fold - 12;
    const dotBox = (r) => ({ x: r.nx - 8, y: r.ny - 8, w: 16, h: 16 });

    // Pop the next line out of a free point: try sides, then above/below, checking the placement now, half-way
    // through and at the end of its life (the globe keeps turning) against the other lines and their points.
    function trySpawn(ms) {
      const set = labels;
      if (!layer || !set?.length) return null;
      const item = set[seqIx % set.length];
      const el = makeChip(item);
      const w = el.offsetWidth, h = el.offsetHeight;
      const life = TAG.enter + holdMs() + TAG.exit;
      const times = [ms, ms + life * 0.5, ms + life];
      const cand = netNodes
        .filter((n) => !n.tag && projAt(n.v, ms)[2] > 0.45)
        .map((n) => ({ n, r: Math.random() }))
        .sort((a, b) => Number(b.n.signal) - Number(a.n.signal) || a.r - b.r)
        .map((c) => c.n);
      for (const n of cand) {
        const q = projAt(n.v, ms);
        const opts = q[0] < cx ? ["right", "left", "above", "below"] : ["left", "right", "above", "below"];
        for (const side of opts) {
          let ok = true;
          for (const tm of times) {
            const r = rectAt(n, side, w, h, tm);
            if (!fits(r)) {
              ok = false;
              break;
            }
            for (const g of tags) {
              if (tm > g.t0 + g.life) continue;
              const gr = rectAt(g.node, g.side, g.w, g.h, tm);
              if (hit(r, gr, 12) || hit(r, dotBox(gr), 4) || hit(gr, dotBox(r), 4)) {
                ok = false;
                break;
              }
            }
            if (!ok) break;
          }
          if (!ok) continue;
          el.style.transformOrigin = ORIGIN[side];
          const tag = { el, node: n, side, w, h, t0: ms, life };
          n.tag = tag;
          tags.push(tag);
          seqIx++;
          // The point pings and a signal chain starts from it.
          n.flash = ms;
          pings.push({ n, t0: ms });
          hopFrom(n, null, ms, 0);
          return tag;
        }
      }
      el.remove();
      return null;
    }

    function tickTags(ms) {
      if (!layer) return;
      for (let k = tags.length - 1; k >= 0; k--) {
        const g = tags[k];
        if (ms <= g.t0 + g.life) continue;
        g.el.remove();
        g.node.tag = null;
        tags.splice(k, 1);
        nextTag = Math.max(nextTag, ms + 300);
      }
      if (ms < nextTag || tags.length >= maxTags()) return;
      nextTag = trySpawn(ms) ? ms + gapMs() : ms + 250;
    }

    // Each line follows its point as the globe turns; it fades with the point near the horizon.
    function placeTags(ms) {
      for (const g of tags) {
        const q = proj(g.node.v);
        const p = ms - g.t0;
        let op = 1, sc = 1;
        if (p < TAG.enter) {
          const e = 1 - Math.pow(1 - Math.max(0, p) / TAG.enter, 3);
          op = e;
          sc = 0.9 + 0.1 * e;
        } else if (p > g.life - TAG.exit) {
          const x = Math.min(1, (p - (g.life - TAG.exit)) / TAG.exit);
          op = 1 - x * x;
          sc = 1 - 0.03 * x;
        }
        op *= Math.max(0, Math.min(1, (q[2] - 0.15) / 0.15));
        g.el.style.opacity = op.toFixed(3);
        const r = place(q, g.side, g.w, g.h);
        g.el.style.transform = `translate3d(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px,0) scale(${sc.toFixed(3)})`;
      }
    }

    // Still frame (reduced motion / low power): lines shown in place, fully in.
    function settleTags(ms) {
      if (!layer) return;
      clearTags();
      seqIx = 0;
      for (let m = 0; m < maxTags(); m++) {
        const g = trySpawn(ms);
        if (g) g.t0 = ms - TAG.enter;
      }
      nextTag = ms + gapMs();
    }

    function strokeArc(a, b, upTo) {
      ctx.beginPath();
      let head = proj(a, 1.004);
      for (let k = 0; k <= 12; k++) {
        const q = proj(slerp(a, b, (upTo * k) / 12), 1.004);
        if (k) ctx.lineTo(q[0], q[1]);
        else ctx.moveTo(q[0], q[1]);
        head = q;
      }
      ctx.stroke();
      return head;
    }

    function drawNetwork(ms) {
      const c = ctx;
      c.save();
      c.beginPath();
      c.rect(0, clipTop, W, H - clipTop);
      c.clip();

      // Trails (pink-300, fading over 2.6s), then running hops (pink-600 with a pulse head).
      c.strokeStyle = pink300;
      c.lineWidth = 1.2;
      for (const tr of trails) {
        if (proj(tr.a.v)[2] < 0 && proj(tr.b.v)[2] < 0) continue;
        c.globalAlpha = Math.max(0, 0.7 * (1 - (ms - tr.t0) / NET.trailMs));
        strokeArc(tr.a.v, tr.b.v, 1);
      }
      for (const hp of hops) {
        const e = Math.min(1, Math.max(0, (ms - hp.t0) / hp.dur));
        c.strokeStyle = pink600;
        c.lineWidth = 1.6;
        c.globalAlpha = 0.9;
        const head = strokeArc(hp.a.v, hp.b.v, e);
        c.fillStyle = pink600;
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(head[0], head[1], 2.4, 0, Math.PI * 2);
        c.fill();
      }

      // Arrival pings: ring 4 -> 22px over 0.9s.
      c.strokeStyle = pink;
      c.lineWidth = 1.5;
      for (const pg of pings) {
        const q = proj(pg.n.v);
        if (q[2] <= 0) continue;
        const e = Math.min(1, Math.max(0, (ms - pg.t0) / NET.pingMs));
        c.globalAlpha = 0.55 * (1 - e);
        c.beginPath();
        c.arc(q[0], q[1], 4 + 18 * e, 0, Math.PI * 2);
        c.stroke();
      }

      // Network nodes: small navy points that flash pink when a chain reaches them.
      for (const n of netNodes) {
        if (n.signal || n.tag) continue;
        const q = proj(n.v);
        if (q[2] <= 0.02 || q[1] > H) continue;
        const f = Math.max(0, 1 - (ms - n.flash) / NET.nodeFlashMs);
        c.globalAlpha = (0.25 + 0.45 * q[2]) * (1 - f) + f;
        c.fillStyle = f > 0.05 ? pink600 : navy;
        c.beginPath();
        c.arc(q[0], q[1], 1.6 + 0.6 * q[2] + 1.4 * f, 0, Math.PI * 2);
        c.fill();
      }

      // Signals: sized by depth (S/M/L), fading behind the horizon; the halo swells when a chain arrives.
      c.fillStyle = pink;
      for (const n of netNodes) {
        if (!n.signal && !n.tag) continue;
        const q = proj(n.v);
        if (q[2] <= 0.02 || q[1] > H + 10) continue;
        const k = smooth(0.1, 0.4, q[2]);
        const [core, baseHalo] = signalSize(q[2]);
        const f = Math.max(0, 1 - (ms - n.flash) / NET.signalFlashMs);
        const lit = n.tag ? 1.2 : 1; // a point carrying a line reads a little stronger
        c.fillStyle = pink;
        c.globalAlpha = (n.tag ? 0.3 : 0.25) * k;
        c.beginPath();
        c.arc(q[0], q[1], baseHalo * lit * (1 + 0.5 * f), 0, Math.PI * 2);
        c.fill();
        c.fillStyle = n.tag ? pink600 : pink;
        c.globalAlpha = k;
        c.beginPath();
        c.arc(q[0], q[1], core * lit, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.globalAlpha = 1;
    }

    // Reduced motion / low power: a still frame with a few links. Run the network ~3.5s ahead first; the still
    // frame is then drawn at that moment.
    let stillAt = -1;
    function primeStill(t) {
      if (signalMode !== "network" || stillAt >= 0) return;
      const base = t * 1000;
      for (let k = 1; k <= 70; k++) stepNetwork(base + k * 50);
      stillAt = (base + 3500) / 1000;
      setTurn(stillAt);
      settleTags(stillAt * 1000);
    }

    function draw(t, frozen) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // Soft white light inside the sphere.
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.55, "rgba(255,255,255,0.7)");
      g.addColorStop(0.85, "rgba(255,255,255,0.25)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      const a = (t / TURN_S) * Math.PI * 2;
      const cos = Math.cos(a), sin = Math.sin(a);

      // Points (front hemisphere only).
      ctx.fillStyle = navy;
      for (let i = 0; i < px.length; i++) {
        const z = pz[i] * cos - px[i] * sin;
        if (z <= 0) continue;
        const x = px[i] * cos + pz[i] * sin;
        const k = (z * (LUT - 1)) | 0;
        const s = SIZE[k];
        ctx.globalAlpha = ALPHA[k];
        ctx.fillRect(cx + x * R - s / 2, cy - py[i] * R - s / 2, s, s);
      }

      if (signalMode === "network") {
        setTurn(t);
        drawNetwork(t * 1000);
        placeTags(t * 1000);
        return;
      }

      // Signal points: lit while facing the viewer, blinking on their own slow cycles; halo breathes.
      ctx.fillStyle = pink;
      for (const sg of signals) {
        const z = pz[sg.i] * cos - px[sg.i] * sin;
        if (z <= 0.05) continue;
        const x = px[sg.i] * cos + pz[sg.i] * sin;
        const sx = cx + x * R, sy = cy - py[sg.i] * R;
        let k = smooth(0.1, 0.4, z); // fades out as it turns behind the horizon
        const [core, baseHalo] = signalMode === "pulse" ? signalSize(z) : [3, 9];
        let halo = baseHalo;
        let haloAlpha = 0.25;
        if (!frozen && signalMode === "blink") {
          const c = ((t + sg.phase) % sg.period) / sg.period;
          k *= smooth(0, 0.12, c) * (1 - smooth(0.55, 0.7, c));
          halo = 9 * (0.8 + 0.2 * Math.sin((t / 2.4) * Math.PI * 2 + sg.phase));
        } else if (!frozen) {
          // Halo grows 1 → 1.6 and back (eased), thinning slightly at its widest, then rests.
          const c = ((t + sg.phase) % sg.period) / sg.period;
          const p = c < PULSE_ON ? Math.sin((c / PULSE_ON) * Math.PI) : 0;
          halo *= 1 + 0.6 * p;
          haloAlpha = 0.25 - 0.1 * p;
        }
        if (k < 0.01) continue;
        ctx.globalAlpha = haloAlpha * k;
        ctx.beginPath();
        ctx.arc(sx, sy, halo, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = k;
        ctx.beginPath();
        ctx.arc(sx, sy, core, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Loop: runs only while the hero is on screen and motion is allowed. Time accumulates only while running,
    // so the sphere resumes where it stopped.
    let t = 0, raf = 0, last = 0, onScreen = true;
    // Low-power check: after a 1s warm-up, average the next 90 frame intervals; slower than ~36fps → still frame.
    let probeFrames = 0, probeTime = 0;
    const frame = (now) => {
      const dt = now - last;
      t += Math.min(0.1, dt / 1000);
      last = now;
      if (t > 1 && probeFrames < 90) {
        probeFrames++;
        probeTime += dt;
        if (probeFrames === 90 && probeTime / 90 > 28) {
          lowPower = true;
          stop();
          primeStill(t);
          if (stillAt >= 0) t = stillAt;
          draw(t, true);
          return;
        }
      }
      if (signalMode === "network") {
        stepNetwork(t * 1000);
        tickTags(t * 1000);
      }
      draw(t, false);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || still() || !onScreen) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const render = () => {
      layout();
      if (still()) {
        primeStill(t);
        if (stillAt >= 0) t = stillAt;
        if (layer && !tags.length) {
          setTurn(t);
          settleTags(t * 1000);
        }
        draw(t, true);
      } else draw(t, false);
    };

    render();
    canvas.dataset.ready = "";
    start();

    const ro = new ResizeObserver(render);
    ro.observe(section);
    ro.observe(anchor);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    io.observe(section);
    const onMotionChange = () => {
      stop();
      render();
      start();
    };
    reduced.addEventListener("change", onMotionChange);
  }

  // ── The home page hero: the signal network, and the globe text when it is switched on ──

  // Hidden for now at the owner's request (26 Nov 2026: "we'll not be using them for now"). The globe keeps its
  // signal network. To bring the text chips back, flip this and add to the hero in index.html the chips' layer (an
  // empty <div class="HeroL5_globeText" aria-hidden="true"> right after the canvas) and their screen-reader list
  // (a <ul class="visually-hidden" aria-label="What Mida does"> at the end of the section, one <li> per line:
  // "line: name").
  const SHOW_GLOBE_TEXT = false;

  // Globe text, set A · Actions (decided 18 Nov 2026; Blueprint §4.2 table, PROPOSED copy until sign-off).
  // Shown in this order, then looping. Illustrative moments, not live activity: no places, amounts, customer names
  // or "live" wording. The Collections and Digital Collections lines sit far apart so they never show together.
  const GLOBE_TEXT = [
    { line: "Application checked against credit rules", name: "MidaOne · Onboarding & Credit Decisioning" },
    { line: "Segment flagged for a tailored action", name: "MidaOne · Portfolio Intelligence & Strategy" },
    { line: "Repayment reminder sent", name: "MidaOne · Digital Collections" },
    { line: "Updated contact details found", name: "MidaOne · Digital Skip Tracing" },
    { line: "Field visit planned for a field agent", name: "MidaOne · Agent Management" },
    { line: "Recovery call made by a voice AI agent", name: "Voice by Mida" },
    { line: "Application data validated", name: "MidaOne · Onboarding & Credit Decisioning" },
    { line: "Direct debit set up for a repayment", name: "Collections" },
    { line: "Promise to pay recorded", name: "MidaOne · Agent Management" },
    { line: "Loan ledger and customer record updated", name: "Tyche" },
    { line: "Late-stage account in telecollections", name: "Recovery" },
  ];

  // No pause control (owner, 29 Nov 2026): the owner accepts the WCAG 2.2.2 shortfall, as with the logo row. The
  // globe still stops off-screen, in a hidden tab, and is a still frame with reduced motion.
  const heroGlobe = document.querySelector(".HeroL5_hero > .HeroL5_globe");
  if (heroGlobe) {
    particleSphere(heroGlobe, {
      anchorSelector: "[data-globe-anchor]",
      signalMode: "network",
      labels: SHOW_GLOBE_TEXT ? GLOBE_TEXT : undefined,
      labelClassNames: {
        layer: "HeroL5_globeText",
        chip: "HeroL5_chip",
        line: "HeroL5_chipLine",
        name: "HeroL5_chipName",
      },
    });
  }
})();
