# Memory palace

Walk a corridor of ten places once, then walk it again and pick what stood at each one.

**Live:** https://joezgao.github.io/memory-palace/

The ten words flash by first, too fast to learn. Then each place lights up as you approach, and each holds its own moving form, drawn from beads under a spotlight. Every form comes from one family of words, so the image is the thing you remember: the knot is a rope, a scarf or a ribbon; the pendulum is a clock or a bell. At the end, the forms you remembered light up again in a frieze.

Open `index.html` in a browser. Hold the mouse, space or ↑ to walk (touch: hold anywhere). One file, no build step.

Test: `node tests/e2e.mjs` runs the full flow in Chrome at 1440 px and at 390 px with touch. It checks that every form is on screen when it is asked about, and saves screenshots to `.tmp/`. It needs `puppeteer-core`; point `PUPPETEER_CORE` at your copy.

MIT licensed.
