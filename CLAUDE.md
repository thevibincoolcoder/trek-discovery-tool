# CLAUDE.md

Guidance for AI assistants working in this repository.

## What this is

A single-page React app that recommends Indian treks. The user sets up to ten
preference filters (difficulty, region, duration, season, budget, altitude,
theme, starting city, fitness level, safety) and the app ranks a hardcoded
catalog of 53 treks, showing the top 5 with a plain-language explanation of why
each one matched.

There is no backend, no database, and no external API. The entire dataset lives
in `src/main.jsx`. The deployed site is a static bundle on GitHub Pages.

## Layout

```
index.html                    Vite entry point; mounts #root, loads /src/main.jsx
src/main.jsx                  Everything: trek data, filter config, scoring, the App component
src/styles.css                All styling (plain CSS, no framework, no CSS modules)
public/                       Copied verbatim into dist/ at build time
  googlea0a1e81a332dc515.html Google Search Console verification token — do not rename or delete
.github/workflows/deploy.yml  Build + deploy to GitHub Pages on push to main
package.json                  Scripts and deps; no name/version/private fields
```

There is **no `vite.config.js`**. The project runs entirely on Vite defaults.

## Commands

```bash
npm install        # deps are pinned to "latest" (see Gotchas)
npm run dev        # dev server on 127.0.0.1
npm run build      # vite build --base=./  → dist/
npm run preview    # serve the built dist/ on 127.0.0.1
```

There is no test suite, no linter, and no formatter configured. Verify changes by
running `npm run dev` (or `npm run build && npm run preview`) and looking at the
page. Don't add a test/lint step unless asked — but do confirm `npm run build`
still succeeds before committing anything that touches `src/`.

## Architecture of `src/main.jsx`

The file is one flat module, read top to bottom, in this order:

1. **`treks`** (~line 5-801) — the catalog. 53 objects, one per trek.
2. **`defaultFilters`** — every filter key set to `"Any"`.
3. **`filterConfig`** — array of `{ key, label, options }` driving the dropdown UI.
4. **`weights`** — per-filter point values used by the scorer.
5. **`popularDefaults`** — 5 trek names shown when no filter is active.
6. **`isMatch` / `scoreTrek` / `selectedFilterLabels` / `matchReason`** — pure helpers.
7. **`App`** — the only component. Local `useState` for filters, `useMemo` for results.
8. **`createRoot(...).render(<App />)`** — mount.

There is no router, no context, no state library, and no component splitting. If
a change genuinely warrants extracting a component or a data module, that's fine,
but the current single-file shape is deliberate — don't restructure it
speculatively.

### Trek object shape

Every entry in `treks` must have all of these keys. Missing keys silently break
filtering rather than throwing.

```js
{
  name: "Triund",                    // unique; used as the React key and by popularDefaults
  state: "Himachal Pradesh",         // display only
  region: "Himachal",                // must be a filterConfig `region` option
  difficulty: "Easy",                // Easy | Moderate | Difficult
  duration: "2-3 days",              // 1 day | 2-3 days | 4-6 days | 7+ days
  seasons: ["Summer", "Spring"],     // ARRAY — Summer | Monsoon | Winter | Spring | Autumn
  budget: "Under ₹5k",               // Under ₹5k | ₹5k-₹10k | ₹10k-₹20k | ₹20k+
  altitude: "Medium",                // Low | Medium | High
  themes: ["Weekend", "Views"],      // ARRAY — must be filterConfig `theme` options
  startingCity: "Chandigarh",        // must be a filterConfig `startingCity` option
  fitnessLevel: "Beginner",          // Beginner | Regular | Advanced
  safety: "Solo-friendly",           // Solo-friendly | Guide recommended | Group-only
  description: "..."                 // one sentence, ~90-120 chars (see conventions)
}
```

### Scoring model

`scoreTrek` sums `weights[key]` for each non-`"Any"` filter the trek satisfies.
Non-matching filters contribute zero — nothing is ever excluded, so the app
always returns 5 results even under contradictory filters. Ties break
alphabetically by name.

High-signal filters are weighted 4, the rest 2:

| Weight 4 | Weight 2 |
|---|---|
| `difficulty`, `season`, `fitnessLevel`, `duration` | `region`, `budget`, `altitude`, `theme`, `startingCity`, `safety` |

`isMatch` special-cases the two array fields: `season` checks membership in
`trek.seasons`, `theme` checks membership in `trek.themes`. Everything else is
strict equality on `trek[key]`. **A filter key must equal the trek property name**
— the generic branch does `trek[key] === value`. Adding a filter whose key
doesn't match a trek property means it silently never matches.

With no filters set, scoring is bypassed entirely and `popularDefaults` is looked
up by name.

## Making common changes

**Adding a trek** — append an object to `treks` with every key above. Values must
come from the option lists in `filterConfig`; a typo (`"Difficult "`, `"Uttrakhand"`)
produces a trek that quietly never matches that filter. If you introduce a genuinely
new value (a new region or theme), add it to the corresponding `filterConfig`
`options` array too. Update the trek count in the hero if it drifts — it renders
from `treks.length`, so that part is automatic, but the adjacent "10 filters"
figure in `App` is hardcoded.

**Adding a filter** — this touches four places, in this order:
1. Add the key to `defaultFilters` with value `"Any"`.
2. Add a `{ key, label, options }` entry to `filterConfig` (options must lead with `"Any"`).
3. Add the key to `weights` — a missing weight makes matches score `undefined` and
   poisons the whole sort.
4. Add the corresponding property to **all 53** trek objects.
   Then update the hardcoded filter count in the hero stats.

**Changing ranking** — adjust `weights`, or the `.slice(0, 5)` in the `recommendations`
`useMemo` for a different result count. The CSS grid is `repeat(5, ...)` at desktop
width; changing the count means touching `.cardsGrid` in `styles.css` too.

## Conventions

- **Formatting**: 2-space indent, double-quoted strings, semicolons. Match it.
- **Currency**: budget strings use the literal `₹` character, not `Rs.` or `INR`.
- **Descriptions**: one sentence, no trailing period omission, written as travel
  copy rather than spec text. Keep them roughly the same length — `.description`
  has `min-height: 78px` and cards look ragged when lengths diverge sharply.
- **Styling**: plain CSS in `src/styles.css`, class names in camelCase
  (`.trekCard`, `.filtersPanel`, `.heroStats`). No inline styles, no CSS-in-JS,
  no utility framework. Colors are a fixed warm-green/terracotta palette written
  as literal hex values — there are no CSS custom properties, so a palette change
  means find-and-replace.
- **Responsive breakpoints**: `1120px` (5 columns → 2) and `680px` (2 → 1). Both
  breakpoints govern `.filterGrid` and `.cardsGrid` together.
- **Accessibility**: existing `aria-label` on the two `section`s and `aria-live="polite"`
  on the active-filter pill row. Preserve these; add equivalents for new regions.

## Deployment

`.github/workflows/deploy.yml` fires on every push to `main`: Node 22 →
`npm install` → `npm run build` → upload `dist/` → `actions/deploy-pages@v4`.
There is no CI on pull requests and no check on other branches, so a broken build
is only caught after merge. Run `npm run build` locally before merging.

`--base=./` in the build script makes asset URLs relative, which is what lets the
bundle work from a GitHub Pages project subpath. Don't drop that flag.

## Gotchas

- **Dependencies are all `"latest"`.** `npm install` resolves to whatever is
  current and rewrites `package-lock.json`, so a routine install shows up as an
  unrelated diff. Don't commit that churn alongside a feature change — `git checkout --
  package-lock.json` first. It also means the deployed build is not reproducible;
  a breaking upstream release can turn CI red with no code change.
- **`@vitejs/plugin-react` is installed but not wired up.** With no `vite.config.js`
  there's nothing to register it, so JSX is handled by Vite's built-in esbuild
  transform. It works, but there's no React Fast Refresh in `npm run dev` — edits
  cause a full page reload and filter state resets. Adding a `vite.config.js` with
  the plugin would fix that; it's a deliberate-looking omission, so ask before doing it.
- **`popularDefaults` is matched by exact name.** Renaming a trek that appears in
  that list makes `treks.find(...)` return `undefined` and the no-filter view
  crashes on `trek.name`. Update both together.
- **The lockfile's `name` field is `create-a-single-page-react-trek`**, a leftover
  from scaffolding, and `package.json` has no `name` at all. Harmless, but don't
  be confused by the mismatch.
- **`public/googlea0a1e81a332dc515.html`** is a Search Console ownership token.
  It must reach `dist/` at its exact filename or verification breaks.

## Related repository

The session may also have `thevibincoolcoder/TrialwebsiteforSMEs` attached. As of
this writing it is an empty repository with no commits and no relationship to this
codebase.
