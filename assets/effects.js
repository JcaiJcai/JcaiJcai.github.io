// Small page effects:
//  - golden dust drifts slowly upward behind the page
//  - the research line types itself out on load, with a gold cursor that blinks twice and fades
//  - the footer star spins once and glints on hover
//  - sand trail: gold grains fall from the cursor all the way down the page and pile into a small
//    dune on the page's floor, below the footer; a click scatters a handful
// Everything is skipped for visitors who prefer reduced motion; the sand also skips touch devices.
(function () {
  "use strict";
  var mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
  var reduce = mq("(prefers-reduced-motion: reduce)");
  var finePointer = mq("(pointer: fine)");
  if (reduce) return;

  // ---------- Golden dust drifting behind the page ----------
  (function dust() {
    var c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1";
    document.body.appendChild(c);
    var ctx = c.getContext("2d"), W = 0, H = 0, motes = [];
    function size() {
      var d = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      c.width = Math.round(W * d); c.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      var want = Math.min(60, Math.round(W * H / 26000));
      while (motes.length < want) motes.push(mote(true));
      motes.length = want;
    }
    function mote(anywhere) {
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 4,
        r: 0.6 + Math.random() * 1.6, vy: -(0.05 + Math.random() * 0.12),
        ph: Math.random() * 6.28, sway: 0.15 + Math.random() * 0.3, a: 0.12 + Math.random() * 0.28 };
    }
    function frame(t) {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        m.y += m.vy; m.x += Math.sin(t / 1600 + m.ph) * m.sway * 0.2;
        if (m.y < -4) { motes[i] = mote(false); continue; }
        var tw = 0.55 + 0.45 * Math.sin(t / 900 + m.ph * 3);
        ctx.fillStyle = "rgba(125,107,47," + (m.a * tw).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    window.addEventListener("resize", size);
    size(); requestAnimationFrame(frame);
  })();

  // ---------- Typewriter research line ----------
  (function typewriter() {
    var el = document.querySelector(".hero .tagline");
    if (!el) return;
    var full = el.textContent.trim();
    el.style.minHeight = el.getBoundingClientRect().height + "px";   // no layout jump while typing
    el.textContent = "";
    var sr = document.createElement("span"); sr.className = "sr-only"; sr.textContent = full;
    var out = document.createElement("span"); out.setAttribute("aria-hidden", "true");
    var cur = document.createElement("span"); cur.className = "tw-cursor"; cur.setAttribute("aria-hidden", "true");
    el.appendChild(sr); el.appendChild(out); el.appendChild(cur);
    var i = 0;
    function step() {
      i++;
      out.textContent = full.slice(0, i);
      if (i < full.length) {
        var ch = full.charAt(i - 1);
        setTimeout(step, (ch === " " ? 55 : 30) + Math.random() * 28);
      } else {
        cur.classList.add("done");
        cur.addEventListener("animationend", function (e) {
          if (e.animationName === "tw-fade") cur.remove();
        });
      }
    }
    setTimeout(step, 500);
  })();

  // ---------- Footer star: spin once and glint on hover ----------
  (function star() {
    var s = document.querySelector(".ornament svg");
    if (!s) return;
    s.addEventListener("mouseenter", function () {
      if (s.classList.contains("twinkle")) return;
      s.classList.add("twinkle");
    });
    s.addEventListener("animationend", function () { s.classList.remove("twinkle"); });
  })();

  // ---------- Sand trail that piles up at the bottom of the page ----------
  // Grains live in page coordinates, so they keep falling while you scroll and
  // settle on the floor of the whole page (below the footer). The pile stays
  // until the page is reloaded.
  if (!finePointer) return;

  var canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50";
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");

  // Tints of the page's gold (#7d6b2f) and warm grey.
  var COLORS = ["125,107,47", "150,132,78", "176,160,112", "117,108,94"];
  var MAX = 500;           // grains in the air at once
  var BIN = 3;             // width of one column of the pile, px
  var MAXH = 28;           // tallest the pile may get: stays inside the space under the footer
  var REPOSE = 1.1;        // steepest step between columns before sand slides
  var grains = [];
  var pile = new Float32Array(0);
  var dpr = 1, w = 0, h = 0, docH = 0, raf = null, last = null;

  function measureDoc() { docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var oldW = w, old = pile;
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pile = new Float32Array(Math.ceil(w / BIN) + 1);
    if (old.length && oldW) for (var i = 0; i < pile.length; i++) pile[i] = old[Math.min(old.length - 1, Math.floor(i * old.length / pile.length))];
    measureDoc();
    wake();
  }

  function spawn(x, y, vx, vy, spread) {   // x, y in page coordinates
    if (grains.length >= MAX) grains.shift();
    grains.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread,
      vx: vx + (Math.random() - 0.5) * 0.6,
      vy: vy + Math.random() * 0.4 - 0.1,
      r: 0.9 + Math.random() * 1.3,
      c: COLORS[(Math.random() * COLORS.length) | 0]
    });
  }

  function settle(g) {
    var i = Math.max(0, Math.min(pile.length - 1, Math.floor(g.x / BIN)));
    for (var k = 0; k < 6; k++) {          // roll downhill a few steps if it lands on a peak
      var l = i > 0 ? pile[i - 1] : Infinity, r = i < pile.length - 1 ? pile[i + 1] : Infinity;
      if (l < pile[i] - REPOSE && l <= r) i--; else if (r < pile[i] - REPOSE) i++; else break;
    }
    pile[i] = Math.min(MAXH, pile[i] + g.r * g.r * 0.35);
  }

  function relax() {                        // one avalanche pass: steep steps shed sand downhill
    var moved = false;
    for (var i = 0; i < pile.length - 1; i++) {
      var d = pile[i] - pile[i + 1];
      if (d > REPOSE) { var m = (d - REPOSE) * 0.25; pile[i] -= m; pile[i + 1] += m; moved = true; }
      else if (-d > REPOSE) { var n = (-d - REPOSE) * 0.25; pile[i + 1] -= n; pile[i] += n; moved = true; }
    }
    return moved;
  }

  function drawPile(sy) {
    var floor = docH - sy;                  // page bottom, in window coordinates
    if (floor - MAXH > h) return;           // not on screen
    var any = false;
    ctx.beginPath(); ctx.moveTo(0, floor);
    for (var i = 0; i < pile.length; i++) {
      if (pile[i] > 0.05) any = true;
      ctx.lineTo(i * BIN + BIN / 2, floor - pile[i]);
    }
    ctx.lineTo(w, floor); ctx.closePath();
    if (!any) return;
    var grad = ctx.createLinearGradient(0, floor - MAXH, 0, floor);
    grad.addColorStop(0, "rgba(150,132,78,0.30)");
    grad.addColorStop(1, "rgba(125,107,47,0.42)");
    ctx.fillStyle = grad; ctx.fill();
  }

  function tick() {
    raf = null;
    var sy = window.scrollY;
    ctx.clearRect(0, 0, w, h);
    for (var i = grains.length - 1; i >= 0; i--) {
      var g = grains[i];
      g.vy = Math.min(g.vy + 0.045, 6);     // gravity, with a gentle top speed
      g.vx *= 0.985;                          // air drag
      g.x += g.vx; g.y += g.vy;
      if (g.x < -4 || g.x > w + 4) { grains.splice(i, 1); continue; }
      var col = Math.max(0, Math.min(pile.length - 1, Math.floor(g.x / BIN)));
      if (g.y >= docH - pile[col]) { settle(g); grains.splice(i, 1); continue; }
      var vy = g.y - sy;
      if (vy > -4 && vy < h + 4) {
        ctx.fillStyle = "rgba(" + g.c + ",0.7)";
        ctx.fillRect(g.x, vy, g.r, g.r);
      }
    }
    var settling = relax();
    drawPile(sy);
    if (grains.length || settling) raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }

  window.addEventListener("mousemove", function (e) {
    if (last) {
      var dx = e.clientX - last.x, dy = e.clientY - last.y;
      var speed = Math.min(Math.hypot(dx, dy), 60);
      var n = Math.min(5, Math.floor(speed / 7));
      for (var i = 0; i < n; i++) spawn(e.clientX, e.clientY + window.scrollY, -dx * 0.02, -dy * 0.02, 3);
    }
    last = { x: e.clientX, y: e.clientY };
    wake();
  }, { passive: true });

  window.addEventListener("mousedown", function (e) {
    for (var i = 0; i < 24; i++) {
      var a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6;
      spawn(e.clientX, e.clientY + window.scrollY, Math.cos(a) * s, Math.sin(a) * s - 0.8, 2);
    }
    wake();
  }, { passive: true });

  document.addEventListener("mouseleave", function () { last = null; });
  window.addEventListener("scroll", function () { last = null; wake(); }, { passive: true });
  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(function () { measureDoc(); wake(); }).observe(document.body);
  resize();
})();
