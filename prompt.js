// Pure logic for the Prompt Wrapping Station: field limits, text cleanup, prompt assembly, examples.
// The live prompt is built here only; the UI just shows the string. Tested in tests/prompt.test.mjs.

export const STEPS = [
  { key: "role", label: "Role", heading: "Role", max: 160, rows: 2, hint: "Who should the AI act as? Example: a patient editor who writes plain English." },
  { key: "context", label: "Context", heading: "Context", max: 700, rows: 4, hint: "The background it cannot guess: who it is for, what you already have, what the situation is." },
  { key: "task", label: "Task", heading: "Task", max: 700, rows: 4, hint: "The one thing you want done, started with a verb. This is the only step you really need." },
  { key: "format", label: "Format", heading: "Output format", max: 300, rows: 2, hint: "What the answer should look like: a short email, a table, three bullets, under 150 words." },
  { key: "constraints", label: "Constraints", heading: "Constraints", max: 600, rows: 4, hint: "Rules to follow, one per line: tone, length, things to avoid, what to do when unsure." },
];
export const MAX_CONSTRAINTS = 8;

// Collapse runs of spaces and tabs, trim lines, drop control characters, keep line breaks.
export function clean(text) {
  return String(text ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function clip(text, max) {
  const t = String(text ?? "");
  return t.length > max ? t.slice(0, max) : t;
}

// "You are a ..." typed by the user is kept; a bare role gets the "You are" lead-in.
export function roleLine(raw) {
  const t = clean(raw).replace(/\n+/g, " ");
  if (!t) return "";
  if (/^you\s+(are|act|will act)\b/i.test(t) || /^act as\b/i.test(t)) return /[.!?]$/.test(t) ? t : t + ".";
  const body = t.replace(/[.!?]+$/, "");
  return `You are ${body}.`;
}

// One rule per line; leading bullets and numbers are removed; capped at MAX_CONSTRAINTS.
export function constraintItems(raw) {
  return clean(raw)
    .split("\n")
    .map((l) => l.replace(/^(?:[-*•]|\d{1,2}[.)])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, MAX_CONSTRAINTS);
}

export function filledCount(fields) {
  return STEPS.filter((s) => clean(fields[s.key])).length;
}

export function buildPrompt(fields) {
  const parts = [];
  for (const s of STEPS) {
    const raw = clip(fields[s.key], s.max);
    let body = "";
    if (s.key === "role") body = roleLine(raw);
    else if (s.key === "constraints") body = constraintItems(raw).map((c) => `- ${c}`).join("\n");
    else body = clean(raw);
    if (body) parts.push(`# ${s.heading}\n${body}`);
  }
  return parts.join("\n\n");
}

// Three generic before/after examples. "after" is computed by buildPrompt so it can never drift from the tool.
export const EXAMPLES = [
  {
    id: "update-email",
    title: "A project update email",
    before: "Write an update email about the project.",
    fields: {
      role: "a clear, friendly project coordinator",
      context: "A small team is building a new website. The design is done and testing starts next week. One task is a few days late because feedback is still coming in.",
      task: "Write an update email to the team that says where the project stands and what happens next.",
      format: "A short email with a subject line and three bullet points. Under 150 words.",
      constraints: "Keep the tone calm and positive\nName the late task without blaming anyone\nEnd with one clear question for the team",
    },
  },
  {
    id: "explain-topic",
    title: "Explain something new",
    before: "Explain how compound interest works.",
    fields: {
      role: "a patient teacher who uses everyday examples",
      context: "The reader is an adult with no finance background who wants to understand savings accounts.",
      task: "Explain how compound interest works and why starting early matters.",
      format: "Four short paragraphs, then a one-line summary.",
      constraints: "Use one simple example with round numbers\nAvoid jargon, or explain it in the same sentence\nSay if anything depends on the country or the account",
    },
  },
  {
    id: "plan-gathering",
    title: "Plan a small gathering",
    before: "Help me plan a dinner for friends.",
    fields: {
      role: "an experienced home cook and event planner",
      context: "A dinner for six adults on Saturday evening. One guest is vegetarian. The kitchen is small and there is one oven.",
      task: "Suggest a menu and a simple schedule for the day.",
      format: "A menu list, then a timeline with times from 2 pm to 7 pm.",
      constraints: "Choose dishes that can be made ahead\nKeep it to one main, two sides and one dessert\nIf something is unclear, ask me before you answer",
    },
  },
];

export const RESULTS_VARY = "Results vary. The same prompt can give different answers each time and across different AI tools, so read, check and adjust what you get back.";
