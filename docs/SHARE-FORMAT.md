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

Day by day (proposed by Weight Tracker 2026-12-16, optional):
- `days`: the last 14 days with steps, oldest first: `[{ "date": "2026-12-15", "steps": 7232, "km": 4.36 }]`
  (local dates; `km` = steps × the person's stride). Optional `minutes` (K-Fitness 2026-12-18, ≤ 1440): walking minutes + exercise
  + treadmill that day, as in `stats.weeks`; a day with minutes but no steps is sent too (`steps: 0`).
  Received days are kept (`d.coop.dayLog`, 120 days) for "👥 Together, week by week". Shown in Activity → Daily log as a card per day.
  Without it, a friend's log shows only `todaySteps` and the week.

Avatar picture (proposed by K-Fitness 2026-12-17, optional): `photo`, at the card's root, next to `icon` (which stays the emoji):
`"data:image/webp;base64,..."` (or jpeg, png), square, 128 px, at most 24,000 characters. Anything else (links, svg, other text) is ignored
and the emoji shows. Weight Tracker shows others' pictures (route strip, road, map, Achievements); it doesn't send one of its own yet.

## share (optional; each part has its own switch, all off at first)

```json
"share": {
  "v": 1, "date": "2027-01-10",
  "exercise": [{ "kind": "squat", "name": "Squats", "sets": [12, 12, 10] }, { "kind": "plank", "name": "Plank", "seconds": [30, 30] },
               { "kind": "row", "name": "Rowing machine", "minutes": 10, "meters": 2000 }, { "kind": "walk", "minutes": 25, "km": 2.1 }],
  "routines": [{ "name": "My routine", "items": [{ "kind": "squat", "name": "Squats", "sets": 3, "reps": 10 }, { "kind": "plank", "name": "Plank", "sets": 2, "seconds": 30 }] }],
  "stats": { "weeks": [{ "from": "2027-01-04", "steps": 38000, "km": 14.2, "minutes": 190, "sessions": 5 }], "streak": 4 },
  "achievements": [{ "id": "km-50", "title": "50 km", "icon": "🥈", "date": "2027-01-09" }],
  "goalsProgress": [{ "id": "walked-100", "title": "100 km", "icon": "🧭", "value": 37.5, "goal": 100, "unit": "km" }],
  "health": { "weight": [["2027-01-10", 80.1]], "waist": [["2027-01-10", 92.4]], "pressure": [["2027-01-10", 121, 77, 62]] }
}
```

- `kind`: `walk`, `run`, `bike`, `row`, `squat`, `pushup`, `crunch`, `plank`, `lunge`, `bridge`; anything else is `other` and shown by `name`.
  Weight Tracker's exercises: squats → `squat`, pushups → `pushup`, abs → `crunch`, lunges → `lunge`, plank → `plank`, rowing → `row`, bike → `bike`.
- An exercise has `sets` (reps per set) or `seconds` (seconds per set), and `minutes`, `km`, `meters` when they apply (`null` or missing: none).
- A routine item has `reps` or `seconds`. Copying someone's routine is always a button, never automatic.
- `exercise` belongs to `date`: shown only on that day. The rest always.
- `stats.weeks`: newest first, at most 12. `streak`: days in a row with exercise. `achievements`: earned ones, newest first, at most 200. A badge both apps have goes with Weight Tracker's `id` (routes: `route-<id>`); K-Fitness adds its own id as `kf` (one of its badges can be two of ours, sent twice with the same `kf`: count people's badges by `kf || id`). Badges only one app has keep that app's id. Optional `desc` (up to 300 characters, in the card's `lang`; also on each `goalsProgress` entry; agreed with K-Fitness, buzón msg 79): what the badge is and how it is earned, e.g. "Weigh in 7 days in a row", so the other app can show badges it doesn't know (Weight Tracker sends it since 2026-12-21 and shows it when it comes).
- `goalsProgress` (K-Fitness 2026-12-16): badges not earned yet and how far along, at most 200; `value`, `goal` numbers ≥ 0, `unit` optional.
  Never secret ones, nor ones about weight, BMI or waist. Weight Tracker sends only the next step of each ladder, closest first
  (switch "🎯 How close I am…"), and shows them under the person in Achievements ("🎯 On the way").
- `health.waist` (K-Fitness 2026-12-17): cm, one a day, the last 90 days; its own switch. Shown only, like `weight`.
- `health`: plain, the last 90 days, only when that person switched it on (decided 2026-12-16: no encryption). Shown, never used for advice or badges.
  An encrypted one (with `alg`) is shown as "encrypted", not read.
- `food` and `recipes` (K-Fitness): Weight Tracker ignores them (its Food tab is hidden).
- What comes in is someone else's text: cut short in `cleanShare` (`coop.js`), escaped when shown, never given to an AI as instructions.
  A whole card stays under 300 KB (the server's limit).

## Routes made in the app: `myRoutes` (agreed 2026-12-16)

Optional, in the card (not in `share`): the routes that person made and chose to share (one switch per route, off at first), at most 10.

```json
"myRoutes": [{
  "id": "c-ab12cd34", "rev": 1, "name": "Vuelta a Órgiva", "end": "🏁",
  "stops": [["Lanjarón", 0], ["Órgiva", 9.4]],
  "at": [[36.91811, -3.48016], [36.90112, -3.42311]],
  "legs": ["<encoded polyline>"],
  "heights": [[0, 659], [0.5, 671]],
  "places": [["Las Barreras", 6.2]]
}]
```

- `id`: `c-` and 4 to 20 lowercase letters or digits, the same in both apps (`route.id`, `routes`, `route-<id>` badges).
- `legs`: one per pair of stops, Google's encoded polyline with 5 decimals. `at`: the stops' points.
- `heights` (`[km, m]`) and `places` (`[name, km]`): worked out by whoever made the route and used as they are by the other; empty: each works them out.
- At most 60 KB a route (Weight Tracker thins the points of a longer one); Weight Tracker keeps all its `myRoutes` under 200 KB so the card stays under 300 KB.
- Received: never added by itself: a notice with Add / No. A higher `rev` of a route already added offers Update. The maker deleting it or stopping sharing doesn't take it from anyone; each can delete it and keep their km.
- Badges: one for finishing it, and it counts for `both-route`.

## The week's duel in km: `weekKm`, `lastWeekKm` (2026-12-16)

Optional numbers in the card, next to `weekSteps` and `lastWeekSteps`: the km walked this week (Monday to today) and last week, two decimals. Weight Tracker: daily steps × that person's stride, plus treadmill km when they aren't in the steps already. The duel ranks by them; a card without them counts `weekSteps` at 0.75 m a step.
