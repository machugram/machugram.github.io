;(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const N = 12
  const LENS = [3, 8, 4, 11, 5, 2, 9, 6, 10, 3, 7, 4, 12, 5, 6, 2]

  type Req = { id: number; len: number; done: number }
  type DraftName = "sharp" | "weak"
  type Draft = {
    guesses: string[]
    ok: boolean[]
    kept: string[]
    fix: string
    line: string
  }

  const DRAFTS: Record<DraftName, Draft> = {
    sharp: {
      guesses: ["blue", "because", "air", "is"],
      ok: [true, true, true, false],
      kept: ["blue", "because", "air"],
      fix: "scatters",
      line: "4 words for 1 trip through the big robot.",
    },
    weak: {
      guesses: ["green", "grass", "grows", "tall"],
      ok: [false, false, false, false],
      kept: [],
      fix: "blue",
      line: "1 word for 1 trip. The first miss ends the guess.",
    },
  }

  function $(id: string) {
    return document.getElementById(id)
  }

  function sleep(ms: number) {
    return new Promise((resolve) => window.setTimeout(resolve, reduce ? 0 : ms))
  }

  function chipsIn(id: string) {
    const box = $(id)
    if (!box) return []
    return [...box.querySelectorAll<HTMLElement>(".ow-chip")]
  }

  let heroRun = 0
  let pdRun = 0
  let kvRun = 0
  let spRun = 0
  let batchTimer: ReturnType<typeof setInterval> | null = null
  let batchObserver: IntersectionObserver | null = null
  let batchWanted = false
  let batchVisible = false
  let batchTick: (() => void) | null = null

  function stopBatch() {
    if (batchTimer != null) {
      window.clearInterval(batchTimer)
      batchTimer = null
    }
    batchObserver?.disconnect()
    batchObserver = null
    batchWanted = false
    batchVisible = false
    batchTick = null
  }

  function cancelRuns() {
    heroRun++
    pdRun++
    kvRun++
    spRun++
    stopBatch()
  }

  function syncBatch() {
    const should = batchWanted && batchVisible && !document.hidden && !reduce
    if (should && batchTimer == null && batchTick) {
      batchTimer = window.setInterval(batchTick, 480)
    }
    if (!should && batchTimer != null) {
      window.clearInterval(batchTimer)
      batchTimer = null
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!$("ow-batch")) batchWanted = false
    syncBatch()
  })

  function mountHero() {
    const button = $("ow-hero-play")
    const count = $("ow-hero-count")
    const list = chipsIn("ow-hero-chips")
    if (!button || !count || list.length === 0) return

    button.addEventListener("click", async () => {
      const run = ++heroRun
      button.setAttribute("aria-pressed", "true")
      for (const chip of list) chip.classList.remove("is-fresh")
      for (const chip of list) chip.classList.add("is-off")
      count.textContent = "0"
      for (let i = 0; i < list.length; i++) {
        await sleep(380)
        if (run !== heroRun || !document.body.contains(button)) return
        if (i > 0) list[i - 1].classList.remove("is-fresh")
        list[i].classList.remove("is-off")
        list[i].classList.add("is-fresh")
        count.textContent = String(i + 1)
      }
      if (run !== heroRun) return
      button.textContent = "Replay"
      button.setAttribute("aria-pressed", "false")
    })
  }

  function mountPd() {
    const button = $("ow-pd-play")
    const count = $("ow-pd-count")
    const question = chipsIn("ow-pd-q")
    const answer = chipsIn("ow-pd-a")
    if (!button || !count || question.length === 0) return

    button.addEventListener("click", async () => {
      const run = ++pdRun
      button.setAttribute("aria-pressed", "true")
      for (const chip of question.concat(answer)) {
        chip.classList.add("is-off")
        chip.classList.remove("is-read", "is-fresh")
      }
      count.textContent = "0"
      await sleep(420)
      if (run !== pdRun || !document.body.contains(button)) return
      for (const chip of question) {
        chip.classList.remove("is-off")
        chip.classList.add("is-read")
      }
      count.textContent = "1"
      for (let i = 0; i < answer.length; i++) {
        await sleep(520)
        if (run !== pdRun || !document.body.contains(button)) return
        if (i > 0) answer[i - 1].classList.remove("is-fresh")
        answer[i].classList.remove("is-off")
        answer[i].classList.add("is-fresh")
        count.textContent = String(i + 2)
      }
      if (run !== pdRun) return
      button.setAttribute("aria-pressed", "false")
    })
  }

  function kvOn() {
    const on = $("ow-kv-on")
    return on instanceof HTMLInputElement ? on.checked : true
  }

  function drawKv(upTo: number) {
    const grid = $("ow-kv-grid")
    const work = $("ow-kv-work")
    const big = $("ow-kv-big")
    if (!grid || !work || !big) return
    const on = kvOn()
    grid.replaceChildren()
    for (let k = 1; k <= N; k++) {
      const row = document.createElement("div")
      row.className = "r" + (k > upTo ? " is-wait" : "")
      for (let j = 1; j <= k; j++) {
        const cell = document.createElement("span")
        cell.className = "c " + (on && j < k ? "is-memo" : "is-new")
        row.append(cell)
      }
      grid.append(row)
    }
    const shown = Math.max(0, Math.min(N, upTo))
    const cells = on ? shown : (shown * (shown + 1)) / 2
    const full = on ? 1000 : (1000 * 1001) / 2
    work.textContent = cells.toLocaleString("en-US")
    big.textContent = full.toLocaleString("en-US")
  }

  async function playKv() {
    const run = ++kvRun
    for (let u = 0; u <= N; u++) {
      drawKv(u)
      await sleep(160)
      if (run !== kvRun || !$("ow-kv")) return
    }
  }

  function mountKv() {
    const button = $("ow-kv-play")
    if (!button || !$("ow-kv-grid")) return
    drawKv(N)
    button.addEventListener("click", () => {
      void playKv()
    })
    for (const input of document.querySelectorAll('input[name="ow-kv"]')) {
      input.addEventListener("change", () => {
        void playKv()
      })
    }
  }

  function mountBatch() {
    const toy = $("ow-batch")
    const button = $("ow-batch-play")
    const staticBox = $("ow-lanes-static")
    const contBox = $("ow-lanes-cont")
    const uStatic = $("ow-u-static")
    const fStatic = $("ow-f-static")
    const uCont = $("ow-u-cont")
    const fCont = $("ow-f-cont")
    if (!toy || !button || !staticBox || !contBox || !uStatic || !fStatic || !uCont || !fCont) return

    function makeSim(mode: "static" | "cont", box: HTMLElement) {
      const lanes: (Req | null)[] = [null, null, null, null]
      let next = 0
      let finished = 0
      let busy = 0
      let total = 0
      const rows: { lane: HTMLElement; fill: HTMLElement; lab: HTMLElement }[] = []
      for (let i = 0; i < 4; i++) {
        const lane = document.createElement("div")
        lane.className = "ow-lane is-empty"
        const fill = document.createElement("div")
        fill.className = "ow-fill"
        const lab = document.createElement("div")
        lab.className = "ow-lab"
        lab.textContent = "empty seat"
        lane.append(fill, lab)
        box.append(lane)
        rows.push({ lane, fill, lab })
      }

      function step() {
        const allEmpty = lanes.every((lane) => lane === null)
        for (let i = 0; i < 4; i++) {
          if (lanes[i] === null && (mode === "cont" || allEmpty)) {
            const id = next++
            lanes[i] = { id, len: LENS[id % LENS.length], done: 0 }
          }
        }
        for (let i = 0; i < 4; i++) {
          total++
          const req = lanes[i]
          if (req && req.done < req.len) {
            req.done++
            busy++
          }
        }
        if (mode === "cont") {
          for (let i = 0; i < 4; i++) {
            const req = lanes[i]
            if (req && req.done >= req.len) {
              finished++
              lanes[i] = null
            }
          }
        } else if (lanes.every((req) => req && req.done >= req.len)) {
          finished += 4
          for (let i = 0; i < 4; i++) lanes[i] = null
        }
      }

      function render(util: HTMLElement, done: HTMLElement) {
        for (let i = 0; i < 4; i++) {
          const req = lanes[i]
          const row = rows[i]
          if (!req) {
            row.lane.className = "ow-lane is-empty"
            row.fill.style.width = "0%"
            row.lab.textContent = "empty seat"
          } else if (req.done >= req.len) {
            row.lane.className = "ow-lane is-wait"
            row.fill.style.width = "100%"
            row.lab.textContent = `kid ${req.id + 1} waiting`
          } else {
            row.lane.className = "ow-lane"
            row.fill.style.width = `${(100 * req.done) / req.len}%`
            row.lab.textContent = `kid ${req.id + 1}`
          }
        }
        util.textContent = total ? `${Math.round((100 * busy) / total)}%` : "0%"
        done.textContent = String(finished)
      }

      return { step, render }
    }

    const waiting = makeSim("static", staticBox)
    const filling = makeSim("cont", contBox)
    for (let i = 0; i < 18; i++) {
      waiting.step()
      filling.step()
    }
    const tick = () => {
      waiting.step()
      filling.step()
      waiting.render(uStatic, fStatic)
      filling.render(uCont, fCont)
    }
    tick()
    batchTick = tick

    if (reduce) {
      button.textContent = "Step"
      button.setAttribute("aria-pressed", "false")
      button.addEventListener("click", tick)
      return
    }

    batchWanted = true
    button.addEventListener("click", () => {
      batchWanted = !batchWanted
      button.textContent = batchWanted ? "Pause" : "Play"
      button.setAttribute("aria-pressed", batchWanted ? "true" : "false")
      syncBatch()
    })

    if ("IntersectionObserver" in window) {
      batchObserver = new IntersectionObserver(
        (entries) => {
          batchVisible = entries.some((entry) => entry.isIntersecting)
          syncBatch()
        },
        { threshold: 0.25 },
      )
      batchObserver.observe(toy)
    } else {
      batchVisible = true
      syncBatch()
    }
  }

  function draftName(): DraftName {
    const weak = $("ow-sp-weak")
    return weak instanceof HTMLInputElement && weak.checked ? "weak" : "sharp"
  }

  function markFor(draft: Draft, index: number) {
    if (draft.ok[index]) return { cls: "is-ok", text: "yes" }
    const firstMiss = draft.ok.indexOf(false)
    if (index === firstMiss) return { cls: "is-no", text: "no" }
    return { cls: "is-drop", text: "drop" }
  }

  function chip(text: string, cls: string) {
    const el = document.createElement("span")
    el.className = "ow-chip " + cls
    el.textContent = text
    return el
  }

  function renderDraft(draft: Draft, marks: boolean) {
    const guesses = $("ow-sp-guess")
    const kept = $("ow-sp-keep")
    const out = $("ow-sp-out")
    if (!guesses || !kept || !out) return
    guesses.replaceChildren()
    kept.replaceChildren()
    for (let i = 0; i < draft.guesses.length; i++) {
      const el = chip(draft.guesses[i], "is-guess")
      if (marks) {
        const mark = markFor(draft, i)
        const tag = document.createElement("span")
        tag.className = "ow-mk " + mark.cls
        tag.textContent = mark.text
        el.append(tag)
      }
      guesses.append(el)
    }
    for (const word of draft.kept) kept.append(chip(word, "is-keep"))
    if (marks) kept.append(chip(draft.fix, "is-fix"))
    out.textContent = marks ? draft.line : "The helper is guessing…"
  }

  async function playDraft() {
    const run = ++spRun
    const draft = DRAFTS[draftName()]
    const button = $("ow-sp-play")
    const guesses = $("ow-sp-guess")
    const kept = $("ow-sp-keep")
    const out = $("ow-sp-out")
    if (!button || !guesses || !kept || !out) return
    if (reduce) {
      renderDraft(draft, true)
      return
    }
    button.setAttribute("aria-pressed", "true")
    guesses.replaceChildren()
    kept.replaceChildren()
    out.textContent = "The helper is guessing…"
    const drawn: HTMLElement[] = []
    for (let i = 0; i < draft.guesses.length; i++) {
      await sleep(380)
      if (run !== spRun || !document.body.contains(button)) return
      const el = chip(draft.guesses[i], "is-guess")
      guesses.append(el)
      drawn.push(el)
    }
    await sleep(560)
    if (run !== spRun || !document.body.contains(button)) return
    out.textContent = "The big robot checks every guess in one trip."
    await sleep(640)
    if (run !== spRun || !document.body.contains(button)) return
    drawn.forEach((el, i) => {
      const mark = markFor(draft, i)
      const tag = document.createElement("span")
      tag.className = "ow-mk " + mark.cls
      tag.textContent = mark.text
      el.append(tag)
    })
    await sleep(520)
    if (run !== spRun || !document.body.contains(button)) return
    for (const word of draft.kept) {
      kept.append(chip(word, "is-keep"))
      await sleep(220)
      if (run !== spRun || !document.body.contains(button)) return
    }
    kept.append(chip(draft.fix, "is-fix"))
    out.textContent = draft.line
    button.setAttribute("aria-pressed", "false")
  }

  function mountSp() {
    const button = $("ow-sp-play")
    if (!button || !$("ow-sp-guess")) return
    button.addEventListener("click", () => {
      void playDraft()
    })
    for (const input of document.querySelectorAll('input[name="ow-sp"]')) {
      input.addEventListener("change", () => {
        spRun++
        const play = $("ow-sp-play")
        if (play) play.setAttribute("aria-pressed", "false")
        renderDraft(DRAFTS[draftName()], true)
      })
    }
  }

  document.addEventListener("nav", () => {
    const root = $("ow-hero")
    if (!root) {
      cancelRuns()
      return
    }
    if (root.dataset.ready === "1") return
    root.dataset.ready = "1"
    mountHero()
    mountPd()
    mountKv()
    mountBatch()
    mountSp()
  })
})()
