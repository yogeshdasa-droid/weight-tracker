// Help: a step-by-step guide to the app, opened with ⋯ More → ❓ Help.
// The same text makes docs/GUIDE.md for GitHub (node tools/make_guide.js, run after changing it).
// **bold** marks a button or a place in the app.
(() => {
  const HELP = {
    en: {
      title: "How to use Weight Tracker", close: "Close", intro: "Pick a topic. Each one is a few short steps.",
      topics: [
        ["🚀", "Getting started", [
          "**🧸 Simple mode** (Settings → You and goals): only Today, steps and your route, exercise and badges; good for someone who just wants to walk. Each person chooses.",
          "Download **Weight-Tracker-Setup-x.y.z.exe** from the app's GitHub Releases page and run it. If Windows says \"Windows protected your PC\", click **More info**, then **Run anyway**.",
          "The first time, a one-minute setup asks your name, height, today's weight, your goal, your step goal and a morning reminder.",
          "The app always opens on **Today**: your route's map with everyone walking on it, and a panel on the right with your level, **🥊 This week's race**, your week next to the last one, your goal, and the buttons to log. Almost everything in the panel opens the page it comes from.",
          "The menu on the left has **🏠 Today**, **🥾 Activity** (log a day, exercise, your route), **⚖️ Weight**, **📊 History** (every past day), **🏆 Achievements**, **🛒 Shop** and **⚙️ Settings**. **⋯ More** has who is using the app, the **📄 Report**, this **❓ Help** and updates.",
          "On **Today**, **⚖️ Weigh in** and **👟 Steps** open a small window, for you or anyone on this PC (the buttons at its top), for today or a day before. If the day already has steps, **➕ Add to it** adds what you type at its own pace, and **✏️ Replace it** changes the whole day. **❤️ Pressure** saves your blood pressure.",
          "On the map: the button at the top right changes its style (satellite, topo, streets…), **🏔 3D** shows the route over the real mountains, and **🔄 Refresh** looks for news and plays today's walk again for everyone. The route itself is chosen on the **Activity** tab.",
          "**📱 From your phone** (Settings → 📱 Phones): each person on this PC gets their own QR code there. Scan it with that person's phone and add the page to the home screen. It opens on one screen with your **weight** and your **steps** together: type one or both and press **Save**. The pace, 🚶 One walk (with the km and minutes your watch measured) and exercise are there too. Everything reaches the app the next time your PC is on.",
          "With more than one person on this PC, their names are at the top of the panel: click one to see that person's day, and weigh in or add steps for them. **👥 Everyone at a glance** shows you all side by side: weight, steps, route, exercise and badges, and the friends you walk with online (only what they share).",
          "**⚙️ Settings**: pick a section on the left. Everything is saved as you change it: **✓ Saved** shows next to it, and if a value can't be right it says why and nothing changes.",
          "**⌨️ With the keyboard**: **1** to **7** open the menu from top to bottom, **W** logs your weight, **S** your steps and **E** an exercise. **Tab** moves, **Enter** opens and **Esc** closes.",
          "**Settings → You and goals → 🎨 Theme** changes the colours: 🌲 Adventure, ☀️ Clean, 🌌 Night, 🌅 Sunset, 🌸 Pink or 🌊 Blue. Each person has their own.",
          "**🔥** in **Your week** counts the days in a row you exercise or reach half your step goal. It's kind: one missed day a week doesn't break it, and on a day you're unwell, **🤒 I don't feel well today** keeps it too (2 days in 14 at most).",
          "To use the app as another person (their exercise, badges, route and settings): **⋯ More**, then their name. Each has their own weight, steps, route and badges. Two or more people walk together by themselves: each other's walker, **🥊 This week's race** and **🏠 Between our homes** with friends in another town.",
        ]],
        ["⚖️", "Weigh in, and keep it", [
          "Weigh yourself in the morning, after the bathroom and before breakfast.",
          "On **Today**, click **⚖️ Weigh in**, choose who, type the weight and **Save**. Or on the **Weight** tab, under **Weigh in**. There you can add a photo of the scale too (click the photo box, drag a photo onto it or paste it with Ctrl+V).",
          "The **Weight** tab shows the chart: the orange line is your 7-day average, which matters more than any single day. Drag across the chart to zoom. Your weigh-ins are on the right: ✎ changes one, 🗑 deletes it. **Import from your scale photos folder**, at the bottom, adds many at once.",
          "Next to the chart, **💡 What your weight is telling you** explains what you see: a jump that is only water, a plateau (and what helps), or whether your pace is good or too fast. The most useful one shows on **Today** too.",
          "**🎯 Keep it**: when your 7-day average reaches your goal, the app changes from losing to keeping. You choose how much room to leave around your goal (±0.5 to ±2 kg) and it shows whether your average is inside, on **Today** and on the **Weight** tab. A few heavier days are normal; if the average itself leaves your range, a kind note says so while it's still easy to turn around.",
          "Every 7 days with the average inside your range is a **week kept**, with badges for 1, 4, 12, 26 and 52 weeks in a row. A week with no weigh-in doesn't count, and doesn't break the run. Want to lose more? **I want to lose more weight…** sets a new goal.",
          "**📏 Waist and ❤️ blood pressure** (Weight tab, under the chart): measure your waist every couple of weeks; how to do it is explained there. The size to aim for is under half your height, and there's a badge for it. With two or more, a line shows how your waist and your blood pressure change.",
        ]],
        ["👟", "Steps and Log a day", [
          "The **Activity** tab is for logging, and for your route. It has two tabs of its own: **👟 Steps and route** and **💪 Exercise**. What you did on past days is in **📊 History**.",
          "**Activity → Log a day**: type your steps (or only the km you walked) and choose the **Pace**: 🚶 **Casual** or 🏃 **Brisk**. Brisk steps are about 10% longer, so the same steps make more km, and the time is worked out at 4.8 km/h casual or 5.5 km/h brisk. A day can have both: add a casual walk and a brisk one.",
          "Was it a single walk? Tick **🚶 One walk, without stopping** (the minutes are worked out if you leave them empty). If your phone or watch measured it, type its km and minutes too: they're used as they are, so the speed is the real one. It counts for the badges: 30 minutes, an hour, an hour and a half, 3, 5 and 10 km, 5 km/h, two walks in a day. If its steps are already in the day, choose **🚶 is already in it**. Today's 👟 Steps button has the same tick.",
          "If the day already has data, choose whether what you type **➕ adds to it** (for example, a walk on top of what your phone counted) or **✏️ replaces it** (to put the right total).",
          "With Samsung Health: on your phone, **Samsung Health → Settings → Download personal data**, copy the folder to the PC, then **⇪ Import** on the Activity tab. The app reminds you once a week.",
          "**📊 History → 📆 Day by day**: the chart of your steps and a card for each day, with **Edit** and **Delete**. The buttons above the cards show the days of the others on this PC and of the people you walk with. **Go to** a date takes you straight to that day.",
          "**🎯 A step goal that fits you**: when your last 2 weeks are far from your step goal, the top of Activity offers one a little above what you really walk. **Use** changes it; **Not now** hides it until Monday.",
          "**👣 Steps and your weight** (Weight tab, under the chart): week by week, your average steps and your average weight, and how your weight changed in your more active weeks compared with the others.",
          "**📊 History → 👥 Everyone**: what each of you did every day, with the week's total, in **Km**, **Steps** or **Time** (👑 is the one ahead), and **Together, week by week**: a bar per person for each of the last 8 weeks. Click a week to see its days side by side.",
        ]],
        ["🗺️", "Your route", [
          "Your steps move a walker along a real route: around Lanjarón and the Alpujarra, the Caminos de Santiago (the Camino del Norte too), the Vía Verde del Aceite, Los Cahorros de Monachil, or walks around the world like the Inca Trail.",
          "Click the route's name to choose another. Each route keeps its own progress, so you can come back to it.",
          "**〰 Simple | 🗺️ Map** switches between the drawn road and a real map. Ctrl + mouse wheel zooms the map (the wheel alone scrolls the page). 🎨 on the map changes the trail colours. The map styles (top right) include three from Spain's IGN: satellite, map and streets. **⬇️** saves the IGN map around your route on this PC, so it shows with no internet (Spain only); the other styles need internet.",
          "After you log steps, the walker walks slowly to where you are now. Click it and it tells you how far to the next stop, steps left today, your next badge, or a few words of encouragement. With others on your route, hover over their walker to see their km, the height there, between which stops they are and how far ahead or behind you. On the map, **👥** (or **👥 Zoom to us**) brings the map close to where you all are; **🗺️** shows the whole route again.",
          "The route card has a **⋯** button with **📸 Share**, **🔁 Watch again** (plays the last walk once more) and **🎒 Backpack**.",
          "Each stop you reach, and about every 10 km of road (📮 on the route), sends you a **postcard**: a photo and a few lines from Wikipedia about the place, or about something interesting nearby. **📮 Postcards** shows the ones you have; click a stop you've passed to see its own.",
          "Under the route, **⛰️ Elevation** shows the ups and downs, how many metres you've climbed and the highest point. Climbing earns badges too (up to the height of the Mulhacén, and Everest!).",
          "**📸 Share** (in **⋯**) makes a picture of your progress (your route, steps this week, badges). **📋 Copy for WhatsApp**, then paste it into the chat with Ctrl+V. The kilos you've lost only show if you tick them.",
          "Want to do a route again? In the route list, **↺** starts it again from 0 (on a finished route: **↺ Walk it again**). The badges you earned stay.",
          "**🎒 Backpack** (in **⋯**): take km off one route and put them on another, or keep them in the backpack for later. Type them in km, steps or minutes; **↶ Undo** puts them back. With more people on this PC, **Who** at the top of the backpack opens theirs, without switching profile.",
          "**＋ Create a route** (in the route list): click places on a map, or import a GPX file from Wikiloc or AllTrails. 📤 shares your route as a GPX file, copied so you can paste it into WhatsApp.",
          "**👫** next to one of your routes shares it with the people you walk with (off at first). They get a notice on their route card, **Add** or **No**; if you change the route, they can **Update** it. A route someone shared with you says **from** and their name. Deleting it keeps the km you walked.",
        ]],
        ["💪", "Other exercise", [
          "**Activity → 💪 Exercise**, or **💪 Exercise** on **Today**: squats, push-ups, abs, lunges, plank, or the rowing machine.",
          "Click its card under **Log an exercise** and type what you did: **Sets** and **Reps each** (3 × 12), the seconds of each plank, or the minutes and distance on the rowing machine. It fills in what you did last time, so usually you just press **Save**.",
          "You see what you did today, this week next to last week, your streak of days (it forgives one missed day a week), and all your sessions.",
          "There are badges for it: 100 and 1,000 squats or push-ups, a three-minute plank, rowing a marathon…",
        ]],
        ["👫", "Walk together", [
          "**📅 Last week together**: on Monday (until Wednesday) Today shows last week's km for everyone, the km together and the badges each one earned; **📋 Copy as a picture** to paste it into WhatsApp.",
          "**🏠 Between our homes**: write your town in Settings → 👫 Walk together (🔎 Find). With each friend who does too, there's a road between your homes; what you both walk brings you closer, then the way back. Only the town is shared, never your address. **🗺️ Map** shows the road on a topo map from one home to the other, with each one's part in their colour and their picture where they are; it opens by itself once a week, on Monday. **📋 Copy as a picture** puts it in WhatsApp with Ctrl+V.",
          "**🏔 3D** (on **Today**, and on the route map): your route over the real mountains, with everyone's walker. Drag to move, right button + drag to turn and tilt, wheel to zoom. **▶ Fly along my walk** follows what you've walked so far.",
          "**🧭 Who's where** (under the route): a lane per person on your route, how far ahead or behind you they are and their steps today. Your phone page shows it too.",
          "See each other's walkers and progress with family or friends, and cheer each other on. Your first name, route, km, steps and badges are shared, and only what you switch on under **📋 What else you share**. Never your progress photos; weight and waist only if you switch them on.",
          "Put your name first: **Settings → You and goals → Your name**. Then pick **Your walker** in **Settings → 👫 Walk together**, so you don't both look the same. Or **📷 Use a photo…**: your walker shows your photo instead of the emoji. For someone else on this PC: **⋯ More**, the 📷 next to their name.",
          "With more people on this PC and an online family: **🌐 People on this PC, online too** (Settings → 👫 Walk together) lets the family see one of them too, as one more person. Unticked, they stay only on this PC.",
          "Online (easiest): in **Settings → 👫 Walk together**, one person clicks **Start a family**, **📋 Copy** the code and sends it on WhatsApp. The others paste it and click **Join**. From then on it shares by itself while the app is open.",
          "Or a shared folder: make a folder in Google Drive, share it with the other person, and each of you picks it with **Choose the shared folder…** (Google Drive for desktop puts it on drive G:).",
          "Or by WhatsApp: **📤 Send my progress** saves a small file and copies it: paste it into the chat with Ctrl+V. The other person saves it and opens it with **📥 Open a progress file…**, or drags it onto the app.",
          "On **Activity → Your route** you'll see **👫 Walking together**: where each person is, their steps today, and **👏 Cheer** (once every 10 minutes per person). On the same route, their walker shows on yours. **Today** shows everyone's km and steps.",
          "**🥊 This week's race** (on Today) and **This week's duel** (on the route card) are the same thing: who walks the most km from Monday to Sunday (steps with each one's stride). Last week's winner gets the 🏆 next to their name, and a badge.",
          "**🌙 Evening nudge** (Settings → Reminders, on): between 5 and 9 pm, if someone is 1 km or more ahead of you in the duel, a friendly note says by how much and how many steps that is. Once a day.",
          "**📋 What else you share** (Settings → 👫 Walk together, all off at first): today's exercise, weekly stats, your badges and how far along the next ones are, your weight (last 90 days), your waist and your blood pressure. Whoever has your family code can see what you switch on. Under each person on the route card, **📋 What they share** shows theirs.",
          "It works with **K-Fitness** too: both apps share the same card, so each of you can walk with your own app.",
          "With more people on this PC: **🗺️ Walk the route chosen by** (Settings → 👫 Walk together) makes your route follow theirs: when they finish and pick a new route, you carry on until you finish yours, then you move to theirs (km past the end wait in the backpack). And in **Activity → Log a day**, **Who** lets you log a day for them too.",
        ]],
        ["🏆", "Achievements", [
          "Badges for weigh-ins, kilos lost, steps, finished routes, walking together and habits, in bronze, silver, gold and legend. Some are secret…",
          "The page opens on **Still to do**: the badges closest to being yours first. **All** and each kind are next to it.",
          "A badge you haven't earned yet has **Go there →**, which takes you to the place where you can earn it.",
          "When you walk with others, the buttons at the top show **Mine**, each person's badges (online friends: the ones they share; people on this PC: only you see theirs) or **All of us**: a table with a column per person, like on Steam.",
          "**🛒 Shop**: badges, km, your step goal, exercise and weighing in give points to spend on healthy treats, one shelf at a time. What you buy waits in **🎁 Your treats** until **🍽️ I had it**.",
        ]],
        ["💾", "Backups and updates", [
          "**Settings → Your data → 💾 Back up everything** saves one file with all your data and photos. **Back up automatically once a week** does it for you into a folder you choose (best: one in Google Drive or OneDrive).",
          "The app also keeps a copy of each day's data on this PC by itself. If a data file is ever damaged, it opens the newest good copy and tells you.",
          "To move to a new PC: install the app and restore the backup (the first-time setup offers it, or **Settings → Restore a backup…**).",
          "Updates download by themselves. When **⋯ More** has a green dot, a new version is ready: open it and click **⟳ Restart to update**.",
        ]],
      ],
    },
  };
  if (typeof module !== "undefined") { module.exports = HELP; return; }   // tools/make_guide.js

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const H = () => HELP.en;
  const dlg = document.createElement("div");
  dlg.className = "overlay"; dlg.id = "helpDlg";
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
