

(() => {
  "use strict";
  const W = 960,
    H = 600;
  const $ = (id) => document.getElementById(id);
  const cv = $("c"),
    ctx = cv.getContext("2d");
  const stage = $("stage");

  const WORLDS = [
    { name: "Neon Grid", note: "Learn the field", h: 190 },
    { name: "Magenta Rift", note: "Things start to circle", h: 320 },
    { name: "Solar Flare", note: "Blades enter", h: 42 },
    { name: "Toxic Core", note: "Everything at once", h: 130 },
  ];
  const LV = [
    ["First pulse", 2, 0, 0, 0, 1],
    ["Crossfire", 3, 0, 0, 0, 1],
    ["Hunter", 3, 1, 0, 0, 1],
    ["Rush hour", 4, 1, 0, 0, 1.05],
    ["Gate keeper", 4, 1, 1, 0, 1.1],
    ["Satellites", 3, 0, 2, 0, 1],
    ["The hive", 4, 1, 2, 0, 1],
    ["Event horizon", 4, 1, 3, 0, 1.05],
    ["Swarm", 5, 2, 3, 0, 1.05],
    ["Prism warden", 5, 2, 3, 1, 1.1],
    ["Spinning blades", 3, 1, 2, 1, 1],
    ["Razor garden", 4, 1, 2, 2, 1],
    ["Overclock", 4, 2, 3, 2, 1.05],
    ["Red shift", 5, 2, 3, 2, 1.1],
    ["Core guardian", 5, 2, 4, 2, 1.1],
    ["Triple threat", 5, 2, 3, 3, 1.1],
    ["Meltdown", 6, 3, 3, 3, 1.15],
    ["Chaos theory", 6, 3, 4, 3, 1.15],
    ["Last light", 7, 3, 4, 4, 1.2],
    ["Void heart", 8, 4, 5, 4, 1.25],
  ];
  const START = { x: 70, y: H / 2 },
    PORTAL = { x: W - 70, y: H / 2, r: 26 };

  let save = { unlocked: 1, stars: {}, muted: false };
  try {
    const s = JSON.parse(localStorage.getItem("voidpulse-v1"));
    if (s && s.stars) save = Object.assign(save, s);
  } catch (e) {}
  const persist = () => {
    try {
      localStorage.setItem("voidpulse-v1", JSON.stringify(save));
    } catch (e) {}
  };

  let actx = null;
  function beep(f, d = 0.08, type = "sine", v = 0.05, slide = 0) {
    if (save.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime,
        o = actx.createOscillator(),
        g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (slide)
        o.frequency.exponentialRampToValueAtTime(
          Math.max(40, f + slide),
          t + d,
        );
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t);
      o.stop(t + d);
    } catch (e) {}
  }
  const sfx = {
    shard: (n) => {
      beep(520 + n * 60, 0.12, "triangle", 0.06);
    },
    open: () => {
      beep(440, 0.25, "sine", 0.06, 440);
    },
    dash: () => {
      beep(300, 0.15, "sawtooth", 0.03, 500);
    },
    die: () => {
      beep(220, 0.4, "sawtooth", 0.06, -170);
    },
    win: () => {
      [523, 659, 784, 1047].forEach((f, i) =>
        setTimeout(() => beep(f, 0.2, "triangle", 0.06), i * 110),
      );
    },
  };

  function rng(a) {
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let state = "menu",
    cur = 0,
    L = null,
    last = 0,
    shake = 0,
    deadT = 0;
  const P = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 9,
    dir: { x: 1, y: 0 },
    dashT: 0,
    dashCD: 0,
  };
  let shards = [],
    bouncers = [],
    chasers = [],
    orbiters = [],
    sweepers = [],
    parts = [],
    trail = [];
  let collected = 0,
    time = 0,
    deaths = 0,
    armT = 0,
    portalOpen = false,
    tick = 0;
  const keys = {};
  const ptr = { x: 0, y: 0, on: false };

  const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax,
      dy = by - ay,
      l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return dist(px, py, ax + t * dx, ay + t * dy);
  }

  function build(i) {
    cur = i;
    const d = LV[i],
      r = rng(i * 7919 + 13),
      rnd = (a, b) => a + r() * (b - a);
    const far = (m) => {
      for (let k = 0; k < 300; k++) {
        const x = rnd(40, W - 40),
          y = rnd(50, H - 50);
        if (
          dist(x, y, START.x, START.y) > m &&
          dist(x, y, PORTAL.x, PORTAL.y) > 70
        )
          return { x, y };
      }
      return { x: W / 2, y: H / 2 };
    };
    const sp = d[5];
    L = {
      i,
      name: d[0],
      world: Math.floor(i / 5),
      total: 3 + Math.floor(i / 2),
      par: 0,
    };
    L.par = 6 + L.total * 3.5;
    shards = Array.from({ length: L.total }, () => {
      const p = far(150);
      return { x: p.x, y: p.y, got: false, a: rnd(0, 6) };
    });
    bouncers = Array.from({ length: d[1] }, () => {
      const p = far(230),
        a = rnd(0, 6.28),
        s = (95 + i * 4) * sp;
      return {
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 12,
      };
    });
    chasers = Array.from({ length: d[2] }, () => {
      const p = far(320);
      return {
        x: p.x,
        y: p.y,
        s: Math.min(150, 75 + i * 3.2) * (sp > 1 ? 1.05 : 1),
        r: 13,
        a: 0,
      };
    });
    orbiters = Array.from({ length: d[3] }, () => {
      const c = far(300);
      return {
        cx: c.x,
        cy: c.y,
        R: rnd(60, 130),
        a: rnd(0, 6.28),
        w: (r() < 0.5 ? -1 : 1) * rnd(0.9, 1.7) * sp,
        r: 11,
        x: c.x,
        y: c.y,
      };
    });
    sweepers = Array.from({ length: d[4] }, () => {
      const c = far(310);
      return {
        cx: c.x,
        cy: c.y,
        len: rnd(95, 150),
        a: rnd(0, 6.28),
        w: (r() < 0.5 ? -1 : 1) * rnd(0.7, 1.2) * sp,
      };
    });
    document.documentElement.style.setProperty("--h", WORLDS[L.world].h);
    resetRun(true);
    $("hName").textContent = i + 1 + ". " + L.name;
    $("hWorld").textContent = WORLDS[L.world].name;
  }
  function resetRun(fresh) {
    if (fresh) deaths = 0;
    P.x = START.x;
    P.y = START.y;
    P.vx = P.vy = 0;
    P.dashT = 0;
    P.dashCD = 0;
    P.dir = { x: 1, y: 0 };
    shards.forEach((s) => (s.got = false));
    collected = 0;
    time = 0;
    armT = 0.9;
    portalOpen = false;
    trail = [];
    const d = LV[cur];
    const r = rng(cur * 7919 + 13);
    void d;
    void r;
    bouncers.forEach((b) => {
      if (b.sx === undefined) {
        b.sx = b.x;
        b.sy = b.y;
        b.svx = b.vx;
        b.svy = b.vy;
      }
      b.x = b.sx;
      b.y = b.sy;
      b.vx = b.svx;
      b.vy = b.svy;
    });
    chasers.forEach((c) => {
      if (c.sx === undefined) {
        c.sx = c.x;
        c.sy = c.y;
      }
      c.x = c.sx;
      c.y = c.sy;
    });
    orbiters.forEach((o) => {
      if (o.sa === undefined) o.sa = o.a;
      o.a = o.sa;
    });
    sweepers.forEach((s) => {
      if (s.sa === undefined) s.sa = s.a;
      s.a = s.sa;
    });
    state = "play";
  }

  /* ---------- Screens ---------- */
  function show(id) {
    ["menu", "levels", "result", "pause"].forEach((s) =>
      $(s).classList.toggle("on", s === id),
    );
    $("hud").classList.toggle(
      "on",
      id === null || id === "pause" || id === "result",
    );
  }
  function stars(n) {
    return "★".repeat(n) + "☆".repeat(3 - n);
  }
  function buildLevels() {
    const box = $("worlds");
    box.innerHTML = "";
    WORLDS.forEach((w, wi) => {
      const row = document.createElement("div");
      row.className = "world";
      row.style.setProperty("--wh", w.h);
      row.innerHTML = "<h3>" + w.name + "<small>" + w.note + "</small></h3>";
      const cells = document.createElement("div");
      cells.className = "cells";
      for (let k = 0; k < 5; k++) {
        const i = wi * 5 + k,
          b = document.createElement("button");
        b.type = "button";
        b.className = "cell";
        b.disabled = i + 1 > save.unlocked;
        b.innerHTML =
          i +
          1 +
          "<small>" +
          (save.stars[i] ? stars(save.stars[i]) : "") +
          "</small>";
        b.setAttribute("aria-label", "Level " + (i + 1) + ": " + LV[i][0]);
        b.onclick = () => startLevel(i);
        cells.appendChild(b);
      }
      row.appendChild(cells);
      box.appendChild(row);
    });
  }
  function startLevel(i) {
    build(i);
    show(null);
    beep(400, 0.1, "triangle");
  }
  function toLevels() {
    state = "menu";
    buildLevels();
    show("levels");
    document.documentElement.style.setProperty("--h", 190);
  }
  function toast(t) {
    const e = $("toast");
    e.textContent = t;
    e.classList.add("on");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => e.classList.remove("on"), 1400);
  }

  function burst(x, y, n, col, sp = 220) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.28,
        s = Math.random() * sp;
      parts.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.6 + Math.random() * 0.5,
        max: 1,
        col,
        sz: 1.5 + Math.random() * 3,
      });
    }
  }
  function die() {
    if (state !== "play") return;
    state = "dead";
    deadT = 0.9;
    deaths++;
    shake = 14;
    sfx.die();
    burst(P.x, P.y, 46, "#ffffff", 300);
  }
  function dash() {
    if (state !== "play" || P.dashCD > 0) return;
    P.dashT = 0.22;
    P.dashCD = 1.5;
    sfx.dash();
    burst(P.x, P.y, 14, "accent", 140);
  }
  function win() {
    state = "won";
    sfx.win();
    burst(PORTAL.x, PORTAL.y, 80, "accent", 360);
    const st = deaths === 0 && time <= L.par ? 3 : deaths <= 2 ? 2 : 1;
    save.stars[cur] = Math.max(save.stars[cur] || 0, st);
    save.unlocked = Math.max(save.unlocked, Math.min(20, cur + 2));
    persist();
    setTimeout(() => {
      const final = cur === 19;
      $("rTitle").textContent = final ? "Void cleared" : "Level clear";
      $("rStars").textContent = stars(st);
      $("rText").textContent =
        time.toFixed(1) +
        " seconds, " +
        deaths +
        (deaths === 1 ? " fall" : " falls") +
        ". " +
        (st === 3
          ? "Clean run."
          : "A clean run needs no falls and under " +
            Math.ceil(L.par) +
            " seconds.") +
        (final ? " Every level is yours." : "");
      $("nextBtn").style.display = final ? "none" : "";
      show("result");
    }, 900);
  }

  function update(dt) {
    tick += dt;
    parts = parts.filter((p) => (p.life -= dt) > 0);
    parts.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    });
    shake = Math.max(0, shake - dt * 40);
    if (state === "dead") {
      deadT -= dt;
      if (deadT <= 0) resetRun(false);
      return;
    }
    if (state !== "play") return;

    time += dt;
    armT = Math.max(0, armT - dt);
    P.dashCD = Math.max(0, P.dashCD - dt);
    P.dashT = Math.max(0, P.dashT - dt);

    let kx =
      (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    let ky =
      (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    let tx = 0,
      ty = 0;
    const SP = 240;
    if (kx || ky) {
      const m = Math.hypot(kx, ky);
      tx = (kx / m) * SP;
      ty = (ky / m) * SP;
    } else if (ptr.on) {
      const dx = ptr.x - P.x,
        dy = ptr.y - P.y,
        d = Math.hypot(dx, dy);
      if (d > 5) {
        const s = Math.min(SP, d * 9);
        tx = (dx / d) * s;
        ty = (dy / d) * s;
      }
    }
    const m = Math.hypot(tx, ty);
    if (m > 20) P.dir = { x: tx / m, y: ty / m };
    if (P.dashT > 0) {
      tx = P.dir.x * SP * 2.7;
      ty = P.dir.y * SP * 2.7;
    }
    const k = Math.min(1, dt * (P.dashT > 0 ? 40 : 14));
    P.vx += (tx - P.vx) * k;
    P.vy += (ty - P.vy) * k;
    P.x = Math.max(P.r, Math.min(W - P.r, P.x + P.vx * dt));
    P.y = Math.max(P.r, Math.min(H - P.r, P.y + P.vy * dt));
    trail.push({ x: P.x, y: P.y });
    if (trail.length > 16) trail.shift();

    bouncers.forEach((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < b.r) {
        b.x = b.r;
        b.vx = Math.abs(b.vx);
      }
      if (b.x > W - b.r) {
        b.x = W - b.r;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y < b.r) {
        b.y = b.r;
        b.vy = Math.abs(b.vy);
      }
      if (b.y > H - b.r) {
        b.y = H - b.r;
        b.vy = -Math.abs(b.vy);
      }
    });
    chasers.forEach((c) => {
      if (armT > 0) return;
      const dx = P.x - c.x,
        dy = P.y - c.y,
        d = Math.hypot(dx, dy) || 1;
      c.x += (dx / d) * c.s * dt;
      c.y += (dy / d) * c.s * dt;
      c.a = Math.atan2(dy, dx);
    });
    orbiters.forEach((o) => {
      o.a += o.w * dt;
      o.x = o.cx + Math.cos(o.a) * o.R;
      o.y = o.cy + Math.sin(o.a) * o.R;
    });
    sweepers.forEach((s) => {
      s.a += s.w * dt;
    });

    shards.forEach((s) => {
      if (!s.got && dist(P.x, P.y, s.x, s.y) < P.r + 11) {
        s.got = true;
        collected++;
        sfx.shard(collected);
        burst(s.x, s.y, 14, "accent2", 150);
        if (collected === L.total) {
          portalOpen = true;
          sfx.open();
          toast("Gate open");
        }
      }
    });

    if (armT <= 0 && P.dashT <= 0) {
      const hit =
        bouncers.some((b) => dist(P.x, P.y, b.x, b.y) < b.r + P.r - 2) ||
        chasers.some((c) => dist(P.x, P.y, c.x, c.y) < c.r + P.r - 3) ||
        orbiters.some((o) => dist(P.x, P.y, o.x, o.y) < o.r + P.r - 2) ||
        sweepers.some(
          (s) =>
            dist(P.x, P.y, s.cx, s.cy) < 9 + P.r - 2 ||
            segDist(
              P.x,
              P.y,
              s.cx,
              s.cy,
              s.cx + Math.cos(s.a) * s.len,
              s.cy + Math.sin(s.a) * s.len,
            ) <
              4 + P.r - 2,
        );
      if (hit) die();
    }
    if (portalOpen && dist(P.x, P.y, PORTAL.x, PORTAL.y) < PORTAL.r) win();
  }

  const hue = () => WORLDS[L ? L.world : 0].h;
  const col = (o = 0, l = 62, a = 1) => `hsl(${hue() + o} 100% ${l}% / ${a})`;
  function glow(c, b) {
    ctx.shadowColor = c;
    ctx.shadowBlur = b;
  }
  function draw() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sc = cv.width / W;
    ctx.scale(sc, sc);
    if (shake > 0)
      ctx.translate(
        (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake,
      );
    ctx.fillStyle = "#14102b";
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // floor: a drifting field of rings, like ripples from the gate
    ctx.lineWidth = 1;
    for (let k = 0; k < 14; k++) {
      const r = (k * 70 + tick * 18) % 980;
      ctx.strokeStyle = col(0, 60, 0.07 * (1 - r / 980));
      ctx.beginPath();
      ctx.arc(PORTAL.x, PORTAL.y, r, 0, 6.28);
      ctx.stroke();
    }
    if (!L || state === "menu") {
      ctx.restore();
      return;
    }

    // orbit guides
    orbiters.forEach((o) => {
      ctx.strokeStyle = "rgba(255,75,58,.14)";
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(o.cx, o.cy, o.R, 0, 6.28);
      ctx.stroke();
      ctx.setLineDash([]);
    });
    // gate
    const px = PORTAL.x,
      py = PORTAL.y;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tick * (portalOpen ? 2 : 0.3));
    glow(portalOpen ? col() : "transparent", portalOpen ? 24 : 0);
    ctx.strokeStyle = portalOpen ? col() : "rgba(239,233,255,.28)";
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, PORTAL.r - k * 7, k * 2, k * 2 + (portalOpen ? 4.2 : 1.4));
      ctx.stroke();
    }
    ctx.restore();
    // shards
    shards.forEach((s) => {
      if (s.got) return;
      ctx.save();
      ctx.translate(s.x, s.y + Math.sin(tick * 3 + s.a) * 2);
      ctx.rotate(tick * 1.5 + s.a);
      glow(col(50, 68), 14);
      ctx.fillStyle = col(50, 70);
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // hazards
    const A = armT > 0 ? 0.35 + 0.3 * Math.sin(tick * 30) : 1;
    ctx.globalAlpha = Math.max(0.2, A);
    glow("#ff4b3a", 16);
    sweepers.forEach((s) => {
      const ex = s.cx + Math.cos(s.a) * s.len,
        ey = s.cy + Math.sin(s.a) * s.len;
      ctx.strokeStyle = "#ff4b3a";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.cx, s.cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = "#ffd1c9";
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, 9, 0, 6.28);
      ctx.fill();
    });
    bouncers.forEach((b) => {
      ctx.fillStyle = "#ff4b3a";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 6.28);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#14102b";
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.45, 0, 6.28);
      ctx.fill();
      glow("#ff4b3a", 16);
    });
    orbiters.forEach((o) => {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.a * 2);
      ctx.fillStyle = "#ff7a5c";
      ctx.fillRect(-o.r * 0.8, -o.r * 0.8, o.r * 1.6, o.r * 1.6);
      ctx.restore();
    });
    chasers.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.a);
      ctx.fillStyle = "#ff2f6b";
      ctx.beginPath();
      ctx.moveTo(c.r + 4, 0);
      ctx.lineTo(-c.r, c.r);
      ctx.lineTo(-c.r * 0.5, 0);
      ctx.lineTo(-c.r, -c.r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // player + trail
    if (state !== "dead") {
      trail.forEach((t, i) => {
        ctx.fillStyle = col(0, 70, (i / trail.length) * 0.35);
        ctx.beginPath();
        ctx.arc(t.x, t.y, P.r * (i / trail.length), 0, 6.28);
        ctx.fill();
      });
      glow(col(), P.dashT > 0 ? 34 : 18);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(P.x, P.y, P.r, 0, 6.28);
      ctx.fill();
      ctx.strokeStyle = col();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(P.x, P.y, P.r + 4 + (P.dashT > 0 ? 6 : 0), 0, 6.28);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    parts.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle =
        p.col === "accent" ? col() : p.col === "accent2" ? col(50, 70) : p.col;
      ctx.fillRect(p.x, p.y, p.sz, p.sz);
    });
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function hud() {
    if (!L) return;
    $("hShards").firstChild.nodeValue = collected + "/" + L.total;
    $("hTime").firstChild.nodeValue = time.toFixed(1);
    $("hDeaths").firstChild.nodeValue = deaths;
    $("dashfill").style.transform = "scaleX(" + (1 - P.dashCD / 1.5) + ")";
  }

  function loop(t) {
    const dt = Math.min(0.033, (t - last) / 1000 || 0);
    last = t;
    if (state !== "paused") {
      tick += 0;
      update(dt);
    }
    draw();
    hud();
    requestAnimationFrame(loop);
  }

  function resize() {
    const r = stage.getBoundingClientRect(),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
  }
  new ResizeObserver(resize).observe(stage);
  function setPtr(e) {
    const r = cv.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * W;
    ptr.y = ((e.clientY - r.top) / r.height) * H;
    ptr.on = true;
  }
  cv.addEventListener("pointerdown", (e) => {
    if (e.button === 2) {
      dash();
      return;
    }
    setPtr(e);
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener("pointermove", (e) => setPtr(e));
  cv.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") ptr.on = false;
  });
  cv.addEventListener("pointercancel", () => (ptr.on = false));
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (
      ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) &&
      (state === "play" || state === "dead")
    )
      e.preventDefault();
    if (k === " ") {
      dash();
      return;
    }
    if (k === "p" || k === "escape") {
      togglePause();
      return;
    }
    if (k === "r" && (state === "play" || state === "dead")) {
      resetRun(false);
      return;
    }
    if (k === "m") {
      toggleMute();
      return;
    }
    keys[k] = true;
    ptr.on = false;
  });
  addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
  addEventListener("blur", () => {
    for (const k in keys) keys[k] = false;
    if (state === "play") togglePause();
  });

  function togglePause() {
    if (state === "play") {
      state = "paused";
      show("pause");
    } else if (state === "paused") {
      state = "play";
      show(null);
    }
  }
  function toggleMute() {
    save.muted = !save.muted;
    persist();
    $("muteBtn").textContent = save.muted ? "Sound off" : "Sound on";
  }

  $("playBtn").onclick = () => startLevel(Math.min(save.unlocked, 20) - 1);
  $("lvBtn").onclick = toLevels;
  $("backBtn").onclick = () => {
    show("menu");
    $("menu").classList.add("on");
  };
  $("nextBtn").onclick = () => startLevel(Math.min(19, cur + 1));
  $("retryBtn").onclick = () => startLevel(cur);
  $("menuBtn").onclick = toLevels;
  $("resumeBtn").onclick = togglePause;
  $("quitBtn").onclick = toLevels;
  $("pauseBtn").onclick = togglePause;
  $("muteBtn").onclick = toggleMute;
  $("dashBtn").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    dash();
  });
  $("muteBtn").textContent = save.muted ? "Sound off" : "Sound on";
  $("playBtn").textContent = save.unlocked > 1 ? "Continue" : "Play";

  resize();
  show("menu");
  requestAnimationFrame(loop);
})();
