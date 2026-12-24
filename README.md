# Weight Tracker

A Windows desktop app for tracking weight loss, with scale photos, a progress chart and a goal. It updates itself when a new version is released.

**📖 Step-by-step guide: [docs/GUIDE.md](docs/GUIDE.md)**. The same guide is in the app: **⋯ More → ❓ Help**.

## Install

Download `Weight-Tracker-Setup-x.y.z.exe` from the [Releases page](../../releases/latest) and run it.

The app isn't code-signed, so Windows may show a "Windows protected your PC" warning. Click **More info**, then **Run anyway**.

## Using it

**Today** fills the window: your route's map with everyone walking on it, and a panel with your level, this week's race, your week next to the last one, your goal, and the buttons to weigh in, add steps, exercise or blood pressure, for you or anyone on the same PC.

The menu on the left has the rest: Activity, Weight, History, Achievements, Shop and Settings. **⋯ More** has who is using the app, **📄 Report** (a PDF progress report), **❓ Help** (the step-by-step guide) and updates.

- **Weight:** weigh-ins with scale photos, a zoomable chart with a 7-day average line and a forecast of when you'll reach your goal, BMI, waist and blood pressure over time, notes on what your weight is telling you, and a week-by-week chart of your steps against your weight.
- **🎯 Keep it:** when the 7-day average reaches the goal, the app changes from losing to keeping: a range around the goal, a kind note when the average leaves it, and badges for the weeks kept.
- **Activity:** log a day's steps (casual or brisk, or one walk as your watch measured it) and other exercise. Samsung Health import.
- **Your route:** your steps move a walker along a real route (around Lanjarón and the Alpujarra, the Caminos de Santiago, walks around the world, or your own from a GPX file), on a simple road, a map or in 3D, with postcards from the places you pass and an elevation profile.
- **History:** what everyone did each day and week, and all your past days to look at or change.
- **👫 Walk together:** share your walking with family or friends (online with a family code, a shared folder, or a file on WhatsApp): walkers on the same route, a weekly race and a walk between your homes.
- **🏆 Achievements and 🛒 Shop:** badges in bronze, silver, gold and legend, secret ones, points and levels, and healthy treats to spend the points on.
- **📱 Your phone:** a page for your phone's home screen, with weight and steps on one screen; the PC picks them up.
- **Settings:** your name, height and goals, themes, reminders, photo reading, backup and restore, Excel export. Everything is saved as you change it.
- **⌨️ Keyboard:** 1 to 7 open the menu, W, S and E log your weight, steps and an exercise.

The first time you open the app, a one-minute setup asks your height, today's weight, your goal and your step goal (or restores a backup from another computer). It never shows again, and people updating from an earlier version don't see it.

On the Weight tab:

- **Weigh in** (on the right): type the date and weight. To attach a scale photo, click the photo box, drag a photo onto it, or paste one with Ctrl+V.
- **Import from your scale photos folder** (at the bottom, folded): click **Check folder for new photos**, type the weight on each photo (or click ✨ Read) and click Add, or Skip photos that aren't weigh-ins. A photo taken within 10 minutes of another one, or of a weigh-in already saved, is marked as a probable duplicate, and Add asks before saving it.
- **Chart:** hover a point to see the reading and its photo; click to open the photo. Drag across the chart or scroll to zoom in; double-click to zoom out. **One dot per day** shows only each morning's reading.

### Reading weights from photos

**✨ Read weight** sends the photo to Claude (Anthropic's AI), which reads the display and fills in the weight for you to check. It costs about 1–2 US cents per photo on your own Anthropic account. To set it up, either sign in once with the Anthropic command-line tool (`ant auth login`), or paste an API key from [console.anthropic.com](https://console.anthropic.com/settings/keys) in Settings. The key is stored encrypted on your PC.

### Your data

Everything is saved in `%APPDATA%\Weight Tracker`, not in the app's install folder, so it stays when you update or uninstall. The app also keeps a copy of each day's data (the newest 7 days) in the `copies` folder there: if a data file is ever damaged, it opens the newest good copy and tells you. **Settings → Your data → Back up everything** saves one `.wtbackup` file with all your data and photos; **Restore a backup** brings it back (it keeps a safety copy of what it replaces). **Export to Excel** saves your weigh-ins, activity, exercise and measurements as a spreadsheet.

## Updates

The app checks GitHub for a new version when it starts and every 4 hours, and downloads it in the background. **⋯ More** gets a green dot when it's ready: open it and click **⟳ Restart to update**. The same button checks for a new version at any time.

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

Before every change goes in, and before every release:

```
npm run check      # everything below, one after the other
npm run lint       # ESLint
npm run typecheck  # TypeScript, over the JavaScript files
npm run test:unit  # data, copies, days and weights, the phone's inbox
npm run test:app   # opens the app on made-up data and uses it: forms, every tab, the phone page, damaged files
```

| File | What it does |
|---|---|
| `main.js` | Starts the app: the window, the timers |
| `main/` | The desktop side: data and its copies (`store.js`, `records.js`), what the page may ask for (`api.js`, `ipc.js`), people, walking together, phones, maps, backups and reports |
| `preload.js` | The bridge between the desktop side and the page |
| `index.html` | The page: the menu, the Weight and Settings tabs, themes |
| `core.js`, `walk.js` | Days, weights, averages and the forecast; steps, km and pace. Used by the page, the desktop side and the tests |
| `today.js`, `hud.js`, `routemap.js`, `map3d.js` | Today: the panel, the map with its quick windows, the maps |
| `activity.js`, `exercise.js`, `treadmill.js`, `route-extras.js` | Activity: log a day, other exercise, the route (the file kept its old name), postcards and elevation |
| `history.js`, `days.js`, `together.js` | History: everyone's days and weeks, day by day |
| `keep.js`, `weight-insights.js`, `health.js` | After the goal, notes on your weight, steps against weight, waist and blood pressure |
| `achievements.js`, `shop.js`, `streak.js` | Badges and points, the shop, the streak |
| `coop.js`, `coop-ui.js`, `homes.js`, `duel.js`, `weekly.js` | Walking together, the walk between homes, the weekly race |
| `phone.js`, `server/` | The phone page and the small online service (Cloudflare Worker) |
| `report.html`, `report.js` | The report page that is printed to PDF |
| `scale-reader.js` | Reads the weight from a scale photo with Claude |
| `xlsx.js` | Writes the Excel file |
| `test/`, `tools/` | The tests, the guide and the route shapes |
| `.github/workflows/release.yml` | Runs the checks, builds the installer and publishes it when a version tag is pushed |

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
