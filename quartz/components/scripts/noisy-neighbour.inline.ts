;(() => {
  /* Assumed formula. Peaks are not measurements. */
  const T = 60
  const STEP = 0.5
  const B_END = 15
  const N_END = 45
  const TARGET = 350
  const BASE = 120

  type Layer = {
    name: string
    where: string
    cs: number
    ss: number
    cache: number
    cap: number | null
    pCap?: number
    base?: number
    kept: number
    src: string
    hyp: boolean
    gives: string
    costs: string
  }

  const LAYERS: Record<string, Layer> = {
    limiter: {
      name: "Token-budget limiter",
      where: "gateway",
      cs: 0.7,
      ss: 0.7,
      cache: 0.8,
      cap: null,
      kept: 0.8,
      src: "Cohere rate limiter · Tian Pan",
      hyp: false,
      gives: "A token budget at the door. Fewer requests enter, so compute, slots, and cache pressure all drop a bit.",
      costs: "The noisy tenant waits even when the GPU has room. Blocks already held stay held.",
    },
    quota: {
      name: "KV cache cap",
      where: "scheduler",
      cs: 1,
      ss: 1,
      cache: 1,
      cap: 55,
      kept: 0.92,
      src: "FairInference · Cunningham (abstracts)",
      hyp: true,
      gives: "Cap one tenant's blocks so the other is not preempted. In this formula the cap is 55 of 100.",
      costs: "Reserved blocks sit idle when that tenant is quiet. I have not run a cap.",
    },
    fair: {
      name: "Fair scheduling and chunked prefill",
      where: "scheduler",
      cs: 0.15,
      ss: 0.2,
      cache: 1,
      cap: null,
      kept: 0.85,
      src: "Cohere DRR · llm-d · vLLM docs",
      hyp: false,
      gives: "Split long prefills and take turns, so one tenant stops owning the step.",
      costs: "Some time to first token, for a steadier time between tokens. The queue cannot invent GPU capacity.",
    },
    isolate: {
      name: "Hardware isolation",
      where: "hardware",
      cs: 0.05,
      ss: 0.05,
      cache: 1,
      cap: 50,
      pCap: 50,
      base: 1.12,
      kept: 0.6,
      src: "Festus MIG · Darzi et al.",
      hyp: false,
      gives: "A slice with its own memory. On one A100 the protected p95 stayed nearly flat under bursts.",
      costs: "An idle slice does not serve the neighbour. Pooled throughput falls. One machine is not a law.",
    },
  }

  const KEYS = ["limiter", "quota", "fair", "isolate"]
  const PRESETS: { id: string; name: string; cfg: string[]; note: string }[] = [
    {
      id: "none",
      name: "No protection",
      cfg: [],
      note: "Every coefficient at 1. In the formula this keeps the most of the noisy tenant's work.",
    },
    {
      id: "gate",
      name: "Token budget",
      cfg: ["limiter"],
      note: "The first change. It trims arrivals. A full cache stays full.",
    },
    {
      id: "rec",
      name: "All three knobs",
      cfg: ["limiter", "quota", "fair"],
      note: "What the formula does when every software term is cut. The milliseconds are assumed.",
    },
    {
      id: "strict",
      name: "Plus a hardware slice",
      cfg: ["limiter", "quota", "fair", "isolate"],
      note: "The flattest curve in the formula, and the most capacity left idle.",
    },
  ]

  const ss = (a: number, b: number, x: number) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)
  }
  const activity = (t: number) => ss(B_END, B_END + 6, t) * (1 - ss(N_END - 3, N_END + 3, t))
  const burst = (t: number) => 0.92 + 0.08 * Math.sin(t * 1.7)

  function params(list: string[]) {
    const p = { cs: 1, ss: 1, cache: 1, nCap: 100, pCap: 100, bm: 1, kept: 1 }
    list.forEach((k) => {
      const L = LAYERS[k]
      p.cs *= L.cs
      p.ss *= L.ss
      p.cache *= L.cache
      p.kept *= L.kept
      if (L.cap) p.nCap = Math.min(p.nCap, L.cap)
      if (L.pCap) p.pCap = Math.min(p.pCap, L.pCap)
      if (L.base) p.bm *= L.base
    })
    return p
  }

  function sample(list: string[], at: number) {
    const p = params(list)
    const act = activity(at)
    const nDemand = 100 * act * burst(at) * p.cache
    const pDemand = 28 + 3 * Math.sin(at * 0.9)
    const nHeld = Math.min(nDemand, p.nCap)
    const pHeld = Math.max(0, Math.min(pDemand, p.pCap, 100 - nHeld))
    const lost = Math.max(0, (pDemand - pHeld) / pDemand)
    const lat = BASE * p.bm * (1 + 3.5 * lost + 1.0 * act * p.cs + 0.6 * act * p.ss)
    return { act, nDemand, nHeld, pDemand, pHeld, lost, lat }
  }

  const memo: Record<string, { t: number; lat: number }[]> = {}
  function series(list: string[]) {
    const key = list.slice().sort().join("+")
    if (!memo[key]) {
      memo[key] = []
      for (let at = 0; at <= T + 1e-9; at += STEP) memo[key].push({ t: at, lat: sample(list, at).lat })
    }
    return memo[key]
  }
  function stats(list: string[]) {
    let peak = 0
    let over = 0
    series(list).forEach((p) => {
      peak = Math.max(peak, p.lat)
      if (p.lat > TARGET) over += STEP
    })
    return { peak, over, kept: params(list).kept }
  }

  const YMAX = Math.ceil(stats([]).peak / 200) * 200
  const RATE = 12
  const PH: Record<string, string> = {
    before: "Quiet baseline",
    during: "Noisy tenant active",
    after: "Recovery",
  }
  const phaseOf = (x: number) => (x < B_END ? "before" : x < N_END ? "during" : "after")
  const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((k) => b.indexOf(k) >= 0)
  const esc = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")

  const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
  const bare = stats([])

  let cur = ["limiter", "quota", "fair"]
  let t = series([]).reduce((best, p) => (p.lat > best.lat ? p : best), series([])[0]).t
  let playing = false
  let held = false
  let loop = true
  let last = 0
  let raf = 0
  let autoTimer = 0

  function $(id: string) {
    return document.getElementById(id)
  }

  function chipFor(k: string, kind: "compute" | "slots" | "cache") {
    const L = LAYERS[k]
    let cut = 0
    let label = kind
    if (kind === "compute") cut = 1 - L.cs
    else if (kind === "slots") cut = 1 - L.ss
    else {
      cut = L.cap ? 1 : 1 - L.cache
      label = "cache"
    }
    const cls = cut >= 0.6 ? " is-full" : cut > 0.05 ? " is-part" : ""
    return `<span class="nn-chip${cls}">${label}</span>`
  }

  function renderControls() {
    const presets = $("nn-presets")
    const layers = $("nn-layers")
    const note = $("nn-preset-note")
    if (!presets || !layers) return
    presets.innerHTML = PRESETS.map(
      (p) =>
        `<button type="button" data-id="${p.id}" aria-pressed="${sameSet(p.cfg, cur)}">${esc(p.name)}</button>`,
    ).join("")
    layers.innerHTML = KEYS.map((k) => {
      const L = LAYERS[k]
      const on = cur.indexOf(k) >= 0
      const source = `${esc(L.src)}${L.hyp ? ' <span class="nn-tag">not run here</span>' : ""}`
      return `<label class="nn-layer${on ? " is-on" : ""}"><span class="nn-layer-top"><input type="checkbox" data-k="${k}"${on ? " checked" : ""}><span><span class="nn-layer-name">${esc(L.name)}</span><span class="nn-k">${esc(L.where)}</span></span></span><span class="nn-chips">${chipFor(k, "compute")}${chipFor(k, "slots")}${chipFor(k, "cache")}</span><span class="nn-layer-ds"><b>Gives.</b> ${esc(L.gives)} <b>Costs.</b> ${esc(L.costs)} <b>Source.</b> ${source}</span></label>`
    }).join("")
    const match = PRESETS.find((p) => sameSet(p.cfg, cur))
    if (note) note.textContent = match ? match.note : "Your own combination of layers."
  }

  function gridSVG(list: string[], at: number) {
    const r = sample(list, at)
    const cell = 20
    const step = 22
    const pd = Math.round(r.pDemand)
    const ph = Math.round(r.pHeld)
    const nh = Math.round(r.nHeld)
    let g = ""
    for (let i = 0; i < 100; i++) {
      const x = (i % 10) * step
      const y = Math.floor(i / 10) * step
      let fill = "var(--nn-free)"
      let lost = false
      let free = true
      if (i < ph) {
        fill = "var(--nn-protect)"
        free = false
      }
      if (i >= 100 - nh) {
        fill = "var(--nn-noisy)"
        free = false
      }
      if (i >= ph && i < pd) lost = true
      g += lost
        ? `<rect x="${x + 1}" y="${y + 1}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${fill}" stroke="var(--nn-lost)" stroke-width="2"/>`
        : free
          ? `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}" stroke="var(--gray)" stroke-opacity="0.45"/>`
          : `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}"/>`
    }
    return { svg: g, lostBlocks: Math.max(0, pd - ph), r }
  }

  function lostText(n: number) {
    return n === 0 ? "no blocks" : n === 1 ? "1 block" : `${n} blocks`
  }

  function renderGrids() {
    const a = gridSVG([], t)
    const b = gridSVG(cur, t)
    const g0 = $("nn-g0")
    const gA = $("nn-gA")
    const gB = $("nn-gB")
    const v0 = $("nn-v0")
    const vA = $("nn-vA")
    const vB = $("nn-vB")
    const c1 = $("nn-c1")
    const c4 = $("nn-c4")
    if (g0) {
      g0.innerHTML = a.svg
      g0.setAttribute("aria-label", `${a.lostBlocks} protected blocks lost at ${t.toFixed(1)} seconds`)
    }
    if (gA) {
      gA.innerHTML = a.svg
      gA.setAttribute("aria-label", `Without protection, ${a.lostBlocks} protected blocks lost`)
    }
    if (gB) {
      gB.innerHTML = b.svg
      gB.setAttribute("aria-label", `With these knobs, ${b.lostBlocks} protected blocks lost`)
    }
    const paint = (el: HTMLElement | null, n: number) => {
      if (!el) return
      el.className = "nn-lost" + (n > 2 ? " is-bad" : " is-ok")
      el.innerHTML = `${n}<small>blocks lost</small>`
    }
    paint(v0, a.lostBlocks)
    paint(vA, a.lostBlocks)
    paint(vB, b.lostBlocks)
    const need = Math.round(a.r.pDemand)
    if (c1) {
      c1.textContent =
        `At ${t.toFixed(1)} seconds the protected tenant needs about ${need} of the 100 blocks. ` +
        (a.lostBlocks > 0
          ? `The noisy tenant has taken ${a.lostBlocks} of them, and those prompts will be recomputed. `
          : "It holds all of them. ") +
        "Block counts are from the formula."
    }
    if (c4) {
      c4.textContent =
        "Same second in the formula. " +
        (a.lostBlocks > 0
          ? `Unprotected, the protected tenant loses ${a.lostBlocks} of about ${need} blocks. `
          : "Unprotected, nothing is lost right now. ") +
        (b.lostBlocks > 0 ? `These knobs still lose ${b.lostBlocks}.` : "These knobs lose none.") +
        " Counts are from the formula."
    }
    return { a, b }
  }

  function lineChart(id: string, withCur: boolean) {
    const svg = $(id)
    if (!svg) return
    const W = 480
    const H = 250
    const ML = 42
    const MR = 12
    const MT = 14
    const MB = 34
    const x = (v: number) => ML + (v / T) * (W - ML - MR)
    const y = (v: number) => MT + (1 - Math.min(v, YMAX) / YMAX) * (H - MT - MB)
    let g = `<rect x="${x(B_END)}" y="${MT}" width="${x(N_END) - x(B_END)}" height="${H - MT - MB}" fill="var(--highlight)" opacity="0.85"/>`
    for (let v = 0; v <= YMAX; v += 200) {
      g += `<line x1="${ML}" y1="${y(v)}" x2="${W - MR}" y2="${y(v)}" stroke="var(--lightgray)"/>`
      g += `<text x="${ML - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`
    }
    ;[0, 15, 30, 45, 60].forEach((v) => {
      g += `<text x="${x(v)}" y="${H - MB + 16}" text-anchor="middle">${v}s</text>`
    })
    g += `<text x="${x(30)}" y="${H - 4}" text-anchor="middle" fill="var(--nn-noisy-ink)">noisy tenant active</text>`
    g += `<text x="${W - MR}" y="12" text-anchor="end">ms to first token</text>`
    g += `<line x1="${ML}" y1="${y(TARGET)}" x2="${W - MR}" y2="${y(TARGET)}" stroke="var(--nn-lost)" stroke-dasharray="5 4"/>`
    const pts = (list: string[]) => {
      const shown = series(list).filter((p) => p.t <= t + 1e-6)
      if (!shown.length || shown[shown.length - 1].t < t - 1e-6) shown.push({ t, lat: sample(list, t).lat })
      return shown.map((p) => `${x(p.t).toFixed(1)},${y(p.lat).toFixed(1)}`).join(" ")
    }
    const a = sample([], t)
    if (withCur) {
      g += `<polyline points="${pts([])}" fill="none" stroke="var(--gray)" stroke-opacity="0.7" stroke-width="1.75"/>`
      g += `<polyline points="${pts(cur)}" fill="none" stroke="var(--nn-protect)" stroke-width="2.75" stroke-linejoin="round"/>`
      const b = sample(cur, t)
      g += `<line x1="${x(t)}" y1="${MT}" x2="${x(t)}" y2="${H - MB}" stroke="var(--dark)"/>`
      g += `<circle cx="${x(t)}" cy="${y(a.lat)}" r="4" fill="var(--gray)" stroke="var(--light)" stroke-width="2"/>`
      g += `<circle cx="${x(t)}" cy="${y(b.lat)}" r="5" fill="var(--nn-protect)" stroke="var(--light)" stroke-width="2"/>`
      svg.setAttribute(
        "aria-label",
        `Formula for wait. At ${t.toFixed(1)} seconds: ${Math.round(b.lat)} ms with these knobs, ${Math.round(a.lat)} ms with none`,
      )
    } else {
      g += `<polyline points="${pts([])}" fill="none" stroke="var(--nn-noisy)" stroke-width="2.75" stroke-linejoin="round"/>`
      g += `<line x1="${x(t)}" y1="${MT}" x2="${x(t)}" y2="${H - MB}" stroke="var(--dark)"/>`
      g += `<circle cx="${x(t)}" cy="${y(a.lat)}" r="5" fill="var(--nn-noisy)" stroke="var(--light)" stroke-width="2"/>`
      svg.setAttribute("aria-label", `Formula with no protection, ${Math.round(a.lat)} ms at ${t.toFixed(1)} seconds`)
    }
    svg.innerHTML = g
  }

  function renderCharts(aLat: number, bLat: number) {
    lineChart("nn-chart0", false)
    lineChart("nn-chart", true)
    const c3 = $("nn-c3")
    const c5 = $("nn-c5")
    if (c3) {
      c3.textContent =
        `In this formula, no protection peaks near ${Math.round(bare.peak)} ms, ${(bare.peak / BASE).toFixed(1)} times the ${BASE} ms I set as quiet, and sits above the ${TARGET} ms example line for ${bare.over.toFixed(0)} seconds. ` +
        `Now at ${t.toFixed(1)} s: about ${Math.round(aLat)} ms.`
    }
    const sc = stats(cur)
    if (c5) {
      c5.textContent =
        `In this formula these knobs peak near ${Math.round(sc.peak)} ms against ${Math.round(bare.peak)} ms with none, and spend ${sc.over.toFixed(0)} seconds over the example line. ` +
        `At ${t.toFixed(1)} s the wait is about ${Math.round(bLat)} ms against ${Math.round(aLat)} ms. Assumed.`
    }
  }

  function renderTable() {
    const tbl = $("nn-tbl")
    if (!tbl) return
    const rows = PRESETS.slice()
    if (!rows.some((p) => sameSet(p.cfg, cur))) {
      rows.push({ id: "mix", name: "Your mix", cfg: cur, note: "Your own combination of layers." })
    }
    const body = rows
      .map((p) => {
        const st = stats(p.cfg)
        const sel = sameSet(p.cfg, cur) ? " is-sel" : ""
        return `<tr class="${sel.trim()}" data-id="${p.id}" tabindex="0"><td>${esc(p.name)}</td><td class="n">${Math.round(st.peak)}</td><td class="n">${st.over.toFixed(1)}</td><td class="n">${Math.round(st.kept * 100)}%</td><td>${esc(p.note)}</td></tr>`
      })
      .join("")
    tbl.innerHTML =
      `<thead><tr><th>Setup</th><th class="n">Peak wait (ms)</th><th class="n">Seconds over target</th><th class="n">Throughput kept</th><th>What it means</th></tr></thead><tbody>${body}</tbody>`
  }

  function renderCoverage() {
    const cov = $("nn-cov")
    const c7 = $("nn-c7")
    if (!cov) return
    const cell = (cut: number, txt: string) => {
      const cls = cut >= 0.6 ? "is-full" : cut > 0.05 ? "is-part" : "is-none"
      return `<td class="${cls}">${txt}</td>`
    }
    const rows = KEYS.map((k) => {
      const L = LAYERS[k]
      const c = 1 - L.cs
      const s = 1 - L.ss
      const cc = L.cap ? 1 : 1 - L.cache
      const ct = L.cap
        ? L.pCap
          ? `hard ${L.cap}/${L.pCap} split`
          : `noisy capped at ${L.cap}`
        : cc > 0.05
          ? `-${Math.round(cc * 100)}% demand`
          : "none"
      return `<tr><td>${esc(L.name)}</td>${cell(c, c > 0.05 ? `-${Math.round(c * 100)}%` : "none")}${cell(s, s > 0.05 ? `-${Math.round(s * 100)}%` : "none")}${cell(cc, esc(ct))}</tr>`
    }).join("")
    cov.innerHTML = `<thead><tr><th>Layer</th><th>Compute</th><th>Slots</th><th>Cache</th></tr></thead><tbody>${rows}</tbody>`
    if (c7) {
      const q = stats(["quota"])
      const f = stats(["fair"])
      c7.textContent =
        `No single knob touches every term. In the formula a KV cap alone still peaks near ${Math.round(q.peak)} ms, because compute and slots are untouched, and fair scheduling alone near ${Math.round(f.peak)} ms, because blocks can still be lost. The percentages are the multipliers I chose.`
    }
  }

  function renderBar(aLost: number, bLost: number, aLat: number, bLat: number) {
    const slider = $("nn-t") as HTMLInputElement | null
    const tl = $("nn-tl")
    const ph = $("nn-ph")
    const play = $("nn-play")
    const now = $("nn-now")
    const phase = phaseOf(t)
    if (slider) {
      slider.value = String(t)
      slider.setAttribute("aria-valuetext", `${t.toFixed(1)} seconds, ${PH[phase]}`)
    }
    if (tl) tl.textContent = `${t.toFixed(1)}s`
    if (ph) {
      ph.textContent = PH[phase]
      ph.setAttribute("data-p", phase)
    }
    if (play) {
      const atEnd = !playing && t >= T
      play.textContent = playing ? "Pause" : atEnd ? "Replay" : "Play"
      play.setAttribute("aria-pressed", playing ? "true" : "false")
    }
    if (now) {
      const yours =
        cur.length > 0
          ? `These knobs wait <strong>${Math.round(bLat)} ms</strong> and lose ${lostText(bLost)}. `
          : ""
      const phaseTxt = phase === "before" ? "Quiet." : phase === "during" ? "Noisy tenant on." : "Burst over."
      now.innerHTML = `${t.toFixed(1)}s. ${phaseTxt} ${yours}No protection waits <strong>${Math.round(aLat)} ms</strong> and loses ${lostText(aLost)}.`
    }
  }

  function sync() {
    if (!$("nn")) {
      playing = false
      return
    }
    const grids = renderGrids()
    renderBar(grids.a.lostBlocks, grids.b.lostBlocks, grids.a.r.lat, grids.b.r.lat)
    renderCharts(grids.a.r.lat, grids.b.r.lat)
  }

  function setCfg(list: string[]) {
    cur = list
    renderControls()
    renderTable()
    sync()
  }

  function hold() {
    held = true
    loop = false
    window.clearTimeout(autoTimer)
  }

  function start(from: number | null) {
    window.clearTimeout(autoTimer)
    if (from != null) t = from
    playing = true
    last = performance.now()
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(tick)
    sync()
  }

  function tick(ts: number) {
    if (!playing) return
    const step = Math.min(0.25, (ts - last) / 1000)
    last = ts
    t += step * RATE
    if (t >= T) {
      if (loop) t = 0
      else {
        t = T
        playing = false
      }
    }
    sync()
    if (playing) raf = requestAnimationFrame(tick)
  }

  function scrub(svg: SVGSVGElement, e: PointerEvent) {
    const r = svg.getBoundingClientRect()
    if (r.width <= 0) return
    const vx = ((e.clientX - r.left) / r.width) * 480
    t = Math.round(Math.min(T, Math.max(0, ((vx - 42) / (480 - 42 - 12)) * T)) / STEP) * STEP
    hold()
    playing = false
    sync()
  }

  function mount() {
    const root = $("nn")
    if (!root) return
    const times = $("nn-times")
    if (times) {
      const n = Math.round(bare.peak / BASE)
      times.textContent = `${WORDS[n] ?? String(n)} times`
    }
    renderControls()
    renderTable()
    renderCoverage()
    sync()

    $("nn-presets")?.addEventListener("click", (e) => {
      const b = (e.target as Element).closest("button")
      if (!b) return
      const id = b.getAttribute("data-id")
      const preset = PRESETS.find((p) => p.id === id)
      if (!preset) return
      hold()
      setCfg(preset.cfg.slice())
    })
    $("nn-layers")?.addEventListener("change", (e) => {
      const input = e.target as HTMLInputElement
      const k = input.getAttribute("data-k")
      if (!k) return
      hold()
      setCfg(KEYS.filter((x) => (x === k ? input.checked : cur.indexOf(x) >= 0)))
    })
    const slider = $("nn-t")
    slider?.addEventListener("input", (e) => {
      hold()
      t = parseFloat((e.target as HTMLInputElement).value)
      playing = false
      sync()
    })
    $("nn-replay")?.addEventListener("click", () => {
      held = false
      loop = true
      start(0)
    })
    $("nn-play")?.addEventListener("click", () => {
      hold()
      if (playing) {
        playing = false
        sync()
        return
      }
      start(t >= T ? 0 : null)
    })
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!reduce) {
      loop = true
      start(0)
    } else {
      loop = false
    }
    const tbl = $("nn-tbl")
    const applyRow = (tr: HTMLElement) => {
      const id = tr.getAttribute("data-id")
      if (!id || id === "mix") return
      const preset = PRESETS.find((p) => p.id === id)
      if (!preset) return
      hold()
      setCfg(preset.cfg.slice())
    }
    tbl?.addEventListener("click", (e) => {
      const tr = (e.target as Element).closest("tr[data-id]")
      if (tr instanceof HTMLElement) applyRow(tr)
    })
    tbl?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return
      const tr = (e.target as Element).closest("tr[data-id]")
      if (!(tr instanceof HTMLElement)) return
      e.preventDefault()
      applyRow(tr)
    })
    ;["nn-chart", "nn-chart0"].forEach((id) => {
      const c = $(id)
      if (!(c instanceof SVGSVGElement)) return
      let drag = false
      c.tabIndex = 0
      c.addEventListener("pointerdown", (e) => {
        drag = true
        try {
          c.setPointerCapture(e.pointerId)
        } catch {
          /* ignore */
        }
        scrub(c, e)
      })
      c.addEventListener("pointermove", (e) => {
        if (drag) scrub(c, e)
      })
      c.addEventListener("pointerup", () => {
        drag = false
      })
      c.addEventListener("pointercancel", () => {
        drag = false
      })
      c.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
        e.preventDefault()
        const dir = e.key === "ArrowRight" ? 1 : -1
        const jump = e.shiftKey ? 5 : STEP
        hold()
        t = Math.min(T, Math.max(0, Math.round((t + dir * jump) / STEP) * STEP))
        playing = false
        sync()
      })
    })
  }

  document.addEventListener("nav", () => {
    const root = $("nn")
    if (!root) {
      playing = false
      held = false
      window.clearTimeout(autoTimer)
      cancelAnimationFrame(raf)
      return
    }
    if (root.dataset.ready === "1") return
    root.dataset.ready = "1"
    playing = false
    held = false
    loop = true
    t = 0
    cur = ["limiter", "quota", "fair"]
    mount()
  })
})()
