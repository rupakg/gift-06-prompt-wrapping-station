// Entry point. Reads the gift number from <html data-gift>, applies theme, renders shell, wires share.
import config from "./series-config.js";
import { getGift, renderHeader, renderFooter, applyGiftTheme } from "./shell.js";
import { initShare } from "./share.js";

const gift = getGift(document.documentElement.dataset.gift);
if (!gift) throw new Error("Set <html data-gift> to a gift number from series-config.json");

applyGiftTheme(gift);
renderHeader(document.getElementById("site-header"));
renderFooter(document.getElementById("site-footer"), gift);
initShare({
  button: document.getElementById("share-btn"),
  status: document.getElementById("share-status"),
  fallbackInput: document.getElementById("share-fallback"),
  title: `${gift.name} | ${config.seriesName}`,
});

// Data pattern: files in data/ carry a "dataAsOf" date, shown in the "Data as of" slot.
export async function loadData(name) {
  const res = await fetch(`data/${name}.json`);
  if (!res.ok) throw new Error(`Could not load data/${name}.json`);
  const data = await res.json();
  const slot = document.getElementById("data-as-of");
  if (slot && data.dataAsOf) {
    slot.textContent = `Data as of ${data.dataAsOf}`;
    slot.hidden = false;
  }
  return data;
}

// ---- Prompt Wrapping Station ----
import { STEPS, EXAMPLES, RESULTS_VARY, buildPrompt, filledCount, clean } from "./prompt.js";

const $ = (id) => document.getElementById(id);
const form = $("steps");
const out = $("prompt-out");
const inputs = {};

function mk(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") n.textContent = v;
    else if (k === "class") n.className = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

// Steps: built with textContent only, never innerHTML.
STEPS.forEach((s, i) => {
  const id = `f-${s.key}`;
  const hintId = `h-${s.key}`;
  const ta = mk("textarea", { id, rows: String(s.rows), maxlength: String(s.max), "aria-describedby": `${hintId} c-${s.key}`, spellcheck: "true" });
  inputs[s.key] = ta;
  const label = mk("label", { for: id }, mk("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }), `${s.label}`, s.key === "task" ? mk("span", { class: "opt", text: " (start here)" }) : mk("span", { class: "opt", text: " (optional)" }));
  const meta = mk("p", { class: "hint field-meta" }, mk("span", { id: hintId, text: s.hint }), mk("span", { id: `c-${s.key}`, class: "count" }));
  form.insertBefore(mk("div", { class: "field" }, label, ta, meta), $("progress"));
});

function values() {
  return Object.fromEntries(STEPS.map((s) => [s.key, inputs[s.key].value]));
}

function render() {
  const v = values();
  const prompt = buildPrompt(v);
  out.textContent = prompt || "Your prompt will appear here as you type.";
  out.classList.toggle("is-empty", !prompt);
  $("copy-btn").disabled = !prompt;
  STEPS.forEach((s) => { $(`c-${s.key}`).textContent = `${inputs[s.key].value.length} / ${s.max}`; });
  const n = filledCount(v);
  $("progress").textContent = `${n} of ${STEPS.length} steps filled.` + (!clean(v.task) && n ? " Add a task so the AI knows what to do." : "");
  $("copy-status").textContent = "";
}
form.addEventListener("input", render);
form.addEventListener("submit", (e) => e.preventDefault());

function setFields(f) {
  for (const s of STEPS) inputs[s.key].value = f[s.key] || "";
  render();
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const fb = $("copy-fallback");
    fb.value = text;
    fb.removeAttribute("aria-hidden");
    fb.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    fb.setAttribute("aria-hidden", "true");
    fb.blur();
    return ok;
  }
}

$("copy-btn").addEventListener("click", async () => {
  const text = out.classList.contains("is-empty") ? "" : out.textContent;
  if (!text) return;
  const ok = await copyText(text);
  $("copy-status").textContent = ok ? "Copied. Paste it into your AI tool." : "Could not copy automatically. Select the prompt above and copy it by hand.";
});
$("clear-btn").addEventListener("click", () => { setFields({}); inputs.role.focus(); $("copy-status").textContent = "Cleared."; });

// Examples
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
EXAMPLES.forEach((ex, i) => {
  const btn = mk("button", { type: "button", class: "btn btn--ghost", "aria-label": `Try the example: ${ex.title}`, text: "Try this example" });
  btn.addEventListener("click", () => {
    setFields(ex.fields);
    $("copy-status").textContent = `Loaded "${ex.title}". Change any step to make it yours.`;
    form.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    inputs.task.focus({ preventScroll: true });
  });
  $("examples").append(mk("article", { class: "card example", "aria-labelledby": `ex-${i}` },
    mk("h3", { id: `ex-${i}`, text: ex.title }),
    mk("p", { class: "tag-label", text: "Before" }),
    mk("p", { class: "before", text: ex.before }),
    mk("p", { class: "tag-label", text: "After" }),
    mk("pre", { class: "prompt-out after", text: buildPrompt(ex.fields) }),
    btn));
});
$("results-vary").textContent = RESULTS_VARY;
$("results-vary-2").textContent = RESULTS_VARY;
render();
