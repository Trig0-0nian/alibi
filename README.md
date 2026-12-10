# Alibi

**The answer is right. Something in the working isn't.**

Alibi is a casebook of solved problems where every final answer is correct and every method is wrong. Learners find the line that lied, break the method by running it on new inputs until it fails, and explain why it worked the first time. A Live Room lets a teacher push one case to a whole class and watch every counterexample land on a shared board.

Learners can also **forge** their own lucky cases from two formulas and share them as a link.

Built for ConstructEd 2026 (Education, open track).

## Features

- Thirteen cases across fractions, geometry, science, physics, chemistry, statistics, arithmetic, money, probability, electricity, percentages and computing
- Find / Break / Explain flow with spring physics, a throwable probe, synthesized sound and haptics
- Forge: build a case from two formulas (safe parser, no eval), see where they agree, play it, share it by link
- Live Room: host pushes a case, students' counterexamples land on a shared board; spotlight an answer; CSV export; forged cases can be sent too
- Casebook filters by subject and by what is still open
- Read-aloud for every case, a Surprise me button, a progress record by subject, and progress backup to a file
- Lucky map after every case, search, a case of the day, a printable case file, and a reading mode with plain larger type
- Printable worksheets for every case, with a teacher answer key
- Light and dark paper, keyboard shortcuts (press ?), reduced-motion support
- Works offline from the folder; installable as an app when hosted (service worker + manifest)

## Run it

No build step, no install, no server.

- **Offline:** unzip and open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
- **Online:** upload the folder to any static host. GitHub Pages: push the folder to a repo, then Settings > Pages > Deploy from branch. Netlify: drag the folder onto app.netlify.com/drop.

The Live Room (`live.html`) needs an internet connection. To try it on one computer without internet, open `live.html?local` in two tabs (served over http, for example `python3 -m http.server`).

## What's inside

```
index.html        Home, casebook, and the case flow
live.html         Live Room (host + join), needs internet
notes.html        How it works, classroom guide, privacy, credits
css/style.css     All styling
js/core.js        Frame loop, spring physics, falling bodies, synthesized sound, storage
js/cases.js       The thirteen cases: problem, working, true rule, flawed method
js/plot.js        The bench: exploration-revealed plot, drag/throw/snap probe
js/case-view.js   Find, Break, Explain
js/forge.js       Formula parser, forged-case builder, Forge screen, share links
js/app.js         Home page, hero animation, routing
js/extras.js      Filters, worksheets and answer key, keyboard shortcuts
js/live.js        Live Room over ntfy.sh (or ?relay=, or ?local)
js/vendor-qrcode.js  QR generator (MIT, Kazuhiko Arase)
fonts/            Self-hosted fonts (SIL OFL)
sw.js             Offline cache (only active when served over http/https)
manifest.webmanifest, icons/   App install metadata
docs/WRITEUP.md   Devpost write-up
```

## Adding a case

A case is three ingredients in `js/cases.js`:

1. a **true rule** `truth(x)`,
2. a **flawed method** `method(x)` that people really use,
3. a **question** placed at an input where the two agree.

Add the working lines (mark one `lie: true`), three explanations (one `ok: true`), and it appears in the casebook and the Live Room picker. Or skip the code entirely and use Forge inside the app.

## Keyboard

Tab to any line and press Enter to choose it. On the bench, arrow keys move the probe, Shift moves ten steps, Home and End jump to the ends. Escape returns to the casebook.

## Privacy

No accounts, no analytics, no cookies. Progress is kept in the browser's local storage. Live Room messages (first name, counterexample, one-line reason) pass through the public ntfy.sh relay, which deletes them after a few hours.

## License

MIT. See `LICENSE`.
