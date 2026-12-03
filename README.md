# Vijith M V — portfolio

A static site: no build step, no server code.

- `index.html` — the full page, opening on a 3D room (Three.js)
- `desktop.html` — the desktop shown on the room's monitor: chat, terminal, migration demo and resume apps
- `graph.html` — the 3D skill graph: jobs, projects and technologies as a network you can rotate, zoom and search
- `js/resume-data.js` — the single source for all resume content; edit this to change what the site says
- `models/` — CC0 3D models (see `models/README.md`)

## Run locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173/.

## Tests

```bash
node --test test/*.test.js
```

## Resume PDF

`Vijith-MV-Resume.pdf` is printed from the recruiter view (`index.html#recruiter`), so it always matches `resume-data.js`.
Regenerate it after changing the data, with the local server running:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf=Vijith-MV-Resume.pdf "http://localhost:4173/index.html#recruiter"
```

## Publishing

GitHub Pages serves the `master` branch of `vijithmv499/vijithmv499.github.io` at https://vijithmv499.github.io/.
Pushing to that branch publishes the site. The site address is written into `index.html` (canonical, Open Graph) and `sitemap.xml`.
