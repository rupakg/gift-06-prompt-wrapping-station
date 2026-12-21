import test from "node:test";
import assert from "node:assert/strict";
import { buildPrompt, clean, clip, roleLine, constraintItems, filledCount, STEPS, EXAMPLES, MAX_CONSTRAINTS, RESULTS_VARY } from "../prompt.js";

test("empty form gives an empty prompt", () => {
  assert.equal(buildPrompt({}), "");
  assert.equal(filledCount({}), 0);
});

test("hand-worked prompt: all five fields", () => {
  const out = buildPrompt({
    role: "a careful editor",
    context: "A blog post for beginners.",
    task: "Tighten the draft.",
    format: "Plain text.",
    constraints: "Keep my voice\n- No new facts",
  });
  const want = [
    "# Role", "You are a careful editor.", "",
    "# Context", "A blog post for beginners.", "",
    "# Task", "Tighten the draft.", "",
    "# Output format", "Plain text.", "",
    "# Constraints", "- Keep my voice", "- No new facts",
  ].join("\n");
  assert.equal(out, want);
});

test("empty sections are left out, order is fixed", () => {
  assert.equal(buildPrompt({ task: "Summarize this.", role: "an analyst" }), "# Role\nYou are an analyst.\n\n# Task\nSummarize this.");
});

test("role lead-in: added, kept, trailing punctuation", () => {
  assert.equal(roleLine("a coach"), "You are a coach.");
  assert.equal(roleLine("a coach..."), "You are a coach.");
  assert.equal(roleLine("You are a coach"), "You are a coach.");
  assert.equal(roleLine("Act as a coach."), "Act as a coach.");
  assert.equal(roleLine("   "), "");
});

test("constraints: markers stripped, blanks dropped, capped", () => {
  assert.deepEqual(constraintItems("- a\n* b\n• c\n1. d\n2) e\n\n  f  "), ["a", "b", "c", "d", "e", "f"]);
  const many = Array.from({ length: 20 }, (_, i) => `rule ${i}`).join("\n");
  assert.equal(constraintItems(many).length, MAX_CONSTRAINTS);
});

test("clean: whitespace, control characters, blank-line runs", () => {
  assert.equal(clean("  a   b \t c \r\n\r\n\r\n\r\n d\u0007 "), "a b c\n\nd");
  assert.equal(clean(null), "");
});

test("fields are clipped to their limits", () => {
  const long = "x".repeat(5000);
  for (const s of STEPS) {
    const out = buildPrompt({ [s.key]: long });
    assert.ok(out.length <= s.max + 60, `${s.key} stays near its max`);
  }
  assert.equal(clip("abcdef", 3), "abc");
});

test("markup typed by the user is passed through as plain text", () => {
  assert.match(buildPrompt({ task: "<img src=x onerror=alert(1)>" }), /<img src=x onerror=alert\(1\)>/);
});

test("filledCount counts non-blank fields", () => {
  assert.equal(filledCount({ role: "a", context: "  ", task: "t" }), 2);
});

test("three generic examples, each filled, shorter before than after", () => {
  assert.equal(EXAMPLES.length, 3);
  for (const e of EXAMPLES) {
    assert.equal(filledCount(e.fields), 5, e.id);
    assert.ok(buildPrompt(e.fields).length > e.before.length * 3, e.id);
    for (const s of STEPS) assert.ok(e.fields[s.key].length <= s.max, `${e.id} ${s.key} within limit`);
    assert.ok(constraintItems(e.fields.constraints).length <= MAX_CONSTRAINTS);
  }
});

test("examples stay generic: no brands, no personal data, no figures presented as facts", () => {
  const text = JSON.stringify(EXAMPLES);
  assert.doesNotMatch(text, /@|https?:|\bGPT|ChatGPT|Claude|Gemini|Copilot|OpenAI|Anthropic|Google|\$\d/i);
});

test("results-vary line exists and says so", () => {
  assert.match(RESULTS_VARY, /^Results vary\./);
});

test("series config carries the disclaimer constant", async () => {
  const { readFileSync } = await import("node:fs");
  const cfg = JSON.parse(readFileSync(new URL("../series-config.json", import.meta.url), "utf8"));
  assert.match(cfg.disclaimer, /^Disclaimer: Provided as-is, with no warranty\./);
  assert.equal(cfg.gifts.find((g) => g.n === 6).slug, "prompt-wrapping-station");
});
