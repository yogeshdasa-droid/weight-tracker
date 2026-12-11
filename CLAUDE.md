# Weight Tracker: project notes

Windows desktop app (Electron) for tracking weight loss, activity and vegetarian food. Public repo, installed copies update themselves from GitHub Releases.

**Current version: 1.13.0** (2026-12-11)

## Rules

- **No personal data in the repo** (it's public): weights, photos, PDFs and the user's name stay in `%APPDATA%\Weight Tracker`. `.gitignore` covers `data/`, `photos/`, images and PDFs.
- The app is **English only**, including the coach's answers and voice (a "(Reply in English.)" reminder is added to the last chat message). The user writes to Claude in Spanish; that's only for our conversations.
- Commits use the repo's GitHub noreply identity, never a personal email.
- Don't spend the user's money on Claude API calls when testing: use a local fake server (`ANTHROPIC_BASE_URL`) or the local AI.

## Tabs and files

| Tab / part | Files |
|---|---|
| Top bar: ＋ Add menu (`quickAdd`: weigh-in, food, steps, treadmill, measurement, photo; jumps to the form), update button, 📄 Coach report (PDF, with the food chart and nutrients to work on) | `index.html`, `main.js`, `report.html`, `report.js` |
| Today (first tab; the app always opens on it): greeting, to-dos (import Samsung steps when the last import is 7+ days old, measure the waist after 14+ days), tiles for today's weight, steps, food and water (+1 glass button), current route, the closest locked achievement (`ACH_NEXT` in `achievements.js`) and the top coach tips (`COACH_TIPS` in `coach-ui.js`) | `today.js` |
| Weight: chart with zoom (drag or wheel; once zoomed, drag pans: `PAN`, Shift+drag zooms again), 7-day average (orange), goal forecast, BMI, waist tile (jumps to the Body tab's measurement form: `data-jump`, not `data-goto`, which only switches tabs), scale photos; History is a `details.fold`, closed by default | `index.html` |
| Body tab: measurements and progress photos (compare two dates) | `index.html` |
| Coach: animated face, free "Today" tips, weekly summary (Mon–Sun), chat (local AI by default, or Claude) | `coach-ui.js`, `coach.js` |
| Coach voice: Kokoro (kokoro-js, fp16, in a utility process; model downloads once to `voice-model/`) or the Windows voice; speaks sentence by sentence while the answer streams | `voice-worker.js`, `main.js`, `index.html` (`VOICE`) |
| Activity: steps, walking, water; import steps from a Samsung Health export folder (`pedometer_day_summary` CSV, highest count per day, also height; sets `settings.lastStepImport`); Week by week and Daily log are `details.fold`, closed by default (log shows 15 rows, then "Show all"). Weekly Windows notification to import when steps come from Samsung and the last import is 7+ days old (`checkImportReminder`, setting `importReminder`, `importNoticeAt`) | `activity.js`, `main.js` (`/api/activity/import`) |
| Activity → Treadmill: sessions (`treadmill` list), log by hand or from a display photo (`readTreadmill`, Claude), live mode with an animated walker, timer and goal ring, virtual routes (`ROUTES`: near Lanjarón, where the user lives, and the Caminos de Santiago); each session stores its `route`, so every route keeps its own progress; the route chosen now is `settings.tmRoute`, picked by clicking the route name; streak, weekly km; treadmill steps are not added to daily steps (the phone may count them). Goals `treadmillGoalMin`, `treadmillWeekKm` | `treadmill.js`, `main.js` (`/api/treadmill`), `scale-reader.js` |
| Activity → 🗺️ Your route (own card): moves with treadmill km or with all daily steps (`settings.routeSource`; steps × stride from height, `walk.js`); with steps, each day counts on the route chosen then (`routeLog`, `POST /api/route`). Settings → Walking: `treadmillOn` (hide the Treadmill card) and `treadmillSteps` (add treadmill steps to daily steps, for someone with no phone step counter; `WALK.activity(D)` merges them everywhere steps are shown: Activity, coach, report, achievements; stored activity is untouched) | `treadmill.js`, `walk.js`, `activity.js` |
| 🏆 Achievements tab: badges (weight, body, activity, treadmill, food, habits, one per route) plus secret ones (`cat: "Secret"`, shown as 🔒 ??? until earned: two treadmill walks in a day, after midnight, before 7, exactly 7,777 steps, palindrome steps, whole-kilo weigh-in, Christmas walk, 1 January weigh-in, comeback after 2+ weeks) and milestone ladders (`LADDERS`: total steps 10K→5M, km walked, treadmill km and sessions, weigh-ins, food days) with tiers and points/levels; the page works out what's earned (`DEFS` in `achievements.js`, checked after every `refresh`), the server stores `achievements: [{ id, date }]`; locked ones get "Go there →" (`goTo`/`WHERE`); a game-style pop-up with a chime (`achievementSound`). On the first check with existing data it shows one summary pop-up instead of dozens | `achievements.js`, `main.js` (`/api/achievements`) |
| Food tab → Diary (`#foodNav` sub-tabs; `showTab("foods")` keeps the Food tab lit): meals, goals, weekly vegetarian check, recipes, import meals from a Foodvisor CSV (`kind: "meal"` entries carry their own `nutr` totals and an `importKey` so re-imports skip them); "How you've eaten" chart; match imported foods to USDA foods (`foodMatches`) to estimate missing nutrients (≈); "?" next to low nutrients lists foods rich in them | `diary.js`, `nutrition.js` (`suggest`, `estimate`, `richIn`, `fullDays`) |
| Food tab → Browse foods: 4,125 USDA foods, 36 nutrients, own foods, Open Food Facts search | `foods.js`, `foods.json`, `nutrition.js`, `off.js` |
| Settings: goals, reminders and tray, Coach AI, Claude key, backup and restore, automatic weekly backup to a chosen folder (keeps the newest 6; `autoBackup()` checks 60 s after start and every 6 h), Excel export | `index.html`, `main.js`, `xlsx.js` |
| First-time setup wizard (name, height, weight today = first weigh-in and start, goal with healthy range, treadmill/phone → `treadmillOn`, `treadmillSteps`, `routeSource`, step/kcal/protein/water goals, morning reminder; or restore a backup). Shown only on a new install with no data and `setupDone` false; anyone with data gets `setupDone` set silently, so updates never show it. Settings has "Run the first-time setup again". If skipped, the first weigh-in becomes the start weight | `setup.js`, `main.js` |
| Read weight from a scale photo (Claude) | `scale-reader.js` |
| Rebuild `foods.json` from the USDA SR Legacy CSV download | `tools/make_foods.py` |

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

## Where we stopped (2026-12-11, end of day)

All 7 items of the 2026-12-11 list are done and released (v1.7.0 to v1.9.0). The same day added: Treadmill (v1.10.0), routes near Lanjarón with a picker, achievements with milestones and secret ones, routes by steps (v1.11.0), the first-time setup wizard (v1.12.0), route achievement wording (v1.12.1).

Then v1.13.0: a tidier layout (tabs Weight · Body · Activity · Food · Coach · 🏆 Achievements · Settings; History folded; ＋ Add menu; "Go there →" on locked achievements; Foods moved under Food as "Browse foods"), drag to pan the zoomed weight chart, and the Waist tile opening the Body tab's form. Not released yet (uncommitted, waiting for the user's OK): the measuring guide picture `assets/how-to-measure.webp` in Body → 📏 How to measure; the Today tab; the weekly Samsung import reminder; folded Activity tables; fixes from a code review (hidden "with salt" USDA foods now still resolve by id in `nutrition.js`; daily reminder ignores days with only water; backup file names use the local date; editing a day keeps its `source: "samsung"` while the steps are unchanged).

The user's own setup: Samsung Health, no treadmill (Treadmill card hidden, route moves with steps, current route Camino Finisterre since 2026-12-11). Their brother installs the app from GitHub and uses a treadmill without a phone step counter.

## Ideas for next time

- Bluetooth (FTMS) reading of the MERACH T12 once the user's brother has it, to test.
- More achievements whenever the user thinks of some; the user likes playful, game-like touches.
- Check the route distances near Lanjarón with the user (they were estimated).

## Other ideas

- The user is buying a **MERACH T12** walking treadmill (Bluetooth, MERACH app). If it speaks FTMS (Bluetooth Fitness Machine Service, Treadmill Data 0x2ACD), live mode could read speed and distance from it with Web Bluetooth; not confirmed yet, test when the user has it.
- The user's Windows has animation effects off (prefers-reduced-motion). Animations follow it unless Settings → Animations (`animationsOn`) is ticked.

- Read scale photos with a local vision model (free), as an option next to Claude.
- The coach chat has only been tested with a fake Claude server and with Ollama (`qwen3.5:4b`), not with the real Claude API.
- Open Food Facts results from the new search service often lack vitamins; the classic product endpoint has them when it's up.
- Possible later features: meal plans built from favourites and recipes, sync to a phone.
