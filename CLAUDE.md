# FCQ website

FCQ (Finance Conquered) is a Korean financial-literacy site for middle- and high-school students, served by GitHub Pages from the root of `main` at https://jakeleee0321.github.io/FCQ/. A push to `main` goes live a few minutes later. There is no build step: the files in this repository are the site.

## How a page works

- Each page (`index.html`, `today.html`, `learn.html`, `company.html`, `glossary.html`, `about.html`) holds its markup in `<template id="fcq-tpl">` and its behaviour in the inline `class Component extends FcqPage` script at the bottom.
- Template syntax: `{{ path }}` holes, `<sc-if value="{{ x }}">`, `<sc-for list="{{ xs }}" as="x">`, React-style events such as `onClick="{{ fn }}"`. `assets/fcq-runtime.js` renders it with Preact (`assets/vendor/preact.min.js`).
- `pageVals()` returns the values the template reads. Lifecycle hooks are `pageDidMount`, `pageDidUpdate`, `pageWillUnmount` (never the `component*` names; `FcqPage` uses those).
- Shared behaviour is in `assets/fcq-page.js` (menu, theme, number roll, reveal, page curtain) and `assets/fcq-liquid.js` (home intro, about picture). Shared styles are in `assets/fcq.css`; each page adds its own `<style>`.
- After editing anything in `assets/`, run `python3 tools/stamp_assets.py` so browsers load the new file.

## Daily data

- The numbers, stories, quiz, headlines and archive on the home and today pages come from `data/today.json`.
- `python3 tools/update_data.py` checks it and writes `data/today.js`. Never edit `data/today.js` by hand.
- The morning update follows `docs/daily-update.md`.

## Checks

- `python3 tools/update_data.py --check`
- `node tools/smoke_test.js` opens every page in headless Chromium (exit 0 good, 1 broken, 2 no browser here).

## Rules for content

- Korean 해요체, plain words for teenagers, sentence case labels.
- Never give advice to buy, sell or hold, never predict prices, never pick stocks. Keep the "AI 작성" label and a source link on every story.
- Keep touch targets at least 44px and keep the light and dark themes working.
- The Company page (`company.html`) is a labeled fictional example on purpose.
