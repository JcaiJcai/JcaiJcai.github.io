// Small page effects:
//  - golden dust drifts slowly upward behind the page
//  - the research line types itself out on load, with a gold cursor that blinks twice and fades
//  - the footer star spins once and glints on hover
//  - sand trail: fine gold grains fall from the cursor and fade; a click scatters a handful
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

  // ---------- Sand trail ----------
  if (!finePointer) return;

  var canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50";
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");

  // Tints of the page's gold (#7d6b2f) and warm grey.
  var COLORS = ["125,107,47", "150,132,78", "176,160,112", "117,108,94"];
  var MAX = 220;
  var grains = [];
  var dpr = 1, w = 0, h = 0, raf = null, last = null;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, vx, vy, spread) {
    if (grains.length >= MAX) grains.shift();
    grains.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread,
      vx: vx + (Math.random() - 0.5) * 0.6,
      vy: vy + Math.random() * 0.4 - 0.1,
      r: 0.9 + Math.random() * 1.3,
      life: 0,
      ttl: 55 + Math.random() * 45,
      c: COLORS[(Math.random() * COLORS.length) | 0]
    });
  }

  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (var i = grains.length - 1; i >= 0; i--) {
      var g = grains[i];
      g.life++;
      g.vy += 0.045;          // gravity
      g.vx *= 0.985;          // air drag
      g.x += g.vx; g.y += g.vy;
      var t = g.life / g.ttl;
      if (t >= 1 || g.y > h + 4) { grains.splice(i, 1); continue; }
      ctx.fillStyle = "rgba(" + g.c + "," + (0.75 * (1 - t * t)).toFixed(3) + ")";
      ctx.fillRect(g.x, g.y, g.r, g.r);
    }
    raf = grains.length ? requestAnimationFrame(tick) : null;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }

  window.addEventListener("mousemove", function (e) {
    if (last) {
      var dx = e.clientX - last.x, dy = e.clientY - last.y;
      var speed = Math.min(Math.hypot(dx, dy), 60);
      var n = Math.min(5, Math.floor(speed / 7));
      for (var i = 0; i < n; i++) spawn(e.clientX, e.clientY, -dx * 0.02, -dy * 0.02, 3);
    }
    last = { x: e.clientX, y: e.clientY };
    wake();
  }, { passive: true });

  window.addEventListener("mousedown", function (e) {
    for (var i = 0; i < 24; i++) {
      var a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6;
      spawn(e.clientX, e.clientY, Math.cos(a) * s, Math.sin(a) * s - 0.8, 2);
    }
    wake();
  }, { passive: true });

  document.addEventListener("mouseleave", function () { last = null; });
  window.addEventListener("resize", resize);
  resize();
})();
