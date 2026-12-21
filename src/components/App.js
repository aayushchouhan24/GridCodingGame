// The page around the game: level picker, lesson panel, running code in the worker, saved progress.
import { worlds, levels } from "../levels/index.js"
import { setup } from "../engine/world.js"
import { editor, consoleBox, log, resetConsoleLine, showToast } from "./Editor.js"
import { game, scene, transition } from "./Game.js"

const runButton = document.querySelector(".runButton")
const info = document.querySelector(".infoBlock .info")
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
}
const done = new Set(store.get("gcg-done", []))
let level, seed, worker, timer, running = false

const isRandom = l => typeof l.map === "function" || typeof l.data === "function"
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]))
// Lesson text: ``` blocks, `code`, "- " bullets, line breaks
const rich = text => esc(text).split("```").map((part, i) => i % 2
  ? `<pre>${part.replace(/^\n|\n$/g, "")}</pre>`
  : part.replace(/`([^`]+)`/g, "<code>$1</code>").split("\n").filter(l => l.trim()).map(l => l.startsWith("- ") ? `<li>${l.slice(2)}</li>` : `<p>${l}</p>`).join("")
).join("")
const preview = v => { const s = JSON.stringify(v); return s.length > 400 ? s.slice(0, 400) + " …" : s }

/** In-game confirm box. Resolves true on the main button, false on Cancel, Escape or a click outside. */
function ask(title, text, okLabel) {
  const box = document.querySelector(".ask")
  box.querySelector("b").textContent = title
  box.querySelector("p").textContent = text
  box.querySelector("[data-ok]").textContent = okLabel
  box.classList.add("open")
  box.querySelector("[data-ok]").focus()
  return new Promise(done => {
    const end = ok => { box.classList.remove("open"); box.onclick = document.onkeydown = null; done(ok) }
    box.onclick = e => { if (e.target.closest("[data-ok]")) end(true); else if (e.target.closest("[data-cancel]") || e.target === box) end(false) }
    document.onkeydown = e => { if (e.key === "Escape") end(false) }
  })
}

function clearConsole() { consoleBox.setValue(""); resetConsoleLine() }

function drawLevel() {
  const run = setup(level, seed)
  scene().stop()
  scene().show({ ...run, grid: run.grid, start: run.start, flag: run.flag, switches: switchesOf(run), gateOpen: false, countGrid: level.worldNumber <= 2, salt: level.index, dataOnMap: !!level.dataOnMap, gateRoom: run.gateRoom, energy: run.data.energy ?? level.energy ?? Infinity })
  return run
}
function switchesOf(run) {
  const out = {}; let i = 0
  run.grid.forEach((row, y) => row.forEach((c, x) => { if (c === "S") out[`${x},${y}`] = !!run.data.switches?.[i++] }))
  return out
}

function renderInfo(run) {
  const { world } = level
  const { hidden, ...shown } = run.data
  const hasData = Object.keys(shown).length > 0
  info.innerHTML = `
    <div class="lvlHead">
      <div><small>World ${level.worldNumber} · ${esc(world.name)} · ${esc(world.difficulty || "")}</small>
      <h2>${level.number === 5 ? '<span class="boss">BOSS</span> ' : ""}${level.number}. ${esc(level.name)}</h2></div>
      <div class="dots">${world.levels.map(l => `<span class="${done.has(l.id) ? "ok" : ""} ${l === level ? "cur" : ""}"></span>`).join("")}</div>
    </div>
    <p class="goal">${rich(level.goal)}</p>
    ${level.learn ? `<div class="learn">${rich(level.learn)}</div>` : ""}
    ${hasData ? `<div class="data"><b>data</b> <code>${esc(preview(shown))}</code></div>` : ""}
    ${hidden ? `<div class="data"><b>hidden list</b> ${hidden.length} items, read with <code>peek(i)</code></div>` : ""}
    ${[level.maxLines && `max ${level.maxLines} lines`, level.maxOps && `max ${level.maxOps} peeks/swaps`, level.maxSwaps && `max ${level.maxSwaps} swaps`, run.maxSteps && `max ${run.maxSteps} steps`].filter(Boolean).map(t => `<span class="limit">${t}</span>`).join(" ")}
    <div class="reveal" data-for="hint" hidden><b>Hint</b>${rich(level.hint || "Read the goal again, step by step.")}</div>
    <div class="reveal" data-for="api" hidden><b>Commands</b>${API_HELP.split("\n").map(l => { const [k, v] = l.split(": "); return `<p><span class="k">${k}</span> ${v.split(/ (?![^(]*\))/).map(c => `<code>${esc(c)}</code>`).join(" ")}</p>` }).join("")}</div>
    <details class="lesson" ${level.number === 1 ? "open" : ""}><summary>Lesson: ${esc(world.concept)}</summary>${rich(world.intro)}</details>
    <div class="buttons" data-sticky>
      <button data-act="hint">Hint</button>
      ${isRandom(level) ? '<button data-act="map">New map</button>' : ""}
      <button data-act="reset">Reset code</button>
      <button data-act="api">Commands</button>
      <button data-act="solution">Solution</button>
      <button data-act="prev" ${level.index === 0 ? "disabled" : ""}>Previous level</button>
      <button data-act="next" class="${done.has(level.id) ? "primary" : ""}" ${level.index === levels.length - 1 ? "disabled" : ""}>Next level</button>
    </div>`
}

const API_HELP = `Moving: right(n) left(n) up(n) down(n) move(dir, n) wait()
Looking: isBlocked(dir) look(dir) here() atFlag() position() map()
Doing: open() press() switchOn() submit(value)
State: coins() energy() inventory() data
Hidden list: size() peek(i) swap(i, j)
Output: print(...) console.log(...)`

let changing = false
/** Plays the level card, and loads the level while the card covers the board. */
async function goTo(index, win) {
  if (changing) return
  changing = true
  const next = levels[Math.max(0, Math.min(levels.length - 1, index))]
  try {
    await transition({ win, title: `Level ${next.worldNumber}-${next.number}`, sub: `${next.number === 5 ? "BOSS: " : ""}${next.name}`, onBlack: () => loadLevel(next.index) })
  } finally { changing = false }
}

function loadLevel(index, keepSeed) {
  level = levels[Math.max(0, Math.min(levels.length - 1, index))]
  if (!keepSeed) seed = Math.floor(Math.random() * 1e9)
  store.set("gcg-level", level.index)
  history.replaceState(null, "", `?level=${level.id}`)
  editor.setValue(store.get(`gcg-code-${level.id}`, null) ?? (level.starter || `// ${level.goal}\n`), 1)
  const run = drawLevel()
  renderInfo(run)
  clearConsole()
  showTab("info")
  updateProgress()
}

function showTab(name) {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("on", t.dataset.tab === name))
  info.hidden = name !== "info"
  document.querySelector(".logs").hidden = name !== "logs"
  if (name === "logs") { document.querySelector(".tab .dot").hidden = true; consoleBox.resize(true) }
}

function updateProgress() { document.querySelector(".progress").textContent = `${done.size} / ${levels.length} done` }

function setRunning(on) {
  running = on
  runButton.querySelector("span").textContent = on ? "Stop" : "Run Code"
}

function stopRun() {
  clearTimeout(timer)
  worker?.terminate(); worker = null
  scene().stop()
  setRunning(false)
}

function run() {
  if (changing) return
  if (running) { stopRun(); log("Stopped.", "#ff6b6b"); return }
  const code = editor.getValue()
  store.set(`gcg-code-${level.id}`, code)
  clearConsole()
  drawLevel()
  showTab("logs")
  setRunning(true)
  worker = new Worker(new URL("../engine/worker.js", import.meta.url), { type: "module" })
  timer = setTimeout(() => { stopRun(); log("Your code ran for 3 seconds without finishing. Is there a loop that never ends?", "#ff6b6b") }, 3000)
  const current = level
  worker.onmessage = async ({ data: r }) => {
    clearTimeout(timer); worker.terminate(); worker = null
    if (r.actions.length) await scene().replay(r.actions, (text, color) => log(text, color))
    if (!running || level !== current) return
    setRunning(false)
    if (r.won) {
      log(`✓ ${r.message} (${r.stats.steps} steps, ${r.stats.lines} lines)`, "#4fd97a")
      const first = !done.has(level.id)
      done.add(level.id); store.set("gcg-done", [...done])
      renderInfo(setup(level, seed)); updateProgress()
      const last = level.index === levels.length - 1
      showToast(last ? "You finished all 100 levels!" : `${first ? "Level complete" : "Solved again"}!`, 1500)
      if (!last) setTimeout(() => { if (level === current && !running) goTo(level.index + 1, true) }, 700)
    } else log(`✗ ${r.message}`, "#ff6b6b")
  }
  worker.onerror = e => { stopRun(); log(`✗ ${e.message || "Could not run the code."}`, "#ff6b6b") }
  worker.postMessage({ id: level.id, code, seed })
}

function openPicker() {
  const modal = document.querySelector(".picker")
  modal.querySelector(".worlds").innerHTML = worlds.map((w, wi) => `
    <div class="world"><div class="wname"><b>${wi + 1}. ${esc(w.name)}</b><small>${esc(w.concept)}</small></div>
    <div class="wlevels">${w.levels.map(l => `<button data-index="${l.index}" class="${done.has(l.id) ? "ok" : ""} ${l === level ? "cur" : ""}" title="${esc(l.name)}">${l.number === 5 ? "★" : l.number}</button>`).join("")}</div></div>`).join("")
  modal.classList.add("open")
}

export function initializeApp() {
  runButton.classList.remove("active")
  runButton.addEventListener("click", run)
  editor.commands.addCommand({ name: "run", bindKey: { win: "Ctrl-Enter", mac: "Cmd-Enter" }, exec: run })
  editor.on("change", () => { if (level) store.set(`gcg-code-${level.id}`, editor.getValue()) })
  document.querySelector(".openLevels").addEventListener("click", openPicker)
  const modal = document.querySelector(".picker")
  modal.addEventListener("click", e => {
    if (e.target === modal || e.target.closest(".close")) modal.classList.remove("open")
    const b = e.target.closest("[data-index]")
    if (b) { stopRun(); modal.classList.remove("open"); goTo(+b.dataset.index) }
  })
  document.querySelector(".tabs").addEventListener("click", e => { const t = e.target.closest(".tab"); if (t) showTab(t.dataset.tab) })
  info.addEventListener("click", e => {
    const act = e.target.closest("[data-act]")?.dataset.act
    if (act === "hint" || act === "api") {
      const box = info.querySelector(`.reveal[data-for="${act}"]`)
      box.hidden = !box.hidden
      if (!box.hidden) box.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
    if (act === "map") { stopRun(); seed = Math.floor(Math.random() * 1e9); renderInfo(drawLevel()); log("New random map.", "#ffd23f") }
    if (act === "reset") { editor.setValue(level.starter || `// ${level.goal}\n`, 1) }
    if (act === "solution") ask("Show the solution?", "It will replace the code in your editor. You can still try it yourself after.", "Show solution").then(ok => {
      // Loaded only when asked for, so the answers are not in the main bundle
      if (ok) import("../../scripts/solutions.js").then(m => { stopRun(); editor.setValue(m.default[level.id].trim() + "\n", 1) })
    })
    if (act === "next") { stopRun(); goTo(level.index + 1) }
    if (act === "prev") { stopRun(); goTo(level.index - 1) }
  })
  const fromUrl = levels.find(l => l.id === new URLSearchParams(location.search).get("level"))
  const start = () => goTo(fromUrl ? fromUrl.index : store.get("gcg-level", 0))
  if (scene()?.layer) start()
  else game.events.once("play-ready", start)
}
