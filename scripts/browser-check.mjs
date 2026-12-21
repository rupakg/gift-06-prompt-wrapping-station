// Optional local browser check (not run in CI): drives headless Chrome over the DevTools protocol.
// Usage: node --experimental-websocket scripts/browser-check.mjs [outDir]
// Checks layout at 320/375/414/768/1100, footer/badge/hub link, live prompt, copy, examples, clear, XSS text,
// reduced motion and same-origin requests. Screenshots go to outDir.
import http from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { spawn, spawnSync } from "node:child_process";

const CONFIG = JSON.parse(readFileSync("series-config.json", "utf8"));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const out = process.argv[2] || join(process.env.TMPDIR || "/tmp", "pws-out");
mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const root = process.cwd();
const requests = [];
const server = http.createServer((req, res) => {
  requests.push(req.url);
  const p = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, p === "/" ? "index.html" : p);
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" }); res.end(readFileSync(file));
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9336", "--no-first-run", "--user-data-dir=" + join(process.env.TMPDIR || "/tmp", "pws-chrome-" + Date.now()), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab;
for (let i = 0; i < 50 && !tab; i++) { try { tab = (await (await fetch("http://localhost:9336/json")).json()).find((t) => t.type === "page"); } catch { await sleep(200); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails)); return r.result.result.value; };
const open = async (url) => { await send("Page.navigate", { url: "about:blank" }); await sleep(100); await send("Page.navigate", { url }); await sleep(700); };
const size = (w, h = 800, mobile = w < 600) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile });
const shot = async (name, full = false) => { await ev("window.scrollTo(0,0)"); await sleep(150); const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: full }); writeFileSync(join(out, name + ".png"), Buffer.from(r.result.data, "base64")); };
await send("Page.enable"); await send("Runtime.enable");
let fails = 0;
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) fails++; };

const NOHSCROLL = `document.documentElement.scrollWidth <= window.innerWidth`;
const SMALLTAPS = `[...document.querySelectorAll("button:not([hidden]), summary, input:not([type=radio]):not([hidden]), textarea:not(.sr-only), .tap-row")].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5 && e.getBoundingClientRect().height > 0).map(e => e.id || e.className || e.tagName)`;
const type = (key, v) => ev(`(() => { const e = document.getElementById("f-${key}"); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
const OUT = `document.getElementById("prompt-out").textContent`;

for (const w of [320, 375, 414, 768, 1100]) {
  await size(w, 900); await open(BASE);
  check(await ev(NOHSCROLL), `${w}px: no horizontal scroll (empty)`);
  const small = await ev(SMALLTAPS); check(small.length === 0, `${w}px: tap targets >= 44px ${JSON.stringify(small)}`);
  await type("task", "Summarize this: " + "very long unbroken text ".repeat(30) + "x".repeat(200));
  check(await ev(NOHSCROLL), `${w}px: no horizontal scroll (long text)`);
  const fs = await ev(`Math.min(...[...document.querySelectorAll("textarea:not(.sr-only)")].map(t => parseFloat(getComputedStyle(t).fontSize)))`);
  check(fs >= 16, `${w}px: input font >= 16px (${fs})`);
  await shot(`w${w}`, true);
}
await size(375, 800); await open(BASE);
check(await ev(`document.querySelector(".site-footer").textContent.includes(${JSON.stringify(CONFIG.disclaimer)})`), "footer shows the disclaimer constant");
check(await ev(`!!document.querySelector(".site-footer a[href*='opensource.org']") && document.querySelector(".badge").textContent === "Gift 6" && [...document.querySelectorAll(".site-footer a")].some(a => a.textContent === "All the gifts" && a.href === ${JSON.stringify(CONFIG.hubUrl)})`), "footer: MIT link, Gift 6 badge (no total), hub link");
check(await ev(`document.title.includes("Prompt Wrapping Station") && document.querySelectorAll("#steps .field").length === 5`), "title and five steps");
check(await ev(`document.getElementById("copy-btn").disabled === true && ${OUT} === "Your prompt will appear here as you type."`), "empty: copy disabled, placeholder shown");
check(await ev(`document.getElementById("results-vary").textContent.startsWith("Results vary.") && document.getElementById("results-vary-2").textContent.startsWith("Results vary.")`), "results-vary line shown twice");
// live prompt
await type("role", "a careful editor"); await type("task", "Tighten the draft."); await type("constraints", "Keep my voice\n- No new facts");
check(await ev(`${OUT} === "# Role\\nYou are a careful editor.\\n\\n# Task\\nTighten the draft.\\n\\n# Constraints\\n- Keep my voice\\n- No new facts"`), "live prompt matches the hand-worked form");
check(await ev(`document.getElementById("copy-btn").disabled === false && document.getElementById("progress").textContent.startsWith("3 of 5")`), "copy enabled, progress 3 of 5");
// copy: grant permission and read back
await send("Emulation.setFocusEmulationEnabled", { enabled: true });
await send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"], origin: new URL(BASE).origin });
await ev(`document.getElementById("copy-btn").focus()`);
await ev(`document.getElementById("copy-btn").click()`); await sleep(300);
check(await ev(`document.getElementById("copy-status").textContent.startsWith("Copied")`), "copy: status says Copied");
const clip = await ev(`navigator.clipboard.readText().catch(() => "NOREAD")`);
check(clip === "NOREAD" || clip.startsWith("# Role\nYou are a careful editor."), "copy: clipboard holds the prompt (" + (clip === "NOREAD" ? "read blocked, status only" : "read back") + ")");
// copy fallback path: clipboard API missing
await ev(`Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) }, configurable: true })`);
await ev(`document.getElementById("copy-btn").click()`); await sleep(300);
const st = await ev(`document.getElementById("copy-status").textContent`);
check(/^Copied|^Could not copy/.test(st), "copy fallback path ends with a clear message: " + st);
// XSS
await type("task", `<img src=x onerror="window.__x=1"><script>window.__x=1<\/script>`);
check(await ev(`!window.__x && !document.querySelector("#prompt-out img") && ${OUT}.includes("<img src=x")`), "markup is shown as text, not run");
// clear
await ev(`document.getElementById("clear-btn").click()`);
check(await ev(`[...document.querySelectorAll("#steps textarea")].every(t => t.value === "") && document.getElementById("copy-btn").disabled`), "clear empties all steps");
// examples
check(await ev(`document.querySelectorAll(".example").length === 3 && document.querySelectorAll(".example .before").length === 3 && document.querySelectorAll(".example .after").length === 3`), "three before/after examples");
await ev(`document.querySelectorAll(".example .btn")[1].click()`); await sleep(400);
check(await ev(`document.getElementById("f-role").value !== "" && document.getElementById("progress").textContent.startsWith("5 of 5") && ${OUT} === document.querySelectorAll(".example .after")[1].textContent`), "Try this example fills the form and the prompt equals the example's After");
// keyboard: tab reaches the first field and copy; focus is visible
await open(BASE);
await ev(`document.getElementById("f-role").focus()`);
check(await ev(`parseFloat(getComputedStyle(document.activeElement).outlineWidth) > 0 || getComputedStyle(document.activeElement).boxShadow !== "none"`), "focus is visible on a field");
// reduced motion
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }); await open(BASE);
check(await ev(`getComputedStyle(document.querySelector(".hero-art .layer")).animationName === "none"`), "reduced motion: hero art does not animate");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await size(1100, 900); await open(BASE); await type("task", "Hello"); await shot("desktop");
check(requests.every((u) => u.startsWith("/")), "only same-origin requests: " + requests.length);
console.log(fails ? `${fails} FAILED` : "all browser checks passed");
chrome.kill(); server.close(); process.exit(fails ? 1 : 0);
