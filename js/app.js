const $ = (id) => document.getElementById(id);
const rnd = (n) => Math.floor(Math.random() * n);
const LIMIT = 2000;
const dis = (x) => (x === "$" ? "ε" : x);
let mode = "fa",
  M = null,
  tokens = [],
  hist = [],
  idx = 0,
  started = false;

/* ---------- Parser bersama ---------- */
function sections(text, required) {
  const sec = {};
  let cur = null;
  text.split("\n").forEach((l) => {
    l = l.trim();
    if (!l) return;
    if (l[0] === "#") {
      cur = l.slice(1).trim().toLowerCase();
      sec[cur] = [];
    } else if (cur) sec[cur].push(l);
    else
      throw new Error(
        'Baris "' + l + '" harus berada di bawah sebuah blok (#states, dst).',
      );
  });
  required.forEach((k) => {
    if (!sec[k]) throw new Error("Blok #" + k + " tidak ditemukan.");
  });
  return sec;
}
function baseCheck(sec) {
  const S = sec.states,
    A = sec.alphabet;
  [...S, ...A].forEach((x) => {
    if (!/^\w+$/.test(x))
      throw new Error('"' + x + '" bukan nama alfanumerik yang valid.');
  });
  if (new Set(S).size !== S.length) throw new Error("Ada state yang duplikat.");
  if (!S.length) throw new Error("Minimal harus ada satu state.");
  if (sec.initial.length !== 1 || !S.includes(sec.initial[0]))
    throw new Error(
      "#initial harus berisi tepat satu state yang ada di #states.",
    );
  sec.accepting.forEach((s) => {
    if (!S.includes(s))
      throw new Error('State akhir "' + s + '" tidak ada di #states.');
  });
  A.forEach((a) => {
    if (S.includes(a))
      throw new Error('Simbol "' + a + '" bentrok dengan nama state.');
  });
  return {
    states: S,
    init: sec.initial[0],
    acc: new Set(sec.accepting),
    alpha: A,
    edges: {},
  };
}
const needState = (m, s) => {
  if (!m.states.includes(s))
    throw new Error('State "' + s + '" tidak dikenal.');
};
const addEdge = (E, a, b, lbl) => {
  const k = a + ">" + b;
  E[k] = E[k] || [];
  if (!E[k].includes(lbl)) E[k].push(lbl);
};

/* ---------- Mode 1: DFA / NFA / ε-NFA ---------- */
function fclosure(set) {
  const out = new Set(set),
    st = [...set];
  while (st.length) {
    const s = st.pop();
    (M.tr[s + "|$"] || []).forEach((d) => {
      if (!out.has(d)) {
        out.add(d);
        st.push(d);
      }
    });
  }
  return out;
}
const FA = {
  consumes: true,
  parse(text) {
    const sec = sections(text, [
      "states",
      "initial",
      "accepting",
      "alphabet",
      "transitions",
    ]);
    const m = baseCheck(sec),
      E = {};
    m.tr = {};
    sec.transitions.forEach((t) => {
      const x = t.match(/^(\w+):(\w+|\$)>(.+)$/);
      if (!x)
        throw new Error(
          'Format transisi salah: "' +
            t +
            '" (gunakan stateA:simbol>stateB,stateC).',
        );
      const [, from, sym, to] = x;
      needState(m, from);
      if (sym !== "$" && !m.alpha.includes(sym))
        throw new Error('Simbol "' + sym + '" tidak ada di #alphabet.');
      to.split(",")
        .map((s) => s.trim())
        .forEach((d) => {
          needState(m, d);
          const k = from + "|" + sym;
          m.tr[k] = m.tr[k] || [];
          if (!m.tr[k].includes(d)) m.tr[k].push(d);
          (E[from + ">" + d] = E[from + ">" + d] || new Set()).add(sym);
        });
    });
    Object.entries(E).forEach(
      ([k, set]) => (m.edges[k] = [[...set].map(dis).join(",")]),
    );
    return m;
  },
  init: () => fclosure([M.init]),
  step(S, sym) {
    const n = new Set();
    S.forEach((s) => (M.tr[s + "|" + sym] || []).forEach((d) => n.add(d)));
    return fclosure(n);
  },
  done: (s, i) => i === tokens.length,
  active: (s) => s,
  accepts: (s) => [...s].some((x) => M.acc.has(x)),
  desc: (s) =>
    "state aktif: " +
    (s.size ? "{" + [...s].join(", ") + "}" : "{ } (tidak ada)"),
  final(s) {
    return this.desc(s);
  },
};

/* ---------- Mode 2: PDA ---------- */
const ckey = (c) => c.q + "|" + c.st;
const papply = (c, t) =>
  t.pop !== "$" && c.st[0] !== t.pop
    ? null
    : {
        q: t.to,
        st:
          (t.push === "$" ? "" : t.push) +
          (t.pop === "$" ? c.st : c.st.slice(1)),
      };
function pclosure(list) {
  const out = new Map(),
    st = [];
  list.forEach((c) => {
    if (!out.has(ckey(c))) {
      out.set(ckey(c), c);
      st.push(c);
    }
  });
  while (st.length && out.size < 400) {
    const c = st.pop();
    M.tr.forEach((t) => {
      if (t.from !== c.q || t.a !== "$") return;
      const n = papply(c, t);
      if (n && n.st.length <= 40 && !out.has(ckey(n))) {
        out.set(ckey(n), n);
        st.push(n);
      }
    });
  }
  return out;
}
const PDA = {
  consumes: true,
  parse(text) {
    const sec = sections(text, [
      "states",
      "initial",
      "accepting",
      "alphabet",
      "stack",
      "bottom",
      "transitions",
    ]);
    const m = baseCheck(sec);
    m.stack = sec.stack;
    m.stack.forEach((z) => {
      if (!/^\w$/.test(z))
        throw new Error(
          'Simbol stack "' + z + '" harus satu karakter alfanumerik.',
        );
    });
    if (sec.bottom.length !== 1 || !m.stack.includes(sec.bottom[0]))
      throw new Error(
        "#bottom harus berisi tepat satu simbol yang ada di #stack.",
      );
    m.bottom = sec.bottom[0];
    m.by = ((sec.mode && sec.mode[0]) || "final").toLowerCase();
    if (!["final", "empty"].includes(m.by))
      throw new Error('#mode harus "final" atau "empty".');
    m.tr = [];
    sec.transitions.forEach((t) => {
      const x = t.match(/^(\w+):(\w+|\$),(\w|\$)>(\w+),(\w+|\$)$/);
      if (!x)
        throw new Error(
          'Format transisi PDA salah: "' + t + '" (gunakan q0:a,Z>q1,AZ).',
        );
      const [, from, a, pop, to, push] = x;
      needState(m, from);
      needState(m, to);
      if (a !== "$" && !m.alpha.includes(a))
        throw new Error('Simbol "' + a + '" tidak ada di #alphabet.');
      [pop, ...(push === "$" ? [] : [...push])].forEach((z) => {
        if (z !== "$" && !m.stack.includes(z))
          throw new Error('Simbol stack "' + z + '" tidak ada di #stack.');
      });
      m.tr.push({ from, a, pop, to, push });
      addEdge(m.edges, from, to, dis(a) + "," + dis(pop) + "/" + dis(push));
    });
    return m;
  },
  init: () => pclosure([{ q: M.init, st: M.bottom }]),
  step(S, sym) {
    const next = [];
    S.forEach((c) =>
      M.tr.forEach((t) => {
        if (t.from === c.q && t.a === sym) {
          const n = papply(c, t);
          if (n) next.push(n);
        }
      }),
    );
    return pclosure(next);
  },
  done: (s, i) => i === tokens.length,
  active: (s) => new Set([...s.values()].map((c) => c.q)),
  accepts: (s) =>
    [...s.values()].some((c) =>
      M.by === "final" ? M.acc.has(c.q) : c.st === "",
    ),
  desc: (s) =>
    s.size +
    " konfigurasi aktif (diterima lewat " +
    (M.by === "final" ? "state akhir" : "stack kosong") +
    ")",
  final(s) {
    return this.desc(s);
  },
};

/* ---------- Mode 3: Turing Machine ---------- */
function tnorm(s) {
  if (M.acc.has(s.q)) return { ...s, halt: true, ok: true };
  const r = s.tape[s.head] ?? M.blank;
  if (!M.tr[s.q + "|" + r]) return { ...s, halt: true, ok: false };
  return s;
}
const TM = {
  consumes: false,
  parse(text) {
    const sec = sections(text, [
      "states",
      "initial",
      "accepting",
      "alphabet",
      "transitions",
    ]);
    const m = baseCheck(sec);
    m.blank = (sec.blank && sec.blank[0]) || "_";
    if (!/^\w$/.test(m.blank)) throw new Error("#blank harus satu karakter.");
    m.alpha.forEach((a) => {
      if (a.length !== 1)
        throw new Error('Simbol alfabet TM harus satu karakter: "' + a + '".');
      if (a === m.blank)
        throw new Error("Simbol blank tidak boleh ada di #alphabet.");
    });
    m.tr = {};
    sec.transitions.forEach((t) => {
      const x = t.match(/^(\w+):(\w)>(\w+),(\w),([LRSlrs])$/);
      if (!x)
        throw new Error(
          'Format transisi TM salah: "' + t + '" (gunakan q0:a>q1,X,R).',
        );
      const [, from, r, to, w, mv] = x;
      needState(m, from);
      needState(m, to);
      const k = from + "|" + r;
      if (m.tr[k])
        throw new Error(
          "Transisi ganda untuk (" +
            from +
            ", " +
            r +
            "): TM harus deterministik.",
        );
      m.tr[k] = { to, w, mv: mv.toUpperCase() };
      addEdge(m.edges, from, to, r + "/" + w + "," + mv.toUpperCase());
    });
    return m;
  },
  init(T) {
    const tape = {};
    T.forEach((s, i) => (tape[i] = s));
    return tnorm({ q: M.init, head: 0, tape, halt: false, ok: false, n: 0 });
  },
  step(s) {
    if (s.halt) return s;
    const t = M.tr[s.q + "|" + (s.tape[s.head] ?? M.blank)],
      tape = { ...s.tape };
    tape[s.head] = t.w;
    return tnorm({
      q: t.to,
      head: s.head + (t.mv === "R") - (t.mv === "L"),
      tape,
      halt: false,
      ok: false,
      n: s.n + 1,
    });
  },
  done: (s) => s.halt,
  active: (s) => new Set([s.q]),
  accepts: (s) => s.ok,
  desc: (s) => "state " + s.q + ", langkah ke-" + s.n,
  final(s) {
    const ks = Object.keys(s.tape)
      .map(Number)
      .filter((k) => s.tape[k] !== M.blank)
      .sort((a, b) => a - b);
    return (
      "pita akhir: " +
      (ks.length ? ks.map((k) => s.tape[k]).join("") : "(kosong)") +
      " (" +
      this.desc(s) +
      ")"
    );
  },
};

const MODE = () => ({ fa: FA, pda: PDA, tm: TM })[mode];
const tokenize = (s) => {
  s = s.trim();
  return !s ? [] : /\s/.test(s) ? s.split(/\s+/) : s.split("");
};

function runStr(str) {
  const m = MODE(),
    T = tokenize(str);
  let s = m.init(T);
  if (m.consumes) T.forEach((t) => (s = m.step(s, t)));
  else for (let n = 0; !m.done(s) && n < 500; n++) s = m.step(s);
  return m.accepts(s);
}

/* ---------- Kontrol simulasi ---------- */
function doStart() {
  if (!M) return;
  tokens = tokenize($("inp").value);
  const bad = tokens.find((t) => !M.alpha.includes(t));
  if (bad) {
    setStatus('Simbol "' + bad + '" tidak ada di alfabet.', "bad");
    return;
  }
  hist = [MODE().init(tokens)];
  idx = 0;
  started = true;
  render();
}
function advance() {
  const m = MODE();
  if (m.done(hist[idx], idx)) return false;
  if (hist.length <= idx + 1) hist.push(m.step(hist[idx], tokens[idx]));
  idx++;
  return true;
}
const doNext = () => {
  if (advance()) render();
};
const doBack = () => {
  if (idx > 0) {
    idx--;
    render();
  }
};
const doReset = () => {
  started = false;
  render();
};
function doAll() {
  if (!started) doStart();
  if (!started) return;
  while (idx < LIMIT && advance());
  render();
}

function setStatus(msg, cls) {
  const s = $("status");
  s.textContent = msg;
  s.className = cls || "";
}

function render() {
  const m = MODE(),
    tape = $("tape"),
    ex = $("extra");
  tape.innerHTML = "";
  ex.innerHTML = "";
  const has = !!M;
  $("start").disabled = !has;
  ["reset", "back", "next", "all"].forEach(
    (id) => ($(id).disabled = !started && id !== "all"),
  );
  $("all").disabled = !has;
  document
    .querySelectorAll(".node")
    .forEach((n) => n.classList.remove("active"));
  if (!started) {
    setStatus(
      has ? "Tekan Start untuk memulai." : "Buat automaton terlebih dahulu.",
    );
    return;
  }
  const cur = hist[idx],
    fin = m.done(cur, idx);
  const cell = (t, c) => {
    const sp = document.createElement("span");
    sp.textContent = t;
    if (c) sp.className = c;
    tape.appendChild(sp);
  };
  if (mode === "tm") {
    for (let i = cur.head - 6; i <= cur.head + 6; i++)
      cell(cur.tape[i] ?? M.blank, i === cur.head ? "next" : "");
  } else {
    tokens.forEach((t, i) =>
      cell(t, i < idx ? "done" : i === idx ? "next" : ""),
    );
    if (!tokens.length) cell("ε", "done");
  }
  m.active(cur).forEach((s) => {
    const n = document.getElementById("n_" + s);
    if (n) n.classList.add("active");
  });
  if (mode === "pda") {
    const cap = document.createElement("small");
    cap.textContent = "Konfigurasi (state | isi stack, puncak di kiri):";
    cap.style.width = "100%";
    ex.appendChild(cap);
    const list = [...cur.values()];
    list.slice(0, 8).forEach((c) => {
      const sp = document.createElement("span");
      sp.className = "cfg";
      sp.innerHTML = "<b>" + c.q + "</b> | " + (c.st || "ε");
      ex.appendChild(sp);
    });
    if (list.length > 8) cell2(ex, "+" + (list.length - 8) + " lainnya");
    if (!list.length) cell2(ex, "tidak ada konfigurasi");
  }
  $("back").disabled = idx === 0;
  $("next").disabled = fin;
  if (fin) {
    const ok = m.accepts(cur);
    setStatus(
      (ok ? "ACCEPTED" : "REJECTED") + " – " + m.final(cur),
      ok ? "ok" : "bad",
    );
  } else if (idx >= LIMIT)
    setStatus(
      "Dihentikan: batas " +
        LIMIT +
        " langkah tercapai (kemungkinan loop tak hingga).",
      "bad",
    );
  else
    setStatus(
      "Langkah " +
        idx +
        (mode === "tm" ? "" : "/" + tokens.length) +
        " – " +
        m.desc(cur),
    );
}
function cell2(box, t) {
  const sp = document.createElement("span");
  sp.className = "cfg";
  sp.textContent = t;
  box.appendChild(sp);
}

/* ---------- Diagram SVG ---------- */
function bestOrder(S, init, keys) {
  const n = S.length,
    rest = S.filter((s) => s !== init);
  if (n < 4 || n > 8) return [init, ...rest];
  const seen = new Set(),
    E = [];
  keys.forEach((k) => {
    const [a, b] = k.split(">");
    const u = [a, b].sort().join(">");
    if (a !== b && !seen.has(u)) {
      seen.add(u);
      E.push([a, b]);
    }
  });
  let best = [init, ...rest],
    bc = Infinity;
  const cost = (o) => {
    const p = {};
    o.forEach((s, i) => (p[s] = i));
    let c = 0;
    E.forEach(([a, b]) => {
      const d = Math.abs(p[a] - p[b]);
      c += Math.min(d, n - d);
    });
    for (let i = 0; i < E.length; i++)
      for (let j = i + 1; j < E.length; j++) {
        const [a, b] = E[i],
          [x, y] = E[j];
        if (a === x || a === y || b === x || b === y) continue;
        const lo = Math.min(p[a], p[b]),
          hi = Math.max(p[a], p[b]);
        if ((p[x] > lo && p[x] < hi) !== (p[y] > lo && p[y] < hi)) c += 6;
      }
    return c;
  };
  const perm = (arr, cur) => {
    if (!arr.length) {
      const o = [init, ...cur],
        c = cost(o);
      if (c < bc) {
        bc = c;
        best = o;
      }
      return;
    }
    arr.forEach((x, i) =>
      perm(
        arr.filter((_, j) => j !== i),
        [...cur, x],
      ),
    );
  };
  perm(rest, []);
  return best;
}

function drawGraph() {
  const S = M.states,
    n = S.length,
    R0 = 33,
    keys = Object.keys(M.edges);
  const wide = Math.max(
    3,
    ...keys.flatMap((k) => M.edges[k].map((l) => l.length)),
  );
  const R = n === 1 ? 0 : Math.min(320, Math.max(100, n * (32 + wide * 2)));
  const pad = 110 + wide * 5,
    cx = R + pad,
    cy = R + 110,
    W = 2 * R + 2 * pad,
    H = 2 * R + 220;
  const P = {};
  bestOrder(S, M.init, keys).forEach((s, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    P[s] = { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a };
  });
  // sudut kosong di sekitar tiap state (untuk self-loop dan panah start)
  const inc = {};
  S.forEach((s) => (inc[s] = []));
  keys.forEach((k) => {
    const [a, b] = k.split(">");
    if (a === b) return;
    inc[a].push(Math.atan2(P[b].y - P[a].y, P[b].x - P[a].x));
    inc[b].push(Math.atan2(P[a].y - P[b].y, P[a].x - P[b].x));
  });
  const adiff = (a, b) =>
    Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const free = (s) => {
    let best = P[s].a,
      bs = -9;
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * 2 * Math.PI;
      const d = inc[s].length
        ? Math.min(...inc[s].map((x) => adiff(t, x)))
        : Math.PI;
      const sc = d - 0.25 * adiff(t, P[s].a);
      if (sc > bs) {
        bs = sc;
        best = t;
      }
    }
    return best;
  };
  const loopA = {};
  S.forEach((s) => {
    if (M.edges[s + ">" + s]) {
      loopA[s] = free(s);
      inc[s].push(loopA[s]);
    }
  });

  const text = (x, y, ls, cls) =>
    `<text class="${cls}" x="${x}"><tspan x="${x}" y="${y + 5 - ((ls.length - 1) * 15) / 2}">${ls[0]}</tspan>` +
    ls
      .slice(1)
      .map((l) => `<tspan x="${x}" dy="15">${l}</tspan>`)
      .join("") +
    "</text>";
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" role="img" aria-label="Diagram transisi"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>`;
  let labels = "";
  keys.forEach((k) => {
    const [a, b] = k.split(">"),
      p = P[a],
      q = P[b],
      ls = M.edges[k];
    if (a === b) {
      const t = loopA[a],
        d = (x) => [Math.cos(x), Math.sin(x)];
      const [x1, y1] = d(t - 0.45),
        [x2, y2] = d(t + 0.45),
        [c1x, c1y] = d(t - 0.8),
        [c2x, c2y] = d(t + 0.8),
        [lx, ly] = d(t);
      const L = R0 + 50;
      svg += `<path class="edge" marker-end="url(#ah)" d="M${p.x + R0 * x1} ${p.y + R0 * y1} C${p.x + L * c1x} ${p.y + L * c1y} ${p.x + L * c2x} ${p.y + L * c2y} ${p.x + (R0 + 3) * x2} ${p.y + (R0 + 3) * y2}"/>`;
      const D = R0 + 40 + (ls.length - 1) * 8;
      labels += text(p.x + D * lx, p.y + D * ly, ls, "lbl");
      return;
    }
    const dx = q.x - p.x,
      dy = q.y - p.y,
      len = Math.hypot(dx, dy),
      nx = -dy / len,
      ny = dx / len;
    let off = 0;
    if (M.edges[b + ">" + a]) off = Math.min(30, Math.max(16, len * 0.14));
    else
      S.forEach((o) => {
        if (o === a || o === b) return;
        const r = P[o],
          t = ((r.x - p.x) * dx + (r.y - p.y) * dy) / (len * len);
        if (t < 0 || t > 1) return;
        const dist = (r.x - p.x) * nx + (r.y - p.y) * ny;
        if (Math.abs(dist) < R0 + 18) {
          const need = (R0 + 26 - Math.abs(dist)) * (dist > 0 ? -1 : 1);
          if (Math.abs(need) > Math.abs(off)) off = need;
        }
      });
    const c = {
      x: (p.x + q.x) / 2 + nx * off * 2,
      y: (p.y + q.y) / 2 + ny * off * 2,
    };
    const l1 = Math.hypot(c.x - p.x, c.y - p.y),
      l2 = Math.hypot(c.x - q.x, c.y - q.y);
    const s = {
      x: p.x + ((c.x - p.x) / l1) * R0,
      y: p.y + ((c.y - p.y) / l1) * R0,
    };
    const e = {
      x: q.x + ((c.x - q.x) / l2) * (R0 + 3),
      y: q.y + ((c.y - q.y) / l2) * (R0 + 3),
    };
    svg += `<path class="edge" marker-end="url(#ah)" d="M${s.x} ${s.y} Q${c.x} ${c.y} ${e.x} ${e.y}"/>`;
    labels += text(
      0.25 * s.x + 0.5 * c.x + 0.25 * e.x,
      0.25 * s.y + 0.5 * c.y + 0.25 * e.y,
      ls,
      "lbl",
    );
  });
  // panah start: dari sudut kosong, lengkap dengan tulisan "start"
  const sa = free(M.init),
    ip = P[M.init],
    u = [Math.cos(sa), Math.sin(sa)];
  svg += `<line class="edge" marker-end="url(#ah)" x1="${ip.x + (R0 + 46) * u[0]}" y1="${ip.y + (R0 + 46) * u[1]}" x2="${ip.x + (R0 + 3) * u[0]}" y2="${ip.y + (R0 + 3) * u[1]}"/>`;
  svg += `<text class="st" x="${ip.x + (R0 + 62) * u[0]}" y="${ip.y + (R0 + 62) * u[1] + 4}">start</text>`;
  S.forEach((s) => {
    const p = P[s];
    svg +=
      `<g class="node" id="n_${s}"><circle cx="${p.x}" cy="${p.y}" r="${R0}"/>` +
      (M.acc.has(s) ? `<circle cx="${p.x}" cy="${p.y}" r="${R0 - 5}"/>` : "") +
      `<text x="${p.x}" y="${p.y}">${s}</text></g>`;
  });
  $("graph").innerHTML = svg + labels + "</svg>";
}

function setErr(msg) {
  const e = $("err");
  e.innerHTML = "";
  if (msg) {
    e.innerHTML =
      '<svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg>';
    e.append(msg);
  }
}
function create() {
  try {
    M = MODE().parse($("def").value);
    setErr("");
    drawGraph();
    started = false;
    render();
  } catch (e) {
    setErr(e.message);
  }
}

/* ---------- Generator & contoh ---------- */
function genMachine(kind) {
  const n = 3 + rnd(2),
    S = Array.from({ length: n }, (_, i) => "s" + i),
    A = ["a", "b"];
  const acc = S.filter(() => Math.random() < 0.4);
  if (!acc.length) acc.push(S[rnd(n)]);
  const T = [];
  S.forEach((s) =>
    A.forEach((a) => {
      if (kind === "dfa") T.push(`${s}:${a}>${S[rnd(n)]}`);
      else {
        const t = new Set();
        for (let i = rnd(3); i > 0; i--) t.add(S[rnd(n)]);
        if (t.size) T.push(`${s}:${a}>${[...t].join(",")}`);
      }
    }),
  );
  if (kind === "enfa")
    for (let i = 0; i < 2; i++) {
      const f = rnd(n),
        t = rnd(n);
      if (f !== t) T.push(`${S[f]}:$>${S[t]}`);
    }
  $("def").value = [
    "#states",
    ...S,
    "#initial",
    "s0",
    "#accepting",
    ...acc,
    "#alphabet",
    ...A,
    "#transitions",
    ...T,
  ].join("\n");
  create();
  $("inp").value = randStr();
  started = false;
  render();
}
const preset = (text, inp) => () => {
  $("def").value = text;
  create();
  $("inp").value = inp;
  started = false;
  render();
};
function randStr() {
  const A = M ? M.alpha : ["a", "b"],
    o = [];
  for (let i = rnd(9); i > 0; i--) o.push(A[rnd(A.length)]);
  return o.join(A.some((x) => x.length > 1) ? " " : "");
}
function findStr(want) {
  if (!M) return;
  for (let i = 0; i < 1500; i++) {
    const s = randStr();
    if (runStr(s) === want) {
      $("inp").value = s;
      started = false;
      render();
      return;
    }
  }
  $("inp").value = "";
  started = false;
  render();
  setStatus(
    want
      ? "Tidak ditemukan string yang diterima (bahasa mesin mungkin kosong)."
      : "Tidak ditemukan string yang ditolak.",
    "bad",
  );
}

/* ---------- Definisi default tiap mode ---------- */
const PDA_ANBN = `#states
q0
q1
q2
#initial
q0
#accepting
q2
#alphabet
a
b
#stack
A
Z
#bottom
Z
#transitions
q0:a,Z>q0,AZ
q0:a,A>q0,AA
q0:b,A>q1,$
q1:b,A>q1,$
q0:$,Z>q2,Z
q1:$,Z>q2,Z`;
const PDA_PAL = `#states
q0
q1
q2
#initial
q0
#accepting
q2
#alphabet
a
b
#stack
A
B
Z
#bottom
Z
#transitions
q0:a,Z>q0,AZ
q0:a,A>q0,AA
q0:a,B>q0,AB
q0:b,Z>q0,BZ
q0:b,A>q0,BA
q0:b,B>q0,BB
q0:$,Z>q1,Z
q0:$,A>q1,A
q0:$,B>q1,B
q1:a,A>q1,$
q1:b,B>q1,$
q1:$,Z>q2,Z`;
const TM_INC = `#states
q0
q1
qacc
#initial
q0
#accepting
qacc
#alphabet
0
1
#blank
_
#transitions
q0:0>q0,0,R
q0:1>q0,1,R
q0:_>q1,_,L
q1:1>q1,0,L
q1:0>qacc,1,S
q1:_>qacc,1,S`;
const TM_ANBN = `#states
q0
q1
q2
q3
qacc
#initial
q0
#accepting
qacc
#alphabet
a
b
#blank
_
#transitions
q0:a>q1,X,R
q0:Y>q3,Y,R
q1:a>q1,a,R
q1:Y>q1,Y,R
q1:b>q2,Y,L
q2:a>q2,a,L
q2:Y>q2,Y,L
q2:X>q0,X,R
q3:Y>q3,Y,R
q3:_>qacc,_,S`;
const FA_DEF = `#states
s0
s1
s2
s3
#initial
s0
#accepting
s1
s2
#alphabet
a
b
c
#transitions
s0:a>s1
s0:b>s2
s0:c>s3
s1:a>s0
s1:b>s0
s1:c>s3
s2:a>s0
s2:b>s0
s2:c>s3
s3:a>s0
s3:b>s2
s3:c>s2`;
const DEFS = {
  fa: {
    def: FA_DEF,
    inp: "ccca",
    hint: "Gunakan blok <code>#states</code>, <code>#initial</code>, <code>#accepting</code>, <code>#alphabet</code>, <code>#transitions</code>. Transisi: <code>s0:a&gt;s1,s2</code>. Simbol <code>$</code> berarti ε (string kosong) dan tidak ditulis di alfabet.",
    gens: [
      { label: "Generate DFA acak", fn: () => genMachine("dfa") },
      { label: "Generate NFA acak", fn: () => genMachine("nfa") },
      { label: "Generate ε-NFA acak", fn: () => genMachine("enfa") },
    ],
  },
  pda: {
    def: PDA_ANBN,
    inp: "aabb",
    hint: "Tambahan blok <code>#stack</code> (simbol stack, satu karakter), <code>#bottom</code> (simbol dasar stack), dan opsional <code>#mode</code> (<code>final</code> atau <code>empty</code>). Transisi <code>q0:a,Z&gt;q1,AZ</code> artinya: di q0 baca <code>a</code>, pop <code>Z</code>, pindah ke q1, push <code>AZ</code> (huruf pertama menjadi puncak). <code>$</code> = ε / tidak ada.",
    gens: [
      { label: "Contoh: aⁿbⁿ", fn: preset(PDA_ANBN, "aabb") },
      { label: "Contoh: palindrom genap", fn: preset(PDA_PAL, "abba") },
    ],
  },
  tm: {
    def: TM_INC,
    inp: "1011",
    hint: "Blok <code>#states</code>, <code>#initial</code>, <code>#accepting</code>, <code>#alphabet</code>, dan opsional <code>#blank</code> (default <code>_</code>). Transisi <code>q0:a&gt;q1,X,R</code> artinya: di q0 baca <code>a</code>, tulis <code>X</code>, geser kepala <code>R</code> (kanan), <code>L</code> (kiri), atau <code>S</code> (diam). Mesin berhenti saat masuk state akhir, atau saat tidak ada transisi (ditolak). TM harus deterministik.",
    gens: [
      { label: "Contoh: increment biner", fn: preset(TM_INC, "1011") },
      { label: "Contoh: aⁿbⁿ", fn: preset(TM_ANBN, "aabb") },
    ],
  },
};

const saved = {};
function setMode(m) {
  if ($("def").value)
    saved[mode] = { def: $("def").value, inp: $("inp").value };
  mode = m;
  M = null;
  document
    .querySelectorAll(".tabs button")
    .forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === m));
  const s = saved[m] || DEFS[m];
  $("def").value = s.def;
  $("inp").value = s.inp;
  $("hint").innerHTML = DEFS[m].hint;
  const box = $("gens");
  box.innerHTML = "";
  DEFS[m].gens.forEach((g) => {
    const b = document.createElement("button");
    b.textContent = g.label;
    b.onclick = g.fn;
    box.appendChild(b);
  });
  create();
}

/* ---------- Event ---------- */
$("create").onclick = create;
document
  .querySelectorAll(".tabs button")
  .forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
$("rStr").onclick = () => {
  $("inp").value = randStr();
  started = false;
  render();
};
$("aStr").onclick = () => findStr(true);
$("uStr").onclick = () => findStr(false);
$("start").onclick = doStart;
$("reset").onclick = doReset;
$("next").onclick = doNext;
$("back").onclick = doBack;
$("all").onclick = doAll;
document.addEventListener("keydown", (e) => {
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") {
    if (!started) doStart();
    else doNext();
  } else if (e.key === "ArrowLeft") doBack();
});
$("inp").oninput = () => {
  started = false;
  render();
};

setMode("fa");
