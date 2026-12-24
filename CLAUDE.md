# Weight Tracker: project notes

Windows desktop app (Electron) for losing weight and then keeping it off, walking a route with the family and logging exercise. Public repo; installed copies update themselves from GitHub Releases. Private notes (people, dates, what was decided and when) are in `CLAUDE.local.md`, which git ignores.

## Rules

- **No personal data in the repo** (it's public), this file and code comments included: no weights, heights, names, nicknames, towns, family details, photos or PDFs. Personal data stays in `%APPDATA%\Weight Tracker`; notes about people go in `CLAUDE.local.md`.
- **English only** (since 2026-12-19). `i18n.js` only keeps the per-person localStorage prefix, `LANG = "en"` and identity `tr`/`t`. New texts need no Spanish.
- **Taken out because the owner asked: don't bring back or suggest unless asked.** Coach, Food, the treadmill, Your day, water, the Body tab, the get-up reminder, ＋ Add and ＋ Add a person, the voice, the guided routine, the family road, the steps ring and weight panel on the map, weekly challenges, the team goal, presents, the Exercise bike and Other tiles and panels that can be dragged. The code is in git history; the data stays in the file and the backups. Their badges show only if already earned (`OLD` in `achievements.js`).
- **One place for each thing:** Today is now, Activity is for logging and the route, everything past is in History. Nothing to scroll on Today (checked down to 1100 × 750).
- Commits use the repo's GitHub noreply identity, never a personal email.
- **No releases unless asked** (no `npm version`, no tags): commits and pushes to main are fine. Local builds are installed by hand.
- Don't spend money on Claude API calls when testing: use a local fake server (`ANTHROPIC_BASE_URL`).
- **Test copies never reach the real family:** always set `WT_USER_DATA` and `WT_COOP_SERVER` (see Run and test).
- Never bulk-download OSM or OpenTopoMap tiles: their rules forbid it (the IGN ones may be saved).
- New features get a step in Help (`help.js`, then `node tools/make_guide.js`); button names there must match the app. Keep the order of the topics: `HELP.open(5)` is Walk together.
- A new page script goes in `index.html`, in `APP_FILES` (`main/api.js`) and in `build.files` (`package.json`); a unit test checks it.

## Desktop side

`main.js` starts the app, the window and the timers. The rest is in `main/`:

| File | What it does |
|---|---|
| `store.js` | One `weights.json` per person: `DEFAULT`, `load`, `save` (temporary file, flush, swap), copies in `copies/` (last + one a day, newest 7), recovery from the newest good copy (`onRecovered`), `DataDamaged`. No Electron, tested on its own |
| `records.js` | Checks everything that's saved (`cleanEntry`, `putActivity`, `cleanWorkout`, `cleanRoute`…) |
| `api.js` | The page's requests (`/api/…`), the files it may load (`APP_FILES`), the content security policy (`policy(html)`: a sha256 for each inline script, so no inline `onclick`) |
| `ipc.js` | `handle()`: only the app's own page may call, always with the person whose page it is (`X-Person`, `?p=<id>`) |
| `people.js` | People on this PC: `profiles.json { current, ids }`, "main" at the root, others in `people/<id>/`; a removed person is moved to `people-removed/`, never deleted |
| `family.js` | Walking together: network and folder, merged into freshly loaded data of the person who started it |
| `phone.js`, `inbox.js` | The phone's inbox: each item is confirmed after it's saved; one that can't be is shown on the phone and the PC |
| `maps.js` | Map tiles `app://…/tiles/<layer>/z/x/y`, kept in `<userData>/maps/`; layer `dem` = heights for the 3D view |
| `steps.js` | Samsung Health CSV from a folder (`stepAutoImport`); a day only goes up |
| `backup.js` | Backup, restore (keeps what it replaces; works with a damaged file too), weekly backup to a folder (newest 6), Excel, PDF report |
| `desktop.js`, `files.js` | Tray, reminders, updates; dialogs, the clipboard |

Web links open in the browser, never in the app's window.

## The page

- `index.html`: the menu (`#tabs`, at the bottom under 820 px), themes (`<html data-theme>`, only CSS variables), Weight, Settings, keyboard shortcuts (1–7, W, S, E; `shownEl`, `topWindow`). Only the tab being looked at is drawn (`TAB`, `DRAW`, `drawTab()`); code that must run on every change of data registers with `onData(fn)`. `DATA` is a `var` so `window.DATA` works.
- `core.js` (page, desktop side and tests): dates (`isoDay`, `plusDays`, `mondayOf`: always local, summer time safe) and weights (`dailyOf`, `trendOf`, `forecastOf`), worked out once per change of data. Don't copy these sums anywhere else.
- `walk.js` (also in Node): stride, km, minutes, pace, `logSteps` (add / replace / already in it: the only place with those rules), `oneWalk`, `fitWalks`.

| Tab / part | Files |
|---|---|
| 🏠 Today: the route map fills the window (`hud.js`: next stop, 3D, Refresh, quick windows on any `[data-quick]` button) and a fixed panel (`today.js`, `#side`): level, people (`data-view` swaps `DATA`), the race, the week, the goal, what the weight says, the next badge, buttons. `fit()` hides `no-badge` → `no-place` → `no-tip` only when there's no room. 👥 Everyone at a glance (`usHtml`), 📅 Last week together (`weekly.js`, Monday to Wednesday) | `today.js`, `hud.js`, `weekly.js` |
| 🥾 Activity: 👟 Steps and route (`showTab("activity:steps")`: Log a day, Your route) and 💪 Exercise (`activity:exercise`). Km come from the steps and the stride: casual `settings.strideCm` or 0.415 × height, 4.8 km/h; brisk × 75.5/68.5, 5.5 km/h (`brisk` = how many of the day's steps). 🚶 One walk: `walks: [{ id, steps, minutes, km, brisk, real }]`; `real` = km and minutes measured, used as they are | `activity.js`, `walk.js`, `exercise.js`, `figures.js` |
| 🗺️ Your route: `ledger()` works out every route's km in order (`routeLog`, `routeResets`, `routeMoves`; km past the end wait in the backpack). Simple road or Leaflet map (`routemap.js`; walkers walk from where they were last shown, `memo`), 🏔 3D (`map3d.js`, MapLibre; `jumpTo` needs `elevation`), postcards from Wikipedia and elevation (`route-extras.js`, never the same page twice on a route). ⋯ on the card: Share, Watch again, Backpack. Custom routes (`customRoutes`, GPX in and out). The file is called `treadmill.js` for history's sake | `treadmill.js`, `routemap.js`, `route-extras.js`, `map3d.js` |
| ⚖️ Weight: chart with zoom (`PAN`), 📏 waist and ❤️ blood pressure (`renderWaistSet`, `HEALTH_UI.trend`; pressure is typed on Today), steps against weight (`health.js`), Weigh in, notes (`weight-insights.js`), 🎯 Keep it (`KEEP`: on when the 7-day average reaches the goal; range = goal ± `settings.keepBand`, never under BMI 18.5; weeks of 7 days from that day), the list of weigh-ins, import from the scale photos folder | `index.html`, `health.js`, `keep.js`, `weight-insights.js` |
| 📊 History: 👥 Everyone (`history.js`, `together.js`) and 📆 Day by day (`days.js`, Go to a date) | `history.js`, `together.js`, `days.js` |
| 🏆 Achievements: `DEFS`, `LADDERS`, `OLD`; opens on Still to do, closest first. Badges count from `settings.achStart` (`resetFacts`). `ACH_EARNED_FOR(d)` works with someone else's data (`DATA` swapped, `window.DATA_OF_OTHER` set: nothing saved or announced then) | `achievements.js` |
| 🛒 Shop: points from badges and every day; `shop: [{ id, date, time, item, cost, eaten }]`; one shelf at a time | `shop.js` |
| ⚙️ Settings: sections on the left (`#setNav`, `showTab("settings:<you, reminders, together, phones, imports, data, about>")`, `localStorage.setPage`); everything is saved on `change`, one after another (`setQueue`), with ✓ Saved or what's wrong next to the box (`setMark`) | `index.html` |
| 👫 Walk together: each app shares a card (format: `docs/SHARE-FORMAT.md`, agreed with K-Fitness, another app that speaks it) online, by a shared folder or a file. `COOP.card()` builds it, `coop.js` checks everything that comes in (`cleanCard`, `cleanShare`…). 🥊 the weekly race in km (`duel.js`), 🏠 the walk between homes (`homes.js`). Never keep running totals of counts that can go down: work them out from the days | `coop.js`, `coop-ui.js`, `homes.js`, `duel.js` |
| 📱 Phones: a page at `<server>/m`, a secret token per person (`settings.phoneToken`). Items wait in the Worker's KV `in:<token>` (the same `id` counts once) until the PC takes them | `phone.js`, `server/` |
| 🔥 Kind streak: one missed day a week is let off, and 🤒 days (2 in any 14) | `streak.js` |
| First-time setup, only on a new install with no data | `setup.js` |

**Data and other files.** `routes-geo.json` and `relieve.json` come from K-Fitness: copy them as they are when it updates them; `node tools/make_routes.js --only=<ids>` merges one route's shape, without `--only` it would overwrite the official tracks. Reading a scale photo is the only Claude call (`scale-reader.js`, `claude-opus-5-5`). Files over `app://` use `Cache-Control: no-cache`.

## Run and test

```
npm install
npm start
npm run check        # lint, types, unit tests, app tests: all must pass before a commit
npm run test:app     # tools/test-app.js: the four parts of tools/smoke-test.js at the same time (about a minute)
npm run dist         # the installer, into dist/
```

`node tools/smoke-test.js --only=en` (forms), `--only=tabs` (every tab, keyboard, security policy), `--only=phone` (the phone page with the Worker in memory, `tools/local-worker.js`), `--only=safe` (damaged files, links, two people) run one part.

The installed app allows only one copy at a time. To test next to it, or with a copy of real data (Git Bash):

```
WT_USER_DATA="C:/temp/wt-test" WT_COOP_SERVER="http://127.0.0.1:1" WT_NO_BROWSER=1 npx electron . --remote-debugging-port=9333
```

`WT_COOP_SERVER` replaces the server of every family code. `WT_NO_BROWSER` writes web links to the console instead of opening them. Drive the page over the Chrome DevTools Protocol; `--inspect=9334` for the desktop side.

## Release (only when asked)

```
npm version minor -m "v%s"      # or patch
git push origin main --follow-tags
```

GitHub Actions runs the checks, builds the installer and uploads `latest.yml`, the `.exe` and its `.blockmap`. Check with `gh run list` and `gh release view vX.Y.Z`. The online service is deployed apart: `cd server && npx wrangler@4 deploy` (go back: `npx wrangler@4 rollback`). To install a local build: app closed, then the installer in `dist/` with `/S`.
