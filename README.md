# Prompt Wrapping Station (Gift 6)

![Prompt Wrapping Station preview](og/og.png)

Fill in five short steps (role, context, task, format, constraints) and get a clear, well-structured prompt to copy into any AI tool. Free, MIT licensed, provided as-is.

Part of the Playing Santa: Gifts Unwrapped series. Find every gift at the [Gifting Apps Hub](https://playing-santa-hub.vercel.app/).

Try it: [Prompt Wrapping Station](https://gift-06-prompt-wrapping-station.vercel.app/)

**Nothing you type is saved or sent anywhere.** There are no accounts, ads, tracking or AI calls. The app only arranges your words into a template.

## How to use

1. Start with step 3, **Task**: say the one thing you want done, beginning with a verb.
2. Add **Context** (background the AI cannot guess) and a **Role** (who it should act as). Both are optional.
3. Say what the answer should look like in **Format**, and list rules in **Constraints**, one per line.
4. Watch **Your wrapped prompt** update as you type, then press **Copy prompt** and paste it into your AI tool.
5. Not sure where to start? Open **Before and after** and press **Try this example** to fill the form, then change it to fit you.
6. Results vary: the same prompt can give different answers each time and across tools. Read and check what you get back, and leave out passwords, personal data and anything confidential.

## Stack

Plain HTML, CSS and ES modules. No dependencies, no build step, no backend, no third-party scripts, no API keys, system fonts only. No storage: the form lives in memory only.

## Run it

```
python3 -m http.server 9006   # then open http://localhost:9006 (ES modules need http, not file://)
npm test                      # prompt assembly, limits, examples (node:test, Node 20+)
npm run lint
npm run build                 # repo check: LICENSE, README, disclaimer, no third-party scripts, key scan
node --experimental-websocket scripts/browser-check.mjs [outDir]   # optional: needs Google Chrome
```

## How it works

- `prompt.js` holds the five steps, field limits, text cleanup and `buildPrompt`. Empty steps are left out; the role gets a "You are" lead-in; constraints become a bullet list (max 8). The "After" in each example is computed by `buildPrompt`, so examples cannot drift from the tool.
- `app.js` builds the form with `textContent` only (no `innerHTML`), shows the prompt live and copies it with the Clipboard API, falling back to a hidden textarea and `execCommand`.
- The three examples are generic (email, explaining a topic, planning a dinner): no brands, no personal data.

## Files

`prompt.js` logic (pure, tested); `app.js` UI; `styles.css`; `tests/prompt.test.mjs`; `scripts/browser-check.mjs`.

## Open Graph

`og/og.png` is an original 1200 x 630 image (source `og/og.svg`, rendered with `rsvg-convert`). Its tags point at https://gift-06-prompt-wrapping-station.vercel.app/ ; check the preview on that URL.

## Attributions

All art (hero layers, favicon, OG image) is original and drawn in code. System fonts only. No third-party assets or code.

## Responsive checklist

Built mobile-first on the template base. Checked in headless Chrome at 320, 375, 414, 768 and 1100 px (no horizontal scroll with long text, tap targets at least 44 px, inputs 16 px). Not yet checked on a real phone (needs author test).

## License

MIT, see `LICENSE`. Hosting: Vercel (`*.vercel.app`).
