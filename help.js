// Help: a step-by-step guide to the app, opened with ❓ Help at the top.
// The same text makes docs/GUIDE.md and docs/GUIA.md for GitHub (node tools/make_guide.js).
// **bold** marks a button or a place in the app. The guide is skipped by i18n.js (data-notr): each language has its own text.
(() => {
  const HELP = {
    en: {
      title: "How to use Weight Tracker", close: "Close", intro: "Pick a topic. Each one is a few short steps.",
      topics: [
        ["🚀", "Getting started", [
          "**🧸 Simple mode** (Settings → You): only Today, steps and your route, exercise and badges; good for someone who just wants to walk. Each person chooses. The sections of **Settings** open and close with their title.",
          "Download **Weight-Tracker-Setup-x.y.z.exe** from the app's GitHub Releases page and run it. If Windows says \"Windows protected your PC\", click **More info**, then **Run anyway**.",
          "The first time, a one-minute setup asks your name, height, today's weight, your goal, whether a phone counts your steps, your step goal and a morning reminder.",
          "The app always opens on **Today**, a game screen: your route's map with everyone walking on it, your level and points (top left), rings for today's steps and your streak, your weight, the next stop, and big buttons to weigh in, add steps or exercise. **👥 At a glance** and your challenges are below it; click **At a glance** to open it.",
          "On the game screen, click the 👟 shoe or the ⚖️ weight: a small window asks for steps or your weight, for you or anyone on this PC (the buttons at its top). If the day already has steps, **➕ Add to it** adds what you type at its own pace, and **✏️ Replace it** changes the whole day. Drag any panel to move it; **–** makes it small and **+** opens it again; **↺ Reset layout** puts them back. The 🗺️ button on the right of the map changes the map style (satellite, topo, streets…); the route itself is chosen on the Activity tab.",
          "**📱 From your phone** (Settings → 📱 Your phone → Set up my phone): scan the QR code with your phone's camera and add the page to your home screen. There you can add a weigh-in, the day's steps or an exercise from anywhere; they reach the app the next time your PC is on. Each person on this PC has their own link.",
          "With more than one person on this PC, **Today** greets you all: click a name under the greeting to see that person's day (to change it, open their profile). **👥 At a glance** shows everyone side by side: weight, steps today and this week, route, exercise and badges, and the friends you walk with online (only what they share). **Open** switches to that person.",
          "The tabs are the dock at the bottom: **🏠 Today**, **🥾 Activity**, **⚖️ Weight**, **🏆 Achievements** and **⚙️ Settings**. **Settings → You → 🎨 Theme** changes the colours: 🌲 Adventure, ☀️ Clean, 🌌 Night or 🌅 Sunset.",
          "**🔥 Active streak** on **Today** counts the days in a row you exercise or reach half your step goal. It's kind: one missed day a week doesn't break it, and on a day you're unwell, **🤒 I don't feel well** keeps it too (2 days in 14 at most).",
          "Two people on one PC: the button with your name at the top lists both; click a name to switch. Each has their own weight, steps, route and badges. Two or more people walk together by themselves: each other's walker, **🥊 This week's duel** and **🏠 Between our homes** with friends in another town.",
        ]],
        ["⚖️", "Weigh in", [
          "Weigh yourself in the morning, after the bathroom and before breakfast.",
          "On **Today**, click **⚖️** (your weight) or **Weigh in**, choose who, type the weight and **Save**. Or on the **Weight** tab, **Add a weigh-in**, type it and **Save**. You can add a photo of the scale (click the photo box, drag a photo onto it or paste it with Ctrl+V).",
          "The **Weight** tab shows the chart: the orange line is your 7-day average, which matters more than any single day. Drag across the chart to zoom.",
          "Under the numbers, **💡 What your weight is telling you** explains what you see: a jump that is only water, a plateau (and what helps), or whether your pace is good or too fast. The most useful one shows on **Today** too.",
        ]],
        ["👟", "Steps and Log a day", [
          "The **Activity** tab has two tabs of its own: **👟 Steps and route** and **💪 Exercise**.",
          "**Activity → Log a day**: type your steps (or only the km you walked) and choose the **Pace**: 🚶 **Casual** or 🏃 **Brisk**. Brisk steps are longer (75.5 cm where casual is 68.5), so the same steps make more km, and the time is worked out at 4.8 km/h casual or 5.5 km/h brisk. A day can have both: add a casual walk and a brisk one.",
          "Was it a single walk? Tick **🚶 One walk, without stopping** (the minutes are worked out if you leave them empty). It counts for the badges: 30 minutes, an hour, an hour and a half, 3, 5 and 10 km, 5 km/h, two walks in a day. If its steps are already in the day, choose **🚶 is already in it**. Today's 👟 Steps button has the same tick.",
          "If the day already has data, choose whether what you type **➕ adds to it** (for example, a walk on top of what your phone counted) or **✏️ replaces it** (to put the right total).",
          "With Samsung Health: on your phone, **Samsung Health → Settings → Download personal data**, copy the folder to the PC, then **⇪ Import** on the Activity tab. The app reminds you once a week.",
          "**Daily log** (under the chart) shows a coloured card for each day: steps and distance. The buttons at its top show the days of the others on this PC and of the people you walk with.",
          "**🎯 A step goal that fits you**: when your last 2 weeks are far from your step goal, the top of Activity offers one a little above what you really walk. **Use** changes it; **Not now** hides it until Monday.",
          "**👣 Steps and your weight** (Weight tab, under the chart): week by week, your average steps and your average weight, and how your weight changed in your more active weeks compared with the others.",
          "**👥 Together, week by week** (with someone on this PC or walking together): a bar per person for each of the last 8 weeks, in **Kilometres**, **Steps** or **Minutes**. Click a week to see its days side by side.",
        ]],
        ["🗺️", "Your route", [
          "Your steps move a walker along a real route: around Lanjarón and the Alpujarra, the Caminos de Santiago (the Camino del Norte too), the Vía Verde del Aceite or Los Cahorros de Monachil.",
          "Click the route's name to choose another. Each route keeps its own progress, so you can come back to it.",
          "**〰 Simple | 🗺️ Map** switches between the drawn road and a real map. Ctrl + mouse wheel zooms the map (the wheel alone scrolls the page). 🎨 on the map changes the trail colours. The map styles (top right) include three from Spain's IGN: satellite, map and streets. **⬇️** saves the IGN map around your route on this PC, so it shows with no internet (Spain only); the other styles need internet.",
          "After you log steps, the walker walks slowly to where you are now. Click it and it tells you how far to the next stop, steps left today, your next badge, or a few words of encouragement. With others on your route, hover over their walker to see their km, the height there, between which stops they are and how far ahead or behind you. On the map, **👥** (or **👥 Zoom to us**) brings the map close to where you all are; **🗺️** shows the whole route again.",
          "Missed the walk? **🔁 Watch again** plays it once more.",
          "Each stop you reach, and about every 10 km of road (📮 on the route), sends you a **postcard**: a photo and a few lines from Wikipedia about the place, or about something interesting nearby. **📮 Postcards** shows the ones you have; click a stop you've passed to see its own.",
          "Under the route, **⛰️ Elevation** shows the ups and downs, how many metres you've climbed and the highest point. Climbing earns badges too (up to the height of the Mulhacén, and Everest!).",
          "**📸 Share** makes a picture of your progress (your route, steps this week, badges). **📋 Copy for WhatsApp**, then paste it into the chat with Ctrl+V. The kilos you've lost only show if you tick them.",
          "Want to do a route again? In the route list, **↺** starts it again from 0 (on a finished route: **↺ Walk it again**). The badges you earned stay.",
          "**🎒 Backpack** (next to the route's name): take km off one route and put them on another, or keep them in the backpack for later. Type them in km, steps or minutes; **↶ Undo** puts them back. With more people on this PC, **Who** at the top of the backpack opens theirs, without switching profile.",
          "**＋ Create a route** (in the route list): click places on a map, or import a GPX file from Wikiloc or AllTrails. 📤 shares your route as a GPX file, copied so you can paste it into WhatsApp.",
          "**👫** next to one of your routes shares it with the people you walk with (off at first). They get a notice on their route card, **Add** or **No**; if you change the route, they can **Update** it. A route someone shared with you says **from** and their name. Deleting it keeps the km you walked.",
        ]],
        ["💪", "Other exercise", [
          "**Activity → 💪 Exercise**, or **💪 Exercise** on **Today**: squats, push-ups, abs, lunges, plank, or the rowing machine.",
          "To log something by hand, click its card under **Log an exercise** and type what you did: **Sets** and **Reps each** (3 × 12), the seconds of each plank, or the minutes and distance on a machine. It fills in what you did last time, so usually you just press **Save**.",
          "You see what you did today, this week next to last week, your streak of days (it forgives one missed day a week), and all your sessions. The **Today** tab shows it too.",
          "There are badges for it: 100 and 1,000 squats or push-ups, a three-minute plank, rowing a marathon…",
        ]],
        ["👫", "Walk together", [
          "**📊 History** (at the bottom): what everyone did each day, with the week's total, in **Km**, **Steps** or **Time**. 👑 is the one ahead. Point at a day to see everything about it.",
          "**📅 Last week together**: on Monday (until Wednesday) Today shows last week's km for everyone, the km together and the badges each one earned; **📋 Copy as a picture** to paste it into WhatsApp.",
          "**🎁 Drop a present** (on **Today**, or next to a treat in the 🛒 Shop; with more people on this PC): leave a treat you bought, or some points, where your walker is. A 🎁 shows on the map, and the next one on this PC to walk past it finds out what's inside and keeps it. Whoever was already ahead can't get it. **↩ Take it back** works until someone finds it. Online friends don't see presents.",
          "**🎯 Team goal this week** (on the route card): anyone sets km for the whole group; everyone's km this week fill one bar.",
          "**🏠 Between our homes**: write your town in Settings → 👫 Walk together (🔎 Find). With each friend who does too, there's a road between your homes; what you both walk brings you closer, then the way back. Only the town is shared, never your address. **🗺️ Map** shows the road on a topo map from one home to the other, with each one's part in their colour and their picture where they are; it opens by itself once a week, on Monday. **📋 Copy as a picture** puts it in WhatsApp with Ctrl+V.",
          "**🏔 3D** (on **Today**, and on the route map): your route over the real mountains, with everyone's walker. Drag to move, right button + drag to turn and tilt, wheel to zoom. **▶ Fly along my walk** follows what you've walked so far.",
          "**🧭 Who's where** (under the route): a lane per person on your route, how far ahead or behind you they are and their steps today. Your phone page shows it too.",
          "See each other's walkers and progress with family or friends, and cheer each other on. Your first name, route, km, steps and badges are shared, and only what you switch on under **📋 What else you share**. Never your progress photos; weight and waist only if you switch them on.",
          "Put your name first: **Settings → You → Your name (for reports)**. Then pick **Your walker** in **Settings → 👫 Walk together**, so you don't both look the same. Or **📷 Use a photo…**: your walker shows your photo instead of the emoji. For someone else on this PC: the 📷 next to their name in the people menu (top).",
          "With more people on this PC and an online family: **🌐 People on this PC, online too** (Settings → 👫 Walk together) lets the family see one of them too, as one more person. Unticked, they stay only on this PC.",
          "Online (easiest): in **Settings → 👫 Walk together**, one person clicks **Start a family**, **📋 Copy** the code and sends it on WhatsApp. The others paste it and click **Join**. From then on it shares by itself while the app is open.",
          "Or a shared folder: make a folder in Google Drive, share it with the other person, and each of you picks it with **Choose the shared folder…** (Google Drive for desktop puts it on drive G:).",
          "Or by WhatsApp: **📤 Send my progress** saves a small file and copies it: paste it into the chat with Ctrl+V. The other person saves it and opens it with **📥 Open a progress file…**, or drags it onto the app.",
          "On **Activity → Your route** you'll see **👫 Walking together**: where each person is, their steps today, and **👏 Cheer** (once every 10 minutes per person). On the same route, their walker shows on yours. The **Today** tab shows their steps too.",
          "**🥊 This week's duel**: who walks the most km from Monday to Sunday (steps with each one's stride). Last week's winner gets the 🏆 next to their name, and a badge.",
          "**🌙 Evening nudge** (Settings → Reminders, on): between 5 and 9 pm, if someone is 1 km or more ahead of you in the duel, a friendly note says by how much and how many steps that is. Once a day.",
          "**📋 What else you share** (Settings → 👫 Walk together, all off at first): today's exercise, your routine, weekly stats, your badges and your weight (last 90 days). Whoever has your family code can see what you switch on. Under each person on the route card, **📋 What they share** shows theirs, and **Copy to my routine** takes their routine.",
          "It works with **K-Fitness** too: both apps share the same card, so each of you can walk with your own app.",
          "With more people on this PC: **🗺️ Walk the route chosen by** (Settings → 👫 Walk together) makes your route follow theirs: when they finish and pick a new route, you carry on until you finish yours, then you move to theirs (km past the end wait in the backpack). And in **Activity → Log a day**, **Who** lets you log a day for them too.",
        ]],
        ["🏆", "Achievements", [
          "Badges for weigh-ins, kilos lost, steps, finished routes, walking together and habits, in bronze, silver, gold and legend. Some are secret…",
          "A badge you haven't earned yet has **Go there →**, which takes you to the place where you can earn it.",
          "**🎯 This week's challenges** (on **Today** and here): three new ones every Monday, picked from what you did the weeks before: a few more steps than usual, weighing in, other exercise… Finish them for badges; all three is a **Perfect week**.",
          "When you walk with others, the buttons at the top show **Mine**, each person's badges (online friends: the ones they share; people on this PC: only you see theirs) or **All of us**: a table with a column per person, like on Steam.",
        ]],
        ["💾", "Backups and updates", [
          "**Settings → Your data → 💾 Back up everything** saves one file with all your data and photos. **Back up automatically once a week** does it for you into a folder you choose (best: one in Google Drive or OneDrive).",
          "To move to a new PC: install the app and restore the backup (the first-time setup offers it, or **Settings → Restore a backup…**).",
          "Updates download by themselves. When the button at the top turns green, click **⟳ Restart to update**.",
        ]],
      ],
    },
  };
  if (typeof module !== "undefined") { module.exports = HELP; return; }   // tools/make_guide.js

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const H = () => HELP.en;
  const dlg = document.createElement("div");
  dlg.className = "overlay"; dlg.id = "helpDlg"; dlg.setAttribute("data-notr", "");
  document.body.append(dlg);
  function open(topic = 0) {
    const h = H();
    dlg.innerHTML = `<div class="sheet help-box" role="dialog" aria-modal="true"><div class="chart-head"><h3 style="margin:0">❓ ${esc(h.title)}</h3><button class="link" data-close style="font-size:20px" aria-label="${esc(h.close)}">×</button></div>
      <div class="help-body"><nav class="help-nav">${h.topics.map(([ic, t], i) => `<button type="button" data-help="${i}" class="${i === topic ? "on" : ""}"><span aria-hidden="true">${ic}</span> ${esc(t)}</button>`).join("")}</nav>
      <div class="help-page"><h2>${h.topics[topic][0]} ${esc(h.topics[topic][1])}</h2><ol>${h.topics[topic][2].map(s => `<li>${md(s)}</li>`).join("")}</ol></div></div></div>`;
    dlg.classList.add("show");
    dlg.querySelector(`[data-help="${topic}"]`)?.focus();
  }
  dlg.addEventListener("click", ev => {
    const b = ev.target.closest("[data-help]"); if (b) return open(+b.dataset.help);
    if (ev.target === dlg || ev.target.closest("[data-close]")) dlg.classList.remove("show");
  });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && dlg.classList.contains("show")) dlg.classList.remove("show"); });
  document.getElementById("helpBtn")?.addEventListener("click", () => open(0));
  window.HELP = { open };
})();
