# Weight Tracker

A Windows desktop app for tracking weight loss, with scale photos, a progress chart and a goal. It updates itself when a new version is released.

**📖 Step-by-step guide: [English](docs/GUIDE.md) · [Español](docs/GUIA.md)**. The same guide is in the app: **❓ Help** at the top.

## Install

Download `Weight-Tracker-Setup-x.y.z.exe` from the [Releases page](../../releases/latest) and run it.

The app isn't code-signed, so Windows may show a "Windows protected your PC" warning. Click **More info**, then **Run anyway**.

## Using it

The buttons at the top are always in view: **❓ Help** opens a step-by-step guide (in English or Spanish), **📄 Coach report** makes a PDF progress report (weight, steps, a chart of how you ate and the nutrients to work on), and the update button shows whether you're up to date, follows a download, and turns green with **Restart to update** when a new version is ready.

The app has seven tabs: Weight, Body, Activity, Food, Coach, Achievements and Settings. **＋ Add** at the top opens one menu for anything you can log (a weigh-in, food, steps, a treadmill session, a measurement or a progress photo) and takes you straight to it.

- **Weight:** weigh-ins with scale photos, a zoomable chart (drag to zoom, then drag to move along it) with a 7-day average line and a forecast of when you'll reach your goal, and BMI. **💡 What your weight is telling you** explains a jump (water, not fat), a plateau (with your steps then and before) and whether your pace is good or too fast. The full history list is folded away; click **History** to open it.
- **Body:** body measurements (waist, hips, chest) with a how-to-measure guide, and progress photos (front, side, back) to compare two dates side by side with the weight and waist of each. The Waist tile on the Weight tab takes you here.
- **Coach:** an animated coach with a free "Today" card (trend, forecast, plateaus, streaks, new lows, milestones, steps, water, the nutrients you're short on, and a tip of the day), a weekly summary every Monday (weight trend, weigh-ins, steps, food, waist, what went well and what to focus on), and a chat where you can ask anything about your progress, food or training. The chat uses a free local AI (Ollama, llama-swap, llama.cpp or LM Studio) or, if you choose, Claude. It knows your weigh-ins, steps, food diary and measurements. Answers can be read aloud, starting with the first sentence while the rest is still being written, with a natural voice in English or Spanish ([Paradee](https://github.com/sahilmahendrakar/paradee), Apache-2.0, distilled from Kokoro-82M; runs on your PC, downloads once, 8.5 MB).
- **Activity:** steps, walking minutes and glasses of water for each day, with a steps chart against your daily goal and a week-by-week summary. **Treadmill:** press **▶ Start walking** for a live session (an animated walker, timer, distance and a ring to your session goal), or log a session afterwards by typing the numbers or from a photo of the display (✨ read by Claude). Every km moves you along a route, stage by stage: routes around Lanjarón and the Alpujarra (to Trevélez, Granada, the sea, up the Mulhacén) or the Caminos de Santiago. Click the route's name to switch; each route keeps its own progress. The route can move with your treadmill km or with all your daily steps (from Samsung Health or typed in), so it works without a treadmill too. If no phone app counts your steps, **Add treadmill steps to my daily steps** shows your treadmill walks in the steps chart. No treadmill? Hide its card in Settings → Walking. With a streak, weekly km and a chart of minutes and speed.
- **Your route:** after you log steps, the walker walks slowly to where you are and talks in a speech bubble (how far to the next stop, steps left today, your next badge, a few words of encouragement). **🔁 Watch again** replays the walk; **↺** starts a route again from 0 (badges you earned stay).
- **👫 Walk together:** share your walking with family or friends (Settings → Walk together): online with a family code, through a shared Google Drive or OneDrive folder, or by sending a small file on WhatsApp. You see each other's walkers on the same route, where each person is and their steps today, and can **👏 Cheer** each other. **🥊 This week's duel** shows who walks the most steps from Monday to Sunday (last week's winner gets the 🏆), and on the **🏡 Family road** everyone's km move one walker from London to Lanjarón. Only first name, route, km, steps and badges are shared, never weight, photos or measurements. The online part is a tiny Cloudflare Worker in [server/](server/).
- **🎯 Weekly challenges:** three new ones every Monday, picked from what you did the weeks before (a few more steps than usual, weigh-ins, water, other exercise, the treadmill), on Today and the Achievements tab, with badges for finishing them and for a perfect week.
- **🏆 Achievements:** badges for weigh-ins, kilos lost, steps, treadmill walks, finished routes, food and habits, in bronze, silver, gold and legend, with points and levels, and milestone medals in a row (total steps 10K, 50K, 100K… 5M; km walked; weigh-ins; days of food logged). A new one pops up like in a game, and the ones still to earn have a **Go there →** link.
- **Food → Diary:** log what you eat per meal and see calories, protein and fiber against your daily goals, plus a weekly check of nutrients vegetarians often miss (protein, B12, iron, zinc, calcium, vitamin D, omega-3). Save your own recipes and log them by the serving. From 3 pm, if today's protein is short, **Close the day** says how many grams are missing and suggests one or two foods (favourites first) that make it up.
- **Food → Browse foods:** 4,125 vegetarian foods from [USDA FoodData Central](https://fdc.nal.usda.gov/) (SR Legacy, public domain): vegetables, fruit, pulses, grains, dairy, bread and bakery, drinks, soups and sauces, snacks, sweets and simple meals. Rank them by any of 36 nutrients (including lysine and leucine for protein quality), star favourites, and add them to your diary. **+ Add my own food** saves a food from its nutrition label; **🔎 Packaged foods (online)** searches [Open Food Facts](https://world.openfoodfacts.org) by name or barcode (free, ODbL; only your search words are sent).
- **Settings:** your name and height, goals, scale-photo folder, daily reminder, an evening reminder when only one meal is logged, photo reading, backup and restore, Excel export.

The first time you open the app, a one-minute setup asks your height, today's weight, your goal, whether you use a treadmill or a phone step counter, and your daily goals (or restores a backup from another computer). It never shows again, and people updating from an earlier version don't see it.

On the Weight tab:

- **Add a weigh-in:** type the date and weight. To attach a scale photo, click the photo box, drag a photo onto it, or paste one with Ctrl+V.
- **Import from folder:** click **Check folder for new photos**, type the weight on each photo (or click ✨ Read) and click Add, or Skip photos that aren't weigh-ins. A photo taken within 10 minutes of another one, or of a weigh-in already saved, is marked as a probable duplicate, and Add asks before saving it.
- **Chart:** hover a point to see the reading and its photo; click to open the photo. Drag across the chart or scroll to zoom in; double-click to zoom out. **One dot per day** shows only each morning's reading.

### The coach chat and reading weights from photos

With the free local AI (the default), the coach chat stays on your computer or network: pick the server and model in **Settings → Coach AI**. If you pick Claude instead, each question sends a short summary of your data to Anthropic and costs about 2–4 US cents. **✨ Read weight** sends the photo to Claude (Anthropic's AI), which reads the display and fills in the weight for you to check. It costs about 1–2 US cents per photo on your own Anthropic account. To set it up, either sign in once with the Anthropic command-line tool (`ant auth login`), or paste an API key from [console.anthropic.com](https://console.anthropic.com/settings/keys) in Settings. The key is stored encrypted on your PC.

### Your data

Everything is saved in `%APPDATA%\Weight Tracker`, not in the app's install folder, so it stays when you update or uninstall. **Settings → Back up everything** saves one `.wtbackup` file with all your data and photos; **Restore a backup** brings it back (it keeps a safety copy of what it replaces). **Export to Excel** saves your weigh-ins, activity, measurements, food diary and recipes as a spreadsheet.

## Updates

The app checks GitHub for a new version when it starts and every 4 hours, and downloads it in the background. Click the update button at the top to check now, and again to restart into the new version.

## Development (VS Code)

You need [Node.js](https://nodejs.org) installed. Then run:

```
npm install
npm start          # run the app from the source code
npm run dist       # build the installer into dist/ (doesn't publish anything)
```

Only one copy of the app can run at a time. To test while the installed app is open, give the test copy its own data folder. In Git Bash:

```
WT_USER_DATA="C:/temp/wt-test" npm start
```

| File | What it does |
|---|---|
| `main.js` | Desktop side: the window, saving data and photos, updates, tray and reminders, backups, PDF reports |
| `index.html` | The interface, the Weight and Settings tabs, Excel export |
| `activity.js` | The Activity tab |
| `diary.js` | Food → Diary, and recipes |
| `foods.js`, `foods.json` | Food → Browse foods, and its nutrient data (from USDA) |
| `off.js` | Searches Open Food Facts for packaged foods |
| `nutrition.js` | Nutrient maths shared by the diary, foods and report |
| `report.html`, `report.js` | The coach report page that is printed to PDF |
| `scale-reader.js` | Reads the weight from a scale photo with Claude |
| `coach.js`, `coach-ui.js` | The coach chat (desktop side and the Coach tab) |
| `xlsx.js` | Writes the Excel file |
| `preload.js` | The bridge between the two |
| `.github/workflows/release.yml` | Builds the installer and publishes it when a version tag is pushed |

## Releasing a new version

1. Make your changes and test them with `npm start`.
2. Run:
   ```
   npm version patch        # 1.0.0 -> 1.0.1 (use minor for bigger changes)
   git push --follow-tags
   ```
3. GitHub Actions builds the installer and publishes it as a GitHub Release, which takes about 5 minutes. You can follow it on the repo's **Actions** tab.
4. Installed copies of the app find the update the next time they check.

The repository must be **public** for auto-update to work without a token. Only code is stored in it: `.gitignore` keeps out personal data, photos and PDFs.

## Licence

The code is under the [MIT licence](LICENSE): you may use it, routes included, in your own projects.
The Caminos de Santiago tracks in `routes-geo.json` are the official ones: Instituto Geográfico Nacional and Federación Española de Asociaciones de Amigos del Camino de Santiago, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([ign.es](https://www.ign.es)). The other route shapes come from [OpenStreetMap](https://www.openstreetmap.org/copyright) (through Nominatim, Overpass and OSRM): © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/). Heights in `relieve.json`: IGN, CC BY 4.0 ([scne.es](https://www.scne.es)); villages: [GeoNames](https://www.geonames.org), CC BY 4.0. `routes-geo.json` and `relieve.json` are shared with K-Fitness, which put them together. Outside Spain the app can show OpenFreeMap (OpenStreetMap data, © OpenMapTiles), drawn with [MapLibre GL](https://maplibre.org) (BSD-3-Clause), and Sentinel-2 cloudless 2025 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025, CC BY-NC-SA 4.0, personal use). The stops and distances of the Caminos are their official ones. The map tiles in the app are © OpenStreetMap contributors and OpenTopoMap (CC-BY-SA), and the IGN maps (satellite PNOA, MTN map, IGN Base streets) © Instituto Geográfico Nacional / SCNE, CC BY 4.0; the app keeps the IGN tiles it shows, and ⬇️ saves a route's, to see them with no internet.
