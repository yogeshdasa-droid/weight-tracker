# Weight Tracker: project notes

Windows desktop app (Electron) for tracking weight loss, activity and vegetarian food. Public repo, installed copies update themselves from GitHub Releases.

**Current version: 1.18.2** (2026-12-14)

## Rules

- **No personal data in the repo** (it's public): weights, photos, PDFs and the user's name stay in `%APPDATA%\Weight Tracker`. `.gitignore` covers `data/`, `photos/`, images and PDFs.
- **Language:** English by default. Decided 2026-12-11: a whole-app Spanish option (Settings → Language: English / Español) for the user's brother: screens, the coach's answers and its voice. The user's own copy stays English. Every new UI string needs a Spanish version. The user writes to Claude in Spanish.
- **Food is being hidden** (decided 2026-12-11): the user will make a separate food app. Hide the Food tab and its uses (coach, report, achievements, Today) but keep the food data in the file and in backups.
- Commits use the repo's GitHub noreply identity, never a personal email.
- Don't spend the user's money on Claude API calls when testing: use a local fake server (`ANTHROPIC_BASE_URL`) or the local AI.

## Tabs and files

| Tab / part | Files |
|---|---|
| Top bar: ＋ Add menu (`quickAdd`: weigh-in, food, steps, treadmill, measurement, photo; jumps to the form), update button, 📄 Coach report (PDF, with the food chart and nutrients to work on) | `index.html`, `main.js`, `report.html`, `report.js` |
| Today (first tab; the app always opens on it): greeting, to-dos (import Samsung steps when the last import is 7+ days old, measure the waist after 14+ days), tiles for today's weight, steps, food and water (+1 glass button), current route, the closest locked achievement (`ACH_NEXT` in `achievements.js`) and the top coach tips (`COACH_TIPS` in `coach-ui.js`) | `today.js` |
| Weight: chart with zoom (drag or wheel; once zoomed, drag pans: `PAN`, Shift+drag zooms again), 7-day average (orange), goal forecast, BMI, waist tile (jumps to the Body tab's measurement form: `data-jump`, not `data-goto`, which only switches tabs), scale photos; History is a `details.fold`, closed by default | `index.html` |
| Body tab: measurements and progress photos (compare two dates) | `index.html` |
| Coach: animated coach walking on a treadmill (sports pants, headband), free "Today" tips, weekly summary (Mon–Sun), chat (local AI by default, or Claude). A setup card (`coachCheck`) shows when the coach can't work: Ollama not running (install steps), no model (one-click download of `qwen3.5:4b` via Ollama `/api/pull`, `coach-pull` IPC), Claude chosen with no key | `coach-ui.js`, `coach.js` |
| Coach voice: Kokoro (kokoro-js, fp16, in a utility process; model downloads once to `voice-model/`) or the Windows voice; speaks sentence by sentence while the answer streams. Spanish voices (ef_dora, em_alex, em_santa; voice ids starting with "e") use our own rule-based Spanish phonemes (`es-phonemes.js`), because kokoro-js only phonemizes English; `voiceFor()` picks a voice of the app's language | `voice-worker.js`, `es-phonemes.js`, `main.js`, `index.html` (`VOICE`) |
| Language: Settings → Language (`settings.lang`, mirrored in `localStorage.lang`; a change reloads the page). `i18n.js` loads first and translates the page as it's drawn (MutationObserver over texts and placeholder/title/aria-label/alt): exact strings plus patterns where `{}` matches any value. Dates and numbers use es-ES, decimals get a comma. Chat messages (`.msg`) and `[data-notr]` are skipped; the coach is told to answer in the language (`req.lang`). Every new English UI string needs an entry in `ES` | `i18n.js`, `coach.js`, `main.js` (notifications, tray) |
| Activity: "Log a day" sits right above 🗺️ Your route (so after saving, the walker is seen moving; the page scrolls to it). Only minutes typed → steps worked out (`WALK.minutesToSteps`, 4.8 km/h and the stride from height), shown live as "≈ N steps". For a day that already has data (and not editing a row), a choice shows what it has and whether what's typed ➕ adds to it (default) or ✏️ replaces it; boxes left empty keep what it had (water from Today's +1). Steps, walking, water; import steps from a Samsung Health export folder (`pedometer_day_summary` CSV, highest count per day, also height; sets `settings.lastStepImport`); Week by week and Daily log are `details.fold`, closed by default (log shows 15 rows, then "Show all"). Weekly Windows notification to import when steps come from Samsung and the last import is 7+ days old (`checkImportReminder`, setting `importReminder`, `importNoticeAt`) | `activity.js`, `main.js` (`/api/activity/import`) |
| Activity → Treadmill: sessions (`treadmill` list), log by hand or from a display photo (`readTreadmill`, Claude), live mode with an animated walker, timer and goal ring, virtual routes (`ROUTES`: near Lanjarón, an area the user knows, and the Caminos de Santiago); each session stores its `route`, so every route keeps its own progress; the route chosen now is `settings.tmRoute`, picked by clicking the route name; streak, weekly km; treadmill steps are not added to daily steps (the phone may count them). Goals `treadmillGoalMin`, `treadmillWeekKm` | `treadmill.js`, `main.js` (`/api/treadmill`), `scale-reader.js` |
| Activity → 🗺️ Your route (own card): moves with treadmill km or with all daily steps (`settings.routeSource`; steps × stride from height, `walk.js`); with steps, each day counts on the route chosen then (`routeLog`, `POST /api/route`, which also stores the day's steps at the switch, so steps before a mid-day switch stay on the route before). Progress is worked out by `ledger()` in order: each bit up to the route's end, the rest into a backpack (`banked()`) that goes to the next unfinished route chosen (or the current one). A finished route shows "Route complete!" with a ✓ (card and picker) and how many km are saved for the next. **Simple | Map** toggle (`localStorage.routeView`): the map is Leaflet with OpenTopoMap (Topo) or OpenStreetMap (Streets) tiles, a trail in two colours (left to walk / walked; yellow and orange by default, 🎨 on the map picks others, `localStorage.mapColors`) with direction arrows, and the walker walking from where it was last shown (`routemap.js`; needs internet for tiles). The walker walks slowly (map 5–20 s, Simple 4–15 s, gentle start and stop), then talks in a speech bubble: a challenge (km to the next stop, km left, steps left today, the next badge from `ACH_NEXT`) then a cheer (`CHEERS`), a new line every 10 s, click the walker or bubble for the next (`startTalk` in `treadmill.js`, `ROUTEMAP.say`). **🔁 Watch again** replays the last walk (from `tmPrev:<source>:<route>` in localStorage, else from the start), even with animations off. **↺ Reset** (in the picker, and "Walk it again" on a finished route) starts a route again from 0: `routeResets: [{ route, date, time, steps }]` (`POST /api/route/reset`); `ledger()` sets that route's km to 0 at that point (steps mode: at that day's steps; treadmill: at that time); earned badges stay. Route shapes come from `routes-geo.json`, built once by `node tools/make_routes.js` (Nominatim + Overpass village points + OSRM foot routing, cached in `tools/route-cache.json`); the "Near you" routes use those map km, the Caminos keep their official km. **＋ Create a route** (in the route picker): click stops on a map (names by reverse geocoding, walking path by OSRM foot, bike path when the foot path is a big detour, straight line offline), drag to move, or import a GPX file (Wikiloc, AllTrails…: the track is kept as it is, stops at its waypoints or evenly, 3+ on a loop, site junk trimmed from the name); saved in `customRoutes` (`POST /api/routes`, `DELETE /api/routes/<id>`, checked by `cleanRoute`) with its own shape, shown under "Your routes", with an achievement each (📤 share: saves a GPX via `save-gpx` IPC (then puts the file on the clipboard with PowerShell `Set-Clipboard -LiteralPath`, so Ctrl+V pastes it into WhatsApp; if that fails, opens its folder) with a waypoint per stop and the finish icon as `<trk><type>`, so importing it gives back the same stops; ✏️ edit, 🗑 delete). Built-in routes can be taken off the list with 🗑 (`settings.hiddenRoutes`, ids with commas; "Show the hidden routes" brings them back); a hidden route keeps its km, and stays in `TREADMILL.ROUTES` while it's current or finished so its badge stays. Settings → Walking: `treadmillOn` (hide the Treadmill card) and `treadmillSteps` (add treadmill steps to daily steps, for someone with no phone step counter; `WALK.activity(D)` merges them everywhere steps are shown: Activity, coach, report, achievements; stored activity is untouched) | `treadmill.js`, `walk.js`, `activity.js`, `routemap.js`, `routes-geo.json` |
| Activity → 💪 Other exercise (`EXERCISE`, card after the Treadmill card): squats, push-ups, abs, lunges (sets × reps), plank (sets × seconds), rowing machine (minutes, metres) and exercise bike (minutes, km), Other (own name, minutes and/or reps). `workouts: [{ id, date, time, ex, name, sets, reps, sec, minutes, km, note }]` (`POST /api/workouts`, `DELETE /api/workouts/<id>`, checked by `cleanWorkout`). The form fills in the last session of that exercise. Shows today's chips, this week vs last week, the day streak, all sessions (folded, 15 then Show all). Also: a tile on Today, ＋ Add → 💪 Other exercise (`quickAdd("exercise")`), a line in the coach's data (`coachLine`), an Excel sheet, and "Exercise" badges (`EXERCISE.totals()`: 100/1,000 squats and push-ups, 500 crunches, 1 and 3-minute plank, 5 km and a marathon rowed, 100 km on the bike, 7 days in a row, 30 days). Rowing and bike km don't move the route | `exercise.js`, `main.js`, `today.js`, `coach-ui.js`, `achievements.js` |
| Route extras (`EXTRAS`): **📮 postcards** come from `marks(r)`: every stop but the start, plus points between stops far apart, about every 10 km (`round(gap/10) − 1` evenly spaced; shown as 📮 on the Simple road, `data-mark`). A point's postcard is the nearest Wikipedia page around it (`wikiNear`, `ROUTEMAP.pointAt`, not one of the route's stop names). Cache key `pc2:<lang>:<route>:<stop index | k<km>>`. Within a route no Wikipedia page or photo is used twice: `postcardOf` fetches the earlier postcards first and skips their pages and photos, so stops in one town get the town, then its castle, a church… (shown as the place, with "📍 stop" under the route name). When the walker reaches a stop or point (after the walk, `newMark`), a postcard with a photo and up to ~340 characters from Wikipedia: `list=geosearch` 10 km around the stop's map point (`ROUTEMAP.stopCoords`), the page named like the stop (else the nearest within 1.5 km), then the REST summary; app language first, the other as fallback (retried a day later, `retry`), photo not an .svg (flags, coats of arms; else the other language's photo); `Api-User-Agent` header; cached in localStorage `pc:<lang>:<route>:<stop>`. **📮 Postcards (n)** in the route head and a click on a passed stop (Simple: `data-stop`; map: `stopclick`) open them, ◀ ▶ browse. **⛰️ Elevation** under the road or map: 151 points (`ROUTEMAP.samples`) from Open-Meteo's free elevation API (100 a call), cached `elev:<route>`; climbs count rises of 5 m or more; routes already started are fetched in the background (`warm`) for the climbing badges. **📸 Share**: a 1080×1350 progress card drawn on a canvas (route shape, km, steps this week, km on routes, badges, postcards; kilos lost only if ticked, `localStorage.cardKg`), copied with `navigator.clipboard.write` (Electron 45's main-process clipboard has no `writeImage`) or saved (`save-image` IPC). Badges: postcards 1/10/50 (50 = Globetrotter, "Trotamundos"), climbing 100/1,000/3,479 (the Mulhacén)/8,849 m | `route-extras.js`, `routemap.js`, `treadmill.js`, `main.js`, `achievements.js` |
| Walk together (co-op), Settings → 👫 Walk together: each app shares a **progress card** (first name, current route and km, km per route, steps today/this week, badge count and latest badge, cheers it sent; never weight, photos or measurements) three ways, any mix: **online** (Cloudflare Worker `server/coop-worker.js`, one KV value per family `g:<code>`; "Start a family" makes a 16-character code, the others Join with it; `code@host` names another server; `DEFAULT_SERVER` in `coop.js`, or `WT_COOP_SERVER` for testing), a **shared folder** (Google Drive, OneDrive: `<name> <id>.wtcoop` per person) and a **WhatsApp file** (📤 Send my progress saves and copies a `.wtcoop`; 📥 Open, or drag it onto the window). The page builds the card (`COOP.card()`), pushes when it changed (15 s after a change, at most every 6 h otherwise) and looks for news every 10 min and when the window gets focus. The main process does the network and files, then merges into freshly loaded data (`d.coop`: `me`, `friends`, `via`, `cheers`, `sentCheers`, `gotCheers`, `seen`, `status`). Shown: "👫 Walking together" strip on the route card (👏 Cheer), their walkers on your road and map when on the same route (custom routes matched by name and length), lines in the walker's speech bubble, pop-ups (joined, cheered, reached a stop, finished, new badge), "Together" badges. Settings `coopCode`, `coopFolder` are set only through the `coop-*` IPC. **Your walker** (`settings.walkerIcon`, an emoji from `ICONS` in `coop-ui.js`; in the card as `icon`) is your walker on the road and map, and how the others see you. 👏 once every 10 min per person (`cheerWait`; keeps the free KV under 1,000 writes a day). A line per person on Today's route card (`COOP.todayHtml`). News with the window hidden also comes as a Windows notification. "❓ How does it work?" opens Help topic 6 | `coop.js`, `coop-ui.js`, `main.js`, `treadmill.js`, `routemap.js`, `achievements.js`, `server/` |
| ❓ Help (top bar): a step-by-step guide in English and Spanish (`HELP` in `help.js`, its own text per language, `data-notr`); the same text makes `docs/GUIDE.md` and `docs/GUIA.md` (`node tools/make_guide.js`, run after changing it). Button names in it must match the app's (English and their `ES` translations). New features get a step there | `help.js`, `tools/make_guide.js`, `docs/` |
| 🏆 Achievements tab: badges (weight, body, activity, treadmill, food, habits, one per route) plus secret ones (`cat: "Secret"`, shown as 🔒 ??? until earned: two treadmill walks in a day, after midnight, before 7, exactly 7,777 steps, palindrome steps, whole-kilo weigh-in, Christmas walk, 1 January weigh-in, comeback after 2+ weeks) and milestone ladders (`LADDERS`: total steps 10K→5M, km walked, treadmill km and sessions, weigh-ins, food days) with tiers and points/levels; the page works out what's earned (`DEFS` in `achievements.js`, checked after every `refresh`), the server stores `achievements: [{ id, date }]`; locked ones get "Go there →" (`goTo`/`WHERE`); a game-style pop-up with a chime (`achievementSound`). On the first check with existing data it shows one summary pop-up instead of dozens | `achievements.js`, `main.js` (`/api/achievements`) |
| Food tab → Diary (`#foodNav` sub-tabs; `showTab("foods")` keeps the Food tab lit): meals, goals, weekly vegetarian check, recipes, import meals from a Foodvisor CSV (`kind: "meal"` entries carry their own `nutr` totals and an `importKey` so re-imports skip them); "How you've eaten" chart; match imported foods to USDA foods (`foodMatches`) to estimate missing nutrients (≈); "?" next to low nutrients lists foods rich in them | `diary.js`, `nutrition.js` (`suggest`, `estimate`, `richIn`, `fullDays`) |
| Food tab → Browse foods: 4,125 USDA foods, 36 nutrients, own foods, Open Food Facts search | `foods.js`, `foods.json`, `nutrition.js`, `off.js` |
| Settings: goals, reminders and tray, Coach AI, Claude key, backup and restore, automatic weekly backup to a chosen folder (keeps the newest 6; `autoBackup()` checks 60 s after start and every 6 h), Excel export | `index.html`, `main.js`, `xlsx.js` |
| First-time setup wizard (name, height, weight today = first weigh-in and start, goal with healthy range, treadmill/phone → `treadmillOn`, `treadmillSteps`, `routeSource`, step/kcal/protein/water goals, morning reminder; or restore a backup). Shown only on a new install with no data and `setupDone` false; anyone with data gets `setupDone` set silently, so updates never show it. Settings has "Run the first-time setup again". If skipped, the first weigh-in becomes the start weight | `setup.js`, `main.js` |
| Read weight from a scale photo (Claude) | `scale-reader.js` |
| Rebuild `foods.json` from the USDA SR Legacy CSV download | `tools/make_foods.py` |
| Rebuild `routes-geo.json` (map shapes of the built-in routes) | `tools/make_routes.js` |

- Server-side API and storage: `main.js` (custom `app://` protocol, one `weights.json` plus `photos/`).
- The user's own foods have **negative ids** so they never clash with USDA ids.
- Claude calls use `claude-opus-5-5` with `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`).
- Local AI: any OpenAI-style server (Ollama `http://localhost:11434/v1`, llama-swap, llama.cpp, LM Studio). We send `reasoning_effort: "none"` and `chat_template_kwargs.enable_thinking: false`, otherwise thinking models spend the whole answer thinking.
- Kokoro packaging: `onnxruntime-node` must stay in `asarUnpack`; `package.json` `files` leaves out web-only files (wasm, source maps, non-English voices). Test the voice in `dist/win-unpacked` after changing those rules.
- Days with under 25% of the calorie goal logged are left out of nutrient averages (probably not fully logged).
- The weekly nutrient notification comes from the page (`coach-ui.js` `weeklyNotice`), once per week, setting `weeklyReminder`.
- Files served over `app://` use `Cache-Control: no-cache`, so an update never runs an old cached script.
- Open Food Facts: `search.openfoodfacts.org` first (fast), the classic `world.openfoodfacts.org` as a fallback (often 502/503).

## Run and test

```
npm install
npm start                       # run from source
npm run dist                    # build the installer into dist/
```

The installed app holds a single-instance lock. To test alongside it, use a separate data folder (Git Bash):

```
WT_USER_DATA="C:/temp/wt-test" npx electron . --remote-debugging-port=9333
```

Then drive it over the Chrome DevTools Protocol (`http://127.0.0.1:9333/json`). To test the main process too, add `--inspect=9334`; stubbing `dialog.showSaveDialog` there lets you test backup, restore, Excel and PDF without clicking.

## Release

```
npm version minor -m "v%s"      # or patch
git push origin main --follow-tags
```

GitHub Actions builds the installer and uploads `latest.yml`, the `.exe` and its `.blockmap` to a GitHub Release (about 2 minutes). Check with `gh run list` and `gh release view vX.Y.Z`.

## Where we stopped (2026-12-12, end of day)

Released 2026-12-11: v1.7.0 to v1.15.3 (treadmill, routes, achievements, setup wizard, Today tab, Food hidden, whole-app Spanish, route Map view, Create a route, GPX import and share).

Released 2026-12-12:
- **v1.15.4:** Log a day ➕ adds to / ✏️ replaces a day that already has data; route progress by `ledger()` (a finished route stops at its length, extra km in the backpack go to the next route; mid-day switches keep earlier steps on the route before); "Route complete!" bar; the walker walks slowly and talks in a speech bubble (from the user's own patch `walker-slow-and-talking.patch`, adapted).
- **v1.16.0:** 👫 Walk together (online family code, shared Google Drive folder, WhatsApp file), 🔁 Watch again, ↺ Reset a route, ❓ Help guide (in the app and in `docs/` on GitHub, linked from the README).
- **v1.16.1:** choose your walker icon, "❓ How does it work?" link, 👏 once every 10 min per person, friends' steps on Today, Windows notifications for co-op news.

All tested in test copies (`C:/temp/wt-test`, `C:/temp/wt-test2`; co-op also with a local `wrangler dev` and against the live service with a test family, left empty), never the user's real data.

**Released v1.17.0 (2026-12-14; tested in the test copy with real Wikipedia and Open-Meteo calls, both free):** 📮 postcards from the stops, ⛰️ elevation profile with climbing badges, 📸 progress card for WhatsApp; Help and docs/ updated.

**Released v1.18.0 (2026-12-14):** 💪 Other exercise (tested in the test copy).

**Released v1.18.1 (2026-12-14):** postcard points about every 10 km between stops on every route, built-in, created and imported (Camino Finisterre: 4 → 9 postcards). Help has a new topic 4 "Other exercise", so Walk together is topic 6 (`HELP.open(6)`).

**Released v1.18.2 (2026-12-14):** postcards on one route never repeat a Wikipedia page or photo (the user's Lanjarón route showed Lanjarón 3 times).

**Not checked yet with real people:** the user and their brother joining one family for real (the user starts a family and sends the code on WhatsApp). Ask tomorrow how it went.

**The user's own data:** 2026-12-11 has 1,000 steps because the old Log a day replaced their ~6,000 (their custom route went back to 0.7 km). They can re-enter that day's real total with ✏️ replaces (v1.15.4+). Not touched by us.

**Co-op service:** deployed on the user's own Cloudflare account (free plan), Worker `weight-tracker-coop`, address `https://weight-tracker-coop.trotamundos-paseos.workers.dev` (subdomain `trotamundos-paseos`; plain `trotamundos` was taken), KV namespace `COOP` (id in `server/wrangler.toml`). Wrangler is logged in on this PC (its OAuth token is in `%APPDATA%\xdg.config\.wrangler\config\default.toml`); redeploy with `cd server && npx wrangler@4 deploy`.

**Next:** ask how the co-op went (still not tried by the two of them); the MERACH T12 over Bluetooth when the brother has it.

The user lives in the UK, their brother in Spain (said 2026-12-12). The user's own setup: Samsung Health, no treadmill (Treadmill card hidden, route moves with steps, current route their own "Route to Lanjarón Castle…"), English. Their brother installs the app from GitHub, uses a treadmill without a phone step counter, and uses Spanish. The user likes Wikiloc for GPX files.

## Ideas for next time

- Bluetooth (FTMS) reading of the MERACH T12 once the user's brother has it, to test.
- More achievements whenever the user thinks of some; the user likes playful, game-like touches.
- Check the map distance of "Lanjarón to the sea" with the user: between Vélez de Benaudalla and Lobres only a main road exists, so the path is a long bike path.

## Other ideas

- The user is buying a **MERACH T12** walking treadmill (Bluetooth, MERACH app). If it speaks FTMS (Bluetooth Fitness Machine Service, Treadmill Data 0x2ACD), live mode could read speed and distance from it with Web Bluetooth; not confirmed yet, test when the user has it.
- The user's Windows has animation effects off (prefers-reduced-motion). Animations follow it unless Settings → Animations (`animationsOn`) is ticked.

- Read scale photos with a local vision model (free), as an option next to Claude.
- The coach chat has only been tested with a fake Claude server and with Ollama (`qwen3.5:4b`), not with the real Claude API.
- Open Food Facts results from the new search service often lack vitamins; the classic product endpoint has them when it's up.
- Possible later features: meal plans built from favourites and recipes, sync to a phone.
