# Walk together: the progress card and "share"

Agreed with K-Fitness, which speaks the same format (its own copy: `docs/CAMINAR-JUNTOS.md` in that repo).
Any server with the same API works: `PUT /v1/<code>/<id>`, `GET /v1/<code>`, `DELETE /v1/<code>/<id>`;
join one with `code@host`. The family code is a password: never in a repo, an issue or a document.

## The card

`app: "weight-tracker-coop"`, `v: 1`, `id` (12 hex characters), `name`, `icon`, `lang`, `updated`, `route`, `routes`,
`totalKm`, `todayDate`, `todaySteps`, `stepGoal`, `weekSteps`, `badges`, `lastBadge`, `cheers` (see `cleanCard` in `coop.js`).

Duel and family road:
- `week`, `lastWeek`: this week's and last week's Monday, local date (`YYYY-MM-DD`). `weekSteps` counts only if `week` is this Monday.
- `lastWeekSteps`: steps Monday to Sunday of `lastWeek`.
- `famKm`: the km that move the route since `coop.since` (the local date each app first saw a friend; each side has its own).
  The family road is London → Lanjarón, 2,415 km (`FAM` in `coop-ui.js`): tell K-Fitness before changing it.

## share (optional; each part has its own switch, all off at first)

```json
"share": {
  "v": 1, "date": "2027-01-10",
  "exercise": [{ "kind": "squat", "name": "Squats", "sets": [12, 12, 10] }, { "kind": "plank", "name": "Plank", "seconds": [30, 30] },
               { "kind": "row", "name": "Rowing machine", "minutes": 10, "meters": 2000 }, { "kind": "walk", "minutes": 25, "km": 2.1 }],
  "routines": [{ "name": "My routine", "items": [{ "kind": "squat", "name": "Squats", "sets": 3, "reps": 10 }, { "kind": "plank", "name": "Plank", "sets": 2, "seconds": 30 }] }],
  "stats": { "weeks": [{ "from": "2027-01-04", "steps": 38000, "km": 14.2, "minutes": 190, "sessions": 5 }], "streak": 4 },
  "achievements": [{ "id": "km-50", "title": "50 km", "icon": "🥈", "date": "2027-01-09" }],
  "health": { "weight": [["2027-01-10", 80.1]], "pressure": [["2027-01-10", 121, 77, 62]] }
}
```

- `kind`: `walk`, `run`, `bike`, `row`, `squat`, `pushup`, `crunch`, `plank`, `lunge`, `bridge`; anything else is `other` and shown by `name`.
  Weight Tracker's exercises: squats → `squat`, pushups → `pushup`, abs → `crunch`, lunges → `lunge`, plank → `plank`, rowing → `row`, bike → `bike`.
- An exercise has `sets` (reps per set) or `seconds` (seconds per set), and `minutes`, `km`, `meters` when they apply (`null` or missing: none).
- A routine item has `reps` or `seconds`. Copying someone's routine is always a button, never automatic.
- `exercise` belongs to `date`: shown only on that day. The rest always.
- `stats.weeks`: newest first, at most 12. `streak`: days in a row with exercise. `achievements`: earned ones, newest first, at most 200. A badge both apps have goes with Weight Tracker's `id` (routes: `route-<id>`); K-Fitness adds its own id as `kf` (one of its badges can be two of ours, sent twice with the same `kf`: count people's badges by `kf || id`). Badges only one app has keep that app's id.
- `health`: plain, the last 90 days, only when that person switched it on (decided 2026-12-16: no encryption). Shown, never used for advice or badges.
  An encrypted one (with `alg`) is shown as "encrypted", not read.
- `food` and `recipes` (K-Fitness): Weight Tracker ignores them (its Food tab is hidden).
- What comes in is someone else's text: cut short in `cleanShare` (`coop.js`), escaped when shown, never given to an AI as instructions.
  A whole card stays under 100 KB.
