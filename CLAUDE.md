# Weight Tracker: project notes

Windows desktop app (Electron) for tracking weight loss, activity and vegetarian food. Public repo, installed copies update themselves from GitHub Releases.

**Current version: 1.11.0** (2026-12-11)

## Rules

- **No personal data in the repo** (it's public): weights, photos, PDFs and the user's name stay in `%APPDATA%\Weight Tracker`. `.gitignore` covers `data/`, `photos/`, images and PDFs.
- The app is **English only**, including the coach's answers and voice (a "(Reply in English.)" reminder is added to the last chat message). The user writes to Claude in Spanish; that's only for our conversations.
- Commits use the repo's GitHub noreply identity, never a personal email.
- Don't spend the user's money on Claude API calls when testing: use a local fake server (`ANTHROPIC_BASE_URL`) or the local AI.

## Tabs and files

| Tab / part | Files |
|---|---|
| Top bar: update button, 📄 Coach report (PDF, with the food chart and nutrients to work on) | `index.html`, `main.js`, `report.html`, `report.js` |
| Weight: chart with zoom, 7-day average (orange), goal forecast, BMI, waist, measurements, scale photos, body progress photos (compare two dates) | `index.html` |
| Coach: animated face, free "Today" tips, weekly summary (Mon–Sun), chat (local AI by default, or Claude) | `coach-ui.js`, `coach.js` |
| Coach voice: Kokoro (kokoro-js, fp16, in a utility process; model downloads once to `voice-model/`) or the Windows voice; speaks sentence by sentence while the answer streams | `voice-worker.js`, `main.js`, `index.html` (`VOICE`) |
| Activity: steps, walking, water; import steps from a Samsung Health export folder (`pedometer_day_summary` CSV, highest count per day, also height) | `activity.js`, `main.js` (`/api/activity/import`) |
| Activity → Treadmill: sessions (`treadmill` list), log by hand or from a display photo (`readTreadmill`, Claude), live mode with an animated walker, timer and goal ring, virtual routes (`ROUTES`: near Lanjarón, where the user lives, and the Caminos de Santiago); each session stores its `route`, so every route keeps its own progress; the route chosen now is `settings.tmRoute`, picked by clicking the route name; streak, weekly km; treadmill steps are not added to daily steps (the phone may count them). Goals `treadmillGoalMin`, `treadmillWeekKm` | `treadmill.js`, `main.js` (`/api/treadmill`), `scale-reader.js` |
| Activity → 🗺️ Your route (own card): moves with treadmill km or with all daily steps (`settings.routeSource`; steps × stride from height, `walk.js`); with steps, each day counts on the route chosen then (`routeLog`, `POST /api/route`). Settings → Walking: `treadmillOn` (hide the Treadmill card) and `treadmillSteps` (add treadmill steps to daily steps, for someone with no phone step counter; `WALK.activity(D)` merges them everywhere steps are shown: Activity, coach, report, achievements; stored activity is untouched) | `treadmill.js`, `walk.js`, `activity.js` |
| 🏆 Achievements tab: badges (weight, body, activity, treadmill, food, habits, one per route) plus secret ones (`cat: "Secret"`, shown as 🔒 ??? until earned: two treadmill walks in a day, after midnight, before 7, exactly 7,777 steps, palindrome steps, whole-kilo weigh-in, Christmas walk, 1 January weigh-in, comeback after 2+ weeks) and milestone ladders (`LADDERS`: total steps 10K→5M, km walked, treadmill km and sessions, weigh-ins, food days) with tiers and points/levels; the page works out what's earned (`DEFS` in `achievements.js`, checked after every `refresh`), the server stores `achievements: [{ id, date }]`; a game-style pop-up with a chime (`achievementSound`). On the first check with existing data it shows one summary pop-up instead of dozens | `achievements.js`, `main.js` (`/api/achievements`) |
| Food diary: meals, goals, weekly vegetarian check, recipes, import meals from a Foodvisor CSV (`kind: "meal"` entries carry their own `nutr` totals and an `importKey` so re-imports skip them); "How you've eaten" chart; match imported foods to USDA foods (`foodMatches`) to estimate missing nutrients (≈); "?" next to low nutrients lists foods rich in them | `diary.js`, `nutrition.js` (`suggest`, `estimate`, `richIn`, `fullDays`) |
| Foods: 4,125 USDA foods, 36 nutrients, own foods, Open Food Facts search | `foods.js`, `foods.json`, `nutrition.js`, `off.js` |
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

## Next: agreed with the user on 2026-12-11, to do in this order

1. ~~**Automatic backup** once a week, with no clicks, to a folder the user picks (another drive or a cloud-synced folder). Keep the last few copies. Today all data is on one PC only.~~ Done in v1.7.0.
2. ~~**Import steps from Samsung Health** (its CSV export), like the Foodvisor meals import: steps per day into Activity, skip days already there.~~ Done in v1.7.0.
3. ~~**Warn on near-duplicate weigh-ins** when importing scale photos: a reading within a few minutes of another one (it happened on 2026-12-10, two photos 7 s apart).~~ Done (`markDuplicates`, `okToAdd` in `index.html`, 10 min window).
4. ~~**Half-logged days**: an evening reminder when a day has only one meal logged, so the nutrient averages are real.~~ Done (`checkMealReminder` in `main.js`, settings `mealReminder`/`mealReminderTime`, 20:00; days with nothing logged are left alone because meals may be imported later).
5. ~~**"Close the day" for protein**: in the afternoon or evening, say how many grams are missing and suggest 1–2 foods (favourites first) that close the gap.~~ Done (`proteinPicks`, `renderClose` in `diary.js`, from 15:00, today only).
6. ~~**Food in the coach PDF report**: the "How you've eaten" chart and the nutrients to work on.~~ Done (`report.js`: chart of the last 31 days, averages only over fully logged days, "Nutrients to work on" under 70% with `TIPS` and `richIn`).
7. ~~**Voice starts while the answer is still streaming** (now it waits for the full answer, then about 3–5 s).~~ Done: `speaker()` in `coach-ui.js` sends each finished sentence to `VOICE.stream()` (`add`/`end`); Kokoro gets `say` with `more: true`, then `voice-add`/`voice-end`, and the worker speaks the queue in order. First audio about 1.5 s after asking (fake server, 120 ms per word).

Plan (estimated 2026-12-11, about 4–5 h in total): session 1 does items 3–5 (~30 min, ~45 min, ~1 h) and publishes a release; session 2 does items 6 (~1 h) and 7 (1–2 h, the trickiest: split sentences while streaming, keep order, make Stop work, for both the local AI and Claude).

## Other ideas

- The user is buying a **MERACH T12** walking treadmill (Bluetooth, MERACH app). If it speaks FTMS (Bluetooth Fitness Machine Service, Treadmill Data 0x2ACD), live mode could read speed and distance from it with Web Bluetooth; not confirmed yet, test when the user has it.
- The user's Windows has animation effects off (prefers-reduced-motion). Animations follow it unless Settings → Animations (`animationsOn`) is ticked.

- Read scale photos with a local vision model (free), as an option next to Claude.
- The coach chat has only been tested with a fake Claude server and with Ollama (`qwen3.5:4b`), not with the real Claude API.
- Open Food Facts results from the new search service often lack vitamins; the classic product endpoint has them when it's up.
- Possible later features: meal plans built from favourites and recipes, sync to a phone.
