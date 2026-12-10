# Weight Tracker

A Windows desktop app for tracking weight loss, with scale photos, a progress chart and a goal. It updates itself when a new version is released.

## Install

Download `Weight Tracker Setup x.y.z.exe` from the [Releases page](../../releases/latest) and run it.

The app isn't code-signed, so Windows may show a "Windows protected your PC" warning. Click **More info**, then **Run anyway**.

## Using it

The app has three tabs:

- **Weight:** weigh-ins, scale photos, a progress chart and your goal.
- **Activity:** steps, walking minutes and glasses of water for each day, with a steps chart against your daily goal and a week-by-week summary.
- **Foods:** 2,497 vegetarian foods (vegetables, fruit, legumes and soy, nuts and seeds, grains, cereals, dairy and eggs, plant oils, spices). You can rank them by protein, fiber, iron, calcium, magnesium, potassium, zinc, B12, omega-3 or any of 26 nutrients, and show amounts per 100 g, per 100 kcal or per typical portion. Click a food to see all its nutrients, with % Daily Value. The values come from [USDA FoodData Central](https://fdc.nal.usda.gov/) (SR Legacy, public domain).

On the Weight tab:

- **Add a weigh-in:** type the date and weight. To attach a scale photo, click the photo box, drag a photo onto it, or paste one with Ctrl+V.
- **Import from folder:** set your scale-photos folder in Settings, then click **Check folder for new photos**. Type the weight shown on each photo and click Add, or click Skip for photos that aren't weigh-ins.
- **Chart:** hover over a point to see the reading and its photo. Click a point to open the photo full size.
- **Settings:** your starting weight and date, your weight goal, your daily step and water goals, and the photo folder. **Open my data folder** shows where everything is saved.

Your weigh-ins and photos are saved in `%APPDATA%\Weight Tracker`, not in the app's install folder. They stay when you update or uninstall the app. To back them up, copy that folder.

## Updates

The app checks GitHub for a new version when it starts, and every 4 hours while it's open. It downloads the update in the background and shows a **Restart to update** button. **Settings → Check for updates** checks straight away.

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
| `main.js` | Desktop side: the window, saving data and photos, updates |
| `index.html` | The interface and the Weight tab |
| `activity.js` | The Activity tab |
| `foods.js`, `foods.json` | The Foods tab and its nutrient data (from USDA) |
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
