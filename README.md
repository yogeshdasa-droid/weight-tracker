# Weight Tracker

A Windows desktop app for tracking weight loss, with scale photos, a progress chart and a goal. It updates itself when a new version is released.

**📖 Step-by-step guide: [docs/GUIDE.md](docs/GUIDE.md)**. The same guide is in the app: **❓ Help** at the top.

## Install

Download `Weight-Tracker-Setup-x.y.z.exe` from the [Releases page](../../releases/latest) and run it.

The app isn't code-signed, so Windows may show a "Windows protected your PC" warning. Click **More info**, then **Run anyway**.

## Using it

**Today** is a game screen: your route's map with everyone walking on it, your level and points, rings for today's steps and your streak, your weight, the next stop, and big buttons. Click the 👟 shoe or the ⚖️ weight to type today's steps or weight in a small window, for you or anyone on the same PC. Drag the panels anywhere, or make them small with **–**. **Settings → You → 🎨 Theme** changes the colours (Adventure, Clean, Night, Sunset).

The tabs are a dock at the bottom: Today, Activity, Weight, Body, Achievements and Settings. **＋ Add** at the top opens one menu for anything you can log, **📄 Report** makes a PDF progress report, **❓ Help** opens the step-by-step guide, and the update button shows whether you have the latest version.

- **Weight:** weigh-ins with scale photos, a zoomable chart with a 7-day average line and a forecast of when you'll reach your goal, BMI, notes on what your weight is telling you, and a week-by-week chart of your steps against your weight.
- **Body:** body measurements (waist, hips, chest) and progress photos to compare two dates side by side.
- **Activity:** steps, walking minutes and water for each day, Samsung Health import, a daily log, a step goal that fits you, a treadmill with a live mode, and other exercise with a guided routine that talks you through it.
- **Your route:** your steps (or treadmill km) move a walker along a real route (around Lanjarón and the Alpujarra, the Caminos de Santiago, the Vía Verde del Aceite, Los Cahorros de Monachil, or your own from a GPX file), on a simple road or a map, with postcards from the places you pass and an elevation profile.
- **👫 Walk together:** share your walking with family or friends (online with a family code, a shared folder, or a file on WhatsApp): walkers on the same route, a weekly duel, a family road and a walk between your homes.
- **🎯 Weekly challenges** and **🏆 Achievements:** three challenges every Monday, badges in bronze, silver, gold and legend, secret ones, points and levels.
- **Settings:** your name and height, goals, reminders, photo reading, backup and restore, Excel export.

The first time you open the app, a one-minute setup asks your height, today's weight, your goal, whether you use a treadmill or a phone step counter, and your daily goals (or restores a backup from another computer). It never shows again, and people updating from an earlier version don't see it.

On the Weight tab:

- **Add a weigh-in:** type the date and weight. To attach a scale photo, click the photo box, drag a photo onto it, or paste one with Ctrl+V.
- **Import from folder:** click **Check folder for new photos**, type the weight on each photo (or click ✨ Read) and click Add, or Skip photos that aren't weigh-ins. A photo taken within 10 minutes of another one, or of a weigh-in already saved, is marked as a probable duplicate, and Add asks before saving it.
- **Chart:** hover a point to see the reading and its photo; click to open the photo. Drag across the chart or scroll to zoom in; double-click to zoom out. **One dot per day** shows only each morning's reading.

### Reading weights from photos

**✨ Read weight** sends the photo to Claude (Anthropic's AI), which reads the display and fills in the weight for you to check. It costs about 1–2 US cents per photo on your own Anthropic account. To set it up, either sign in once with the Anthropic command-line tool (`ant auth login`), or paste an API key from [console.anthropic.com](https://console.anthropic.com/settings/keys) in Settings. The key is stored encrypted on your PC.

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
