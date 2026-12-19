// Help: a step-by-step guide to the app, in English and Spanish, opened with ❓ Help at the top.
// The same text makes docs/GUIDE.md and docs/GUIA.md for GitHub (node tools/make_guide.js).
// **bold** marks a button or a place in the app. The guide is skipped by i18n.js (data-notr): each language has its own text.
(() => {
  const HELP = {
    en: {
      title: "How to use Weight Tracker", close: "Close", intro: "Pick a topic. Each one is a few short steps.",
      topics: [
        ["🚀", "Getting started", [
          "**🧸 Simple mode** (Settings → You): only Today, steps and your route, exercise and badges; good for someone who just wants to walk. Each person chooses. The sections of **Settings** open and close with their title.",
          "**🚶 Get up** (Settings → Reminders): after 50 minutes at the computer (you choose), a notification asks for a short walk. Not at night.",
          "Download **Weight-Tracker-Setup-x.y.z.exe** from the app's GitHub Releases page and run it. If Windows says \"Windows protected your PC\", click **More info**, then **Run anyway**.",
          "The first time, a one-minute setup asks your name, height, today's weight, your goal, whether you use a treadmill or a phone step counter, and your daily goals.",
          "The app always opens on **Today**, a game screen: your route's map with everyone walking on it, your level and points (top left), rings for today's steps and your streak, your weight, the next stop, and big buttons to weigh in, add steps or exercise. **👥 At a glance**, your challenges and your day are below it; click **At a glance** to open it.",
          "On the game screen, click the 👟 shoe or the ⚖️ weight: a small window asks for today's steps or your weight, for you or anyone on this PC (the buttons at its top). Drag any panel to move it; **–** makes it small and **+** opens it again; **↺ Reset layout** puts them back. The 🗺️ button on the right of the map changes the map style (satellite, topo, streets…); the route itself is chosen on the Activity tab.",
          "**📱 From your phone** (Settings → 📱 Your phone → Set up my phone): scan the QR code with your phone's camera and add the page to your home screen. There you can add a weigh-in, the day's steps or an exercise from anywhere; they reach the app the next time your PC is on. Each person on this PC has their own link.",
          "With more than one person on this PC, **Today** greets you all: click a name under the greeting to see that person's day (to change it, open their profile). **👥 At a glance** shows everyone side by side: weight, steps today and this week, route, exercise and badges, and the friends you walk with online (only what they share). **Open** switches to that person.",
          "The tabs are the dock at the bottom: **🏠 Today**, **🥾 Activity**, **⚖️ Weight**, **📏 Body**, **🏆 Achievements** and **⚙️ Settings**. **Settings → You → 🎨 Theme** changes the colours: 🌲 Adventure, ☀️ Clean, 🌌 Night or 🌅 Sunset.",
          "**🔥 Active streak** on **Today** counts the days in a row you exercise, walk on the treadmill or reach half your step goal. It's kind: one missed day a week doesn't break it, and on a day you're unwell, **🤒 I don't feel well** keeps it too (2 days in 14 at most).",
          "**📅 Your day** on **Today**: **＋ Plan my day** sets times for a walk, your routine, the treadmill or the scale, and the days of the week. 10 minutes before and on time a reminder asks: **💪 Let's go** (opens it), **⏰ Later** (again in 30 minutes) or **Not today**. Logging a weigh-in, a routine or a treadmill walk ticks it by itself. For reminders with the window closed, keep the app in the tray (Settings).",
          "Two people on one PC? The button with your name at the top (next to **＋ Add**) has **＋ Add a person**: they get their own setup, weight, steps, route and badges. Click a name to switch. Two or more people walk together by themselves: each other's walker, **🥊 This week's duel** and the **🏡 Family road**.",
        ]],
        ["⚖️", "Weigh in", [
          "Weigh yourself in the morning, after the bathroom and before breakfast.",
          "**＋ Add → ⚖️ Weigh-in**, type the weight and **Save**. You can add a photo of the scale (click the photo box, drag a photo onto it or paste it with Ctrl+V).",
          "The **Weight** tab shows the chart: the orange line is your 7-day average, which matters more than any single day. Drag across the chart to zoom.",
          "Under the numbers, **💡 What your weight is telling you** explains what you see: a jump that is only water, a plateau (and what helps), or whether your pace is good or too fast. The most useful one shows on **Today** too.",
        ]],
        ["👟", "Steps and Log a day", [
          "The **Activity** tab has three tabs of its own: **👟 Steps and route**, **🏃 Treadmill** and **💪 Exercise**.",
          "**Activity → Log a day**: type your steps, or only the minutes you walked (the steps are worked out for you), and glasses of water.",
          "If the day already has data, choose whether what you type **➕ adds to it** (for example, a walk on top of what your phone counted) or **✏️ replaces it** (to put the right total).",
          "With Samsung Health: on your phone, **Samsung Health → Settings → Download personal data**, copy the folder to the PC, then **⇪ Import** on the Activity tab. The app reminds you once a week.",
          "**Daily log** (under the chart) shows a coloured card for each day: steps and distance. The buttons at its top show the days of the others on this PC and of the people you walk with.",
          "**🎯 A step goal that fits you**: when your last 2 weeks are far from your step goal, the top of Activity offers one a little above what you really walk. **Use** changes it; **Not now** hides it until Monday.",
          "**👣 Steps and your weight** (Weight tab, under the chart): week by week, your average steps and your average weight, and how your weight changed in your more active weeks compared with the others.",
          "**👥 Together, week by week** (with someone on this PC or walking together): a bar per person for each of the last 8 weeks, in **Kilometres**, **Steps** or **Minutes**. Click a week to see its days side by side.",
        ]],
        ["🗺️", "Your route", [
          "Your steps (or treadmill km) move a walker along a real route: around Lanjarón and the Alpujarra, the Caminos de Santiago (the Camino del Norte too), the Vía Verde del Aceite or Los Cahorros de Monachil.",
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
        ["🚶", "Treadmill", [
          "Turn it on: **Settings → Walking → I use a treadmill**, then **Save settings**. If no phone app counts your steps, also tick **Add treadmill steps to my daily steps**.",
          "**Activity → 🏃 Treadmill → ▶ Start walking** when you step on: an animated walker, a timer and a ring to your session goal. Stop it at the end and save the session.",
          "Forgot to start it? **+ Log a session** and type the minutes and km from the treadmill's display.",
          "To move your route with the treadmill, choose **🚶 Only the treadmill** at the top of **Your route** (with **👟 All my steps**, every step counts: Log a day, the phone and, if you add them, the treadmill).",
        ]],
        ["💪", "Other exercise", [
          "**Activity → 💪 Exercise**, or **＋ Add → 💪 Other exercise**: squats, push-ups, abs, lunges, plank, rowing machine, exercise bike, or **Other** with your own name (yoga, swimming…).",
          "**Routine** (the big card at the top): your few exercises one after the other. Click **▶ Start the routine** and the app guides you: a drawing shows the movement and its pace, it counts the reps (or the seconds of the plank), rests 30 seconds between sets, and saves it all at the end. **✓ Done** finishes a set early, **✕** stops and keeps what you did. Click one exercise to do just that one.",
          "**✏️ Change it** picks the exercises of your routine, the sets and the reps. 🔊 in the routine talks you through it: what's coming, a tip for each exercise, which set you're on, halfway and the last seconds. The **Today** tab has a **▶ Routine** button too.",
          "To log something by hand, click its card under **Log something else** and type what you did: **Sets** and **Reps each** (3 × 12), the seconds of each plank, or the minutes and distance on a machine. It fills in what you did last time, so usually you just press **Save**.",
          "You see what you did today, this week next to last week, your streak of days (it forgives one missed day a week), and all your sessions. The **Today** tab shows it too.",
          "There are badges for it: 100 and 1,000 squats or push-ups, a three-minute plank, rowing a marathon…",
        ]],
        ["👫", "Walk together", [
          "**📅 Last week together**: on Monday (until Wednesday) Today shows last week's km for everyone, the km together and the badges each one earned; **📋 Copy as a picture** to paste it into WhatsApp.",
          "**🎯 Team goal this week** (on the route card): anyone sets km for the whole group; everyone's km this week fill one bar.",
          "**🏠 Between our homes**: write your town in Settings → 👫 Walk together (🔎 Find). With each friend who does too, there's a road between your homes; what you both walk brings you closer, then the way back. Only the town is shared, never your address.",
          "**🧭 Who's where** (under the route): a lane per person on your route, how far ahead or behind you they are and their steps today. Your phone page shows it too.",
          "See each other's walkers and progress with family or friends, and cheer each other on. Your first name, route, km, steps and badges are shared, and only what you switch on under **📋 What else you share**. Never your progress photos; weight and waist only if you switch them on.",
          "Put your name first: **Settings → You → Your name (for reports)**. Then pick **Your walker** in **Settings → 👫 Walk together**, so you don't both look the same. Or **📷 Use a photo…**: your walker shows your photo instead of the emoji. For someone else on this PC: the 📷 next to their name in the people menu (top).",
          "With more people on this PC and an online family: **🌐 People on this PC, online too** (Settings → 👫 Walk together) lets the family see one of them too, as one more person. Unticked, they stay only on this PC.",
          "Online (easiest): in **Settings → 👫 Walk together**, one person clicks **Start a family**, **📋 Copy** the code and sends it on WhatsApp. The others paste it and click **Join**. From then on it shares by itself while the app is open.",
          "Or a shared folder: make a folder in Google Drive, share it with the other person, and each of you picks it with **Choose the shared folder…** (Google Drive for desktop puts it on drive G:).",
          "Or by WhatsApp: **📤 Send my progress** saves a small file and copies it: paste it into the chat with Ctrl+V. The other person saves it and opens it with **📥 Open a progress file…**, or drags it onto the app.",
          "On **Activity → Your route** you'll see **👫 Walking together**: where each person is, their steps today, and **👏 Cheer** (once every 10 minutes per person). On the same route, their walker shows on yours. The **Today** tab shows their steps too.",
          "**🥊 This week's duel**: who walks the most km from Monday to Sunday (steps with each one's stride, plus the treadmill). Last week's winner gets the 🏆 next to their name, and a badge.",
          "**🌙 Evening nudge** (Settings → Reminders, on): between 5 and 9 pm, if someone is 1 km or more ahead of you in the duel, a friendly note says by how much and how many steps that is. Once a day.",
          "**🏡 Family road**: London ↔ Lanjarón (about 2,400 km). One side walks from London and the other from Lanjarón, with everyone's km since you started walking together, and you meet on the way. Choose your end in **Settings → 👫 Walk together** (Spanish speakers start from Lanjarón unless they change it). A pop-up at each town; when you meet, it says where and how many km each of you walked, and the road is done.",
          "**📋 What else you share** (Settings → 👫 Walk together, all off at first): today's exercise, your routine, weekly stats, your badges and your weight (last 90 days). Whoever has your family code can see what you switch on. Under each person on the route card, **📋 What they share** shows theirs, and **Copy to my routine** takes their routine.",
          "It works with **K-Fitness** too: both apps share the same card, so each of you can walk with your own app.",
          "With more people on this PC: **🗺️ Walk the route chosen by** (Settings → 👫 Walk together) makes your route follow theirs whenever they change it. And in **Activity → Log a day**, **Who** lets you log a day for them too.",
        ]],
        ["🏆", "Achievements", [
          "Badges for weigh-ins, kilos lost, steps, treadmill walks, finished routes, walking together and habits, in bronze, silver, gold and legend. Some are secret…",
          "A badge you haven't earned yet has **Go there →**, which takes you to the place where you can earn it.",
          "**🎯 This week's challenges** (on **Today** and here): three new ones every Monday, picked from what you did the weeks before: a few more steps than usual, weighing in, water, other exercise… Finish them for badges; all three is a **Perfect week**.",
          "When you walk with others, the buttons at the top show **Mine**, each person's badges (online friends: the ones they share; people on this PC: only you see theirs) or **All of us**: a table with a column per person, like on Steam.",
        ]],
        ["💾", "Backups and updates", [
          "**Settings → Your data → 💾 Back up everything** saves one file with all your data and photos. **Back up automatically once a week** does it for you into a folder you choose (best: one in Google Drive or OneDrive).",
          "To move to a new PC: install the app and restore the backup (the first-time setup offers it, or **Settings → Restore a backup…**).",
          "Updates download by themselves. When the button at the top turns green, click **⟳ Restart to update**.",
        ]],
      ],
    },
    es: {
      title: "Cómo usar Weight Tracker", close: "Cerrar", intro: "Elige un tema. Cada uno son unos pocos pasos cortos.",
      topics: [
        ["🚀", "Primeros pasos", [
          "**🧸 Modo sencillo** (Ajustes → Tú): solo Hoy, pasos y tu ruta, ejercicio y logros; para quien solo quiere caminar. Cada persona elige. Las secciones de **Ajustes** se abren y cierran con su título.",
          "**🚶 Levántate** (Ajustes → Recordatorios): tras 50 minutos en el ordenador (lo eliges tú), un aviso te propone un paseo corto. De noche no.",
          "Descarga **Weight-Tracker-Setup-x.y.z.exe** de la página de Releases de la app en GitHub y ábrelo. Si Windows dice \"Windows protegió su PC\", pulsa **Más información** y luego **Ejecutar de todas formas**.",
          "La primera vez, una configuración de un minuto te pregunta tu nombre, altura, peso de hoy, tu objetivo, si usas cinta o un móvil que cuenta pasos, y tus objetivos diarios.",
          "Para cambiar el idioma: **Ajustes → Tú → Idioma**, elige el idioma y pulsa **Guardar ajustes**. La voz de la tabla también habla en ese idioma.",
          "¿Dos personas en un PC? El botón con tu nombre arriba (junto a **＋ Añadir**) tiene **＋ Añadir una persona**: tiene su propia configuración, peso, pasos, ruta y logros. Pulsa un nombre para cambiar. Dos o más personas caminan juntas solas: el caminante del otro, el **🥊 Duelo de esta semana** y el **🏡 Camino en familia**.",
          "La app siempre se abre en **Hoy**, una pantalla de juego: el mapa de tu ruta con todos caminando, tu nivel y tus puntos (arriba a la izquierda), anillos con los pasos de hoy y tu racha, tu peso, la próxima parada y botones grandes para pesarte, apuntar pasos o ejercicio. Debajo están **👥 De un vistazo**, tus retos y tu día; pulsa **De un vistazo** para abrirlo.",
          "En la pantalla de juego, pulsa el 👟 zapato o el ⚖️ peso: una ventanita te pide los pasos de hoy o tu peso, para ti o para cualquiera de este PC (los botones de arriba). Arrastra cualquier panel para moverlo; **–** lo hace pequeño y **+** lo abre otra vez; **↺ Volver a colocar** los devuelve a su sitio. El botón 🗺️ a la derecha del mapa cambia el estilo del mapa (satélite, topográfico, calles…); la ruta se elige en la pestaña Actividad.",
          "**📱 Desde el móvil** (Ajustes → 📱 Tu móvil → Preparar mi móvil): escanea el código QR con la cámara del móvil y añade la página a la pantalla de inicio. Desde ahí puedes apuntar un peso, los pasos del día o un ejercicio desde cualquier sitio; llegan a la app la próxima vez que el PC esté encendido. Cada persona de este PC tiene su propio enlace.",
          "Si hay más de una persona en este PC, **Hoy** os saluda a todos: pulsa un nombre bajo el saludo para ver el día de esa persona (para cambiarlo, abre su perfil). **👥 De un vistazo** os enseña a todos juntos: peso, pasos de hoy y de la semana, ruta, ejercicio y logros, y a los amigos con los que camináis en línea (solo lo que comparten). **Abrir** cambia a esa persona.",
          "Las pestañas están en el dock de abajo: **🏠 Hoy**, **🥾 Actividad**, **⚖️ Peso**, **📏 Cuerpo**, **🏆 Logros** y **⚙️ Ajustes**. **Ajustes → Tú → 🎨 Tema** cambia los colores: 🌲 Aventura, ☀️ Limpio, 🌌 Noche o 🌅 Atardecer.",
          "**🔥 Racha activa** en **Hoy** cuenta los días seguidos que haces ejercicio, caminas en la cinta o llegas a la mitad de tu meta de pasos. Es amable: un día sin nada a la semana no la rompe, y si un día estás malo, **🤒 No me encuentro bien** también la guarda (2 días de cada 14 como mucho).",
          "**📅 Tu día** en **Hoy**: **＋ Organizar mi día** pone horas para un paseo, tu tabla, la cinta o la báscula, y los días de la semana. 10 minutos antes y a la hora te pregunta: **💪 Vamos** (lo abre), **⏰ Luego** (otra vez en 30 minutos) u **Hoy no**. Si apuntas una pesada, una tabla o una caminata en la cinta, se marca sola. Para recibir avisos con la ventana cerrada, deja la app en la bandeja (Ajustes).",
        ]],
        ["⚖️", "Pesarte", [
          "Pésate por la mañana, después de ir al baño y antes de desayunar.",
          "**＋ Añadir → ⚖️ Pesada**, escribe el peso y **Guardar**. Puedes añadir una foto de la báscula (pulsa el recuadro de la foto, arrastra una foto o pégala con Ctrl+V).",
          "La pestaña **Peso** muestra el gráfico: la línea naranja es tu media de 7 días, que importa más que un día suelto. Arrastra sobre el gráfico para hacer zoom.",
          "Debajo de los números, **💡 Lo que te dice tu peso** te explica lo que ves: una subida que solo es agua, un estancamiento (y qué ayuda), o si tu ritmo es bueno o demasiado rápido. El más útil sale también en **Hoy**.",
        ]],
        ["👟", "Pasos y Apuntar un día", [
          "La pestaña **Actividad** tiene tres pestañas propias: **👟 Pasos y ruta**, **🏃 Cinta** y **💪 Ejercicio**.",
          "**Actividad → Apuntar un día**: escribe tus pasos, o solo los minutos que caminaste (los pasos se calculan solos), y los vasos de agua.",
          "Si el día ya tiene datos, elige si lo que escribes **➕ se suma** (por ejemplo, un paseo además de lo que contó el móvil) o **✏️ lo sustituye** (para poner el total correcto).",
          "Con Samsung Health: en el móvil, **Samsung Health → Ajustes → Descargar datos personales**, copia la carpeta al PC y luego **⇪ Importar** en la pestaña Actividad. La app te lo recuerda una vez por semana.",
          "**Registro diario** (debajo del gráfico) muestra una tarjeta de color por día: pasos y distancia. Los botones de arriba enseñan los días de los demás de este PC y de quienes caminan contigo.",
          "**🎯 Una meta de pasos a tu medida**: si tus 2 últimas semanas quedan lejos de tu meta, arriba en Actividad te propone una un poco por encima de lo que andas de verdad. **Usar** la cambia; **Ahora no** la esconde hasta el lunes.",
          "**👣 Pasos y tu peso** (pestaña Peso, bajo el gráfico): semana a semana, tus pasos medios y tu peso medio, y cuánto cambió tu peso en tus semanas más activas comparado con las demás.",
          "**👥 Juntos, semana a semana** (si hay alguien más en este PC o camináis juntos): una barra por persona en cada una de las 8 últimas semanas, en **Kilómetros**, **Pasos** o **Minutos**. Pulsa una semana para ver sus días lado a lado.",
        ]],
        ["🗺️", "Tu ruta", [
          "Tus pasos (o los km de cinta) mueven a un caminante por una ruta real: por Lanjarón y la Alpujarra, por los Caminos de Santiago (también el del Norte), la Vía Verde del Aceite o Los Cahorros de Monachil.",
          "Pulsa el nombre de la ruta para elegir otra. Cada ruta guarda su propio progreso, así que puedes volver a ella.",
          "**〰 Simple | 🗺️ Mapa** cambia entre la carretera dibujada y un mapa real. Ctrl + rueda del ratón acerca o aleja el mapa (la rueda sola mueve la página). 🎨 en el mapa cambia los colores del camino. Entre los estilos del mapa (arriba a la derecha) hay tres del IGN: satélite, mapa y calles. **⬇️** guarda en este PC el mapa del IGN alrededor de tu ruta, para verlo sin internet (solo España); los otros estilos necesitan internet.",
          "Cuando apuntas pasos, el caminante anda despacio hasta donde estás ahora. Si lo pulsas, te dice cuánto falta para la próxima parada, los pasos que te quedan hoy, tu próximo logro o unas palabras de ánimo. Si hay otros en tu ruta, pasa el ratón por su caminante para ver su kilómetro, la altura, entre qué paradas va y cuánto te lleva o le llevas. En el mapa, **👥** (o **👥 Acercar a nosotros**) acerca el mapa a donde estáis todos; **🗺️** vuelve a enseñar la ruta entera.",
          "¿Te perdiste el paseo? **🔁 Verlo otra vez** lo repite.",
          "Cada parada a la que llegas, y más o menos cada 10 km de camino (📮 en la ruta), te manda una **postal**: una foto y unas líneas de Wikipedia sobre el lugar, o sobre algo interesante que hay cerca. **📮 Postales** muestra las que tienes; pulsa una parada por la que ya pasaste para ver la suya.",
          "Debajo de la ruta, **⛰️ Desnivel** muestra las subidas y bajadas, cuántos metros has subido y el punto más alto. Subir también da logros (¡hasta la altura del Mulhacén, y el Everest!).",
          "**📸 Compartir** crea una imagen de tu progreso (tu ruta, los pasos de la semana, los logros). **📋 Copiar para WhatsApp** y pégala en el chat con Ctrl+V. Los kilos perdidos solo salen si los marcas.",
          "¿Quieres repetir una ruta? En la lista de rutas, **↺** la empieza otra vez desde 0 (en una ruta terminada: **↺ Hacerla otra vez**). Los logros que ganaste se quedan.",
          "**🎒 Mochila** (junto al nombre de la ruta): quita km de una ruta y ponlos en otra, o guárdalos en la mochila para más adelante. Escríbelos en km, pasos o minutos; **↶ Deshacer** los devuelve. Si hay más personas en este PC, **Quién**, arriba en la mochila, abre la suya, sin cambiar de perfil.",
          "**＋ Crear una ruta** (en la lista de rutas): pulsa lugares en un mapa, o importa un archivo GPX de Wikiloc o AllTrails. 📤 comparte tu ruta como archivo GPX, copiado para pegarlo en WhatsApp.",
          "**👫** junto a una de tus rutas la comparte con quienes caminas (al principio, apagado). Les sale un aviso en su tarjeta de la ruta, **Añadir** o **No**; si cambias la ruta, pueden **Actualizar**la. Una ruta que te han compartido dice **de** y su nombre. Si la borras, los km andados se quedan.",
        ]],
        ["🚶", "Cinta", [
          "Actívala: **Ajustes → Andar → Uso una cinta**, y **Guardar ajustes**. Si ninguna app del móvil cuenta tus pasos, marca también **Sumar los pasos de la cinta a mis pasos diarios**.",
          "**Actividad → 🏃 Cinta → ▶ Empezar a andar** al subirte: un caminante animado, un cronómetro y un anillo hasta tu objetivo de la sesión. Al acabar, páralo y guarda la sesión.",
          "¿Se te olvidó empezar? **+ Apuntar una sesión** y escribe los minutos y km de la pantalla de la cinta.",
          "Para que tu ruta avance con la cinta, elige **🚶 Solo la cinta** arriba en **Tu ruta** (con **👟 Todos mis pasos** cuentan todos: Apuntar un día, el móvil y, si los sumas, la cinta).",
        ]],
        ["💪", "Otro ejercicio", [
          "**Actividad → 💪 Ejercicio**, o **＋ Añadir → 💪 Otro ejercicio**: sentadillas, flexiones, abdominales, zancadas, plancha, máquina de remo, bicicleta estática, u **Otro** con el nombre que quieras (yoga, natación…).",
          "**Tabla** (la tarjeta grande de arriba): tus ejercicios, uno detrás de otro. Pulsa **▶ Empezar la tabla** y la app te guía: un dibujo enseña el movimiento y su ritmo, cuenta las repeticiones (o los segundos de la plancha), descansa 30 segundos entre series y lo guarda todo al final. **✓ Hecho** termina una serie antes, **✕** para y guarda lo que hayas hecho. Pulsa un ejercicio para hacer solo ese.",
          "**✏️ Cambiarla** elige los ejercicios de tu tabla, las series y las repeticiones. 🔊 en la tabla te acompaña en voz alta: lo que viene, un consejo para cada ejercicio, en qué serie vas, la mitad y los últimos segundos. La pestaña **Hoy** también tiene un botón **▶ Tabla**.",
          "Para apuntar algo a mano, pulsa su tarjeta en **Apuntar otra cosa** y escribe lo que hiciste: **Series** y **Repeticiones por serie** (3 × 12), los segundos de cada plancha, o los minutos y la distancia en una máquina. Se rellena con lo de la última vez, así que normalmente solo pulsas **Guardar**.",
          "Ves lo que has hecho hoy, esta semana junto a la anterior, tu racha de días (perdona un día sin nada a la semana) y todas tus sesiones. La pestaña **Hoy** también lo muestra.",
          "Tiene sus logros: 100 y 1.000 sentadillas o flexiones, una plancha de tres minutos, remar un maratón…",
        ]],
        ["👫", "Caminar juntos", [
          "**📅 La semana pasada, juntos**: el lunes (hasta el miércoles) Hoy enseña los km de la semana pasada de todos, los km entre todos y los logros de cada uno; **📋 Copiar como imagen** para pegarlo en WhatsApp.",
          "**🎯 Reto de equipo esta semana** (en la tarjeta de la ruta): cualquiera pone unos km para todo el grupo; los km de todos esta semana llenan una barra.",
          "**🏠 Entre nuestras casas**: escribe tu pueblo en Ajustes → 👫 Caminar juntos (🔎 Buscar). Con cada amigo que también lo ponga hay un camino entre vuestras casas; lo que andáis los dos os acerca, y luego la vuelta. Solo se comparte el pueblo, nunca tu dirección.",
          "**🧭 Quién va por dónde** (debajo de la ruta): una calle por persona en tu ruta, cuánto te lleva o cuánto le llevas y sus pasos de hoy. También sale en la página del móvil.",
          "Veis el caminante y el progreso de los demás, familia o amigos, y podéis animaros. Se comparten tu nombre, ruta, km, pasos y logros, y solo lo que actives en **📋 Qué más compartes**. Nunca tus fotos de progreso; peso y cintura solo si los activas.",
          "Primero pon tu nombre: **Ajustes → Tú → Tu nombre (para los informes)**. Luego elige **Tu caminante** en **Ajustes → 👫 Caminar juntos**, para no ser los dos iguales. O **📷 Usar una foto…**: tu caminante lleva tu foto en lugar del emoji. Para otra persona de este PC: el 📷 junto a su nombre en el menú de personas (arriba).",
          "Si hay más personas en este PC y familia online: **🌐 Personas de este PC, también online** (Ajustes → 👫 Caminar juntos) hace que la familia vea también a una de ellas, como una persona más. Sin marcar, se queda solo en este PC.",
          "Por internet (lo más fácil): en **Ajustes → 👫 Caminar juntos**, uno pulsa **Crear una familia**, **📋 Copiar** el código y lo manda por WhatsApp. Los demás lo pegan y pulsan **Unirme**. Desde entonces se comparte solo mientras la app está abierta.",
          "O una carpeta compartida: crea una carpeta en Google Drive, compártela con la otra persona, y cada uno la elige con **Elegir la carpeta compartida…** (Google Drive para ordenador la pone en la unidad G:).",
          "O por WhatsApp: **📤 Enviar mi progreso** guarda un archivo pequeño y lo copia: pégalo en el chat con Ctrl+V. La otra persona lo guarda y lo abre con **📥 Abrir un archivo de progreso…**, o lo arrastra a la app.",
          "En **Actividad → Tu ruta** verás **👫 Caminando juntos**: dónde va cada uno, sus pasos de hoy y **👏 Animar** (una vez cada 10 minutos por persona). En la misma ruta, su caminante aparece en la tuya. La pestaña **Hoy** también muestra sus pasos.",
          "**🥊 Duelo de esta semana**: quién camina más km de lunes a domingo (los pasos con la zancada de cada uno, más la cinta). El ganador de la semana pasada lleva el 🏆 junto a su nombre, y gana un logro.",
          "**🌙 Aviso de la tarde** (Ajustes → Recordatorios, activado): entre las 17 y las 21, si alguien te lleva 1 km o más en el duelo, un aviso amable te dice cuánto y cuántos pasos son. Una vez al día.",
          "**🏡 Camino en familia**: Londres ↔ Lanjarón (unos 2.400 km). Unos salen de Londres y otros de Lanjarón, con los km de cada uno desde que camináis juntos, y os encontráis por el camino. Elige tu lado en **Ajustes → 👫 Caminar juntos** (quien usa la app en español sale de Lanjarón si no lo cambia). Un aviso en cada ciudad; al encontraros, dice dónde y cuántos km ha andado cada uno, y el camino queda terminado.",
          "**📋 Qué más compartes** (Ajustes → 👫 Caminar juntos, todo apagado al principio): el ejercicio de hoy, tu tabla, estadísticas semanales, tus logros y tu peso (últimos 90 días). Quien tenga tu código de familia puede ver lo que actives. Debajo de cada persona, en la tarjeta de la ruta, **📋 Lo que comparte** enseña lo suyo, y **Copiar a mi tabla** se queda con su tabla.",
          "También funciona con **K-Fitness**: las dos apps comparten la misma tarjeta, así que cada uno puede caminar con la suya.",
          "Con más personas en este PC: **🗺️ Camina la ruta que elija** (Ajustes → 👫 Caminar juntos) hace que tu ruta siga la suya cada vez que la cambie. Y en **Actividad → Apuntar un día**, **Quién** te deja apuntar el día de otra persona.",
        ]],
        ["🏆", "Logros", [
          "Medallas por pesarte, kilos perdidos, pasos, sesiones de cinta, rutas terminadas, caminar juntos y buenos hábitos, en bronce, plata, oro y leyenda. Algunas son secretas…",
          "Un logro que aún no tienes muestra **Ir allí →**, que te lleva a donde puedes conseguirlo.",
          "**🎯 Retos de esta semana** (en **Hoy** y aquí): tres nuevos cada lunes, elegidos según lo que hiciste las semanas anteriores: algunos pasos más de lo normal, pesarte, agua, otro ejercicio… Complétalos para ganar logros; los tres son una **Semana perfecta**.",
          "Si caminas con otros, los botones de arriba enseñan **Míos**, los logros de cada persona (amigos por internet: los que comparten; personas de este PC: solo los ves tú) o **Todos**: una tabla con una columna por persona, como en Steam.",
        ]],
        ["💾", "Copias de seguridad y actualizaciones", [
          "**Ajustes → Tus datos → 💾 Copia de seguridad de todo** guarda un archivo con todos tus datos y fotos. **Copia de seguridad automática una vez por semana** lo hace solo en la carpeta que elijas (mejor una de Google Drive o OneDrive).",
          "Para pasar a un PC nuevo: instala la app y restaura la copia (te lo ofrece la configuración inicial, o **Ajustes → Restaurar una copia…**).",
          "Las actualizaciones se descargan solas. Cuando el botón de arriba se ponga verde, pulsa **⟳ Reiniciar para actualizar**.",
        ]],
      ],
    },
  };
  if (typeof module !== "undefined") { module.exports = HELP; return; }   // tools/make_guide.js

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const H = () => HELP[window.LANG === "es" ? "es" : "en"];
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
