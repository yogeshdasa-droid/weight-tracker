// Languages: English (the source text everywhere) and Spanish (Settings → Language).
// Spanish works by translating the page as it's drawn: every text and tooltip is looked up here.
// Keys with {} match any value (a number, a date, a name); the values fill the {} of the Spanish
// in the same order, or {1} {2}… to reorder. The values are translated too when they're known.
// Dates and numbers follow Spanish rules while Spanish is on. The coach's chat answers are left alone.
// More than one person on this PC (people.js): the page's address says who (?p=<id>), and everything this
// page keeps in localStorage gets that person's prefix, so each person has their own (language, chat, views…).
(() => {
  const P = new URLSearchParams(location.search).get("p");
  window.PROFILE = /^[a-f0-9]{10}$/.test(P || "") ? P : "";
  if (!window.PROFILE) return;
  const pre = "p:" + window.PROFILE + ":", S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem;
  const key = (st, k) => st === window.localStorage ? pre + k : k;
  S.getItem = function (k) { return get.call(this, key(this, k)); };
  S.setItem = function (k, v) { return set.call(this, key(this, k), v); };
  S.removeItem = function (k) { return del.call(this, key(this, k)); };
})();
(() => {
  const LANG = window.LANG = "en";   // English only since 2026-12-19 (the user asked; the brother is happy with English). The Spanish below stays unused
  document.documentElement.lang = LANG;

  const ES = {
    // ---------- top bar, tabs, menus ----------
    "Weight Tracker": "Weight Tracker",
    "＋ Add": "＋ Añadir", "⚖️ Weigh-in": "⚖️ Pesada", "🥗 Food": "🥗 Comida", "👟 Steps, walking or water": "👟 Pasos, paseo o agua",
    "🏃 Treadmill session": "🏃 Sesión de cinta", "📏 Body measurement": "📏 Medida corporal", "🪞 Progress photo": "🪞 Foto de progreso",
    "📄 Coach report": "📄 Informe para el coach", "Make a PDF progress report for your coach": "Crea un informe PDF de tu progreso para tu coach",
    "Check for updates": "Buscar actualizaciones", "Check for updates · v{}": "Buscar actualizaciones · v{}", "Check for a new version": "Buscar una versión nueva",
    "Checking for updates…": "Buscando actualizaciones…", "Downloading update…": "Descargando actualización…", "Downloading update {}%": "Descargando actualización {}%",
    "⟳ Restart to update to {}": "⟳ Reiniciar para actualizar a {}", "✓ Up to date · v{}": "✓ Al día · v{}", "✓ Up to date": "✓ Al día",
    "Update check failed. Retry": "Falló la búsqueda. Reintentar", "Install the new version now": "Instalar la versión nueva ahora",
    "Development · v{}": "Desarrollo · v{}", "Browser preview": "Vista en navegador",
    "Today": "Hoy", "Weight": "Peso", "Body": "Cuerpo", "Activity": "Actividad", "Food": "Comida", "Coach": "Coach", "🏆 Achievements": "🏆 Logros", "Settings": "Ajustes",

    // ---------- Today ----------
    "Good morning!": "¡Buenos días!", "Good afternoon!": "¡Buenas tardes!", "Good evening!": "¡Buenas noches!",
    "Good morning, {}!": "¡Buenos días, {}!", "Good afternoon, {}!": "¡Buenas tardes, {}!", "Good evening, {}!": "¡Buenas noches, {}!",
    "Import your steps.": "Importa tus pasos.",
    "Your Samsung Health steps were last imported {} days ago (they reach {}). On your phone: Samsung Health → Settings → Download personal data, copy the folder to this PC, then import it.":
      "Importaste los pasos de Samsung Health hace {} días (llegan hasta el {}). En el móvil: Samsung Health → Ajustes → Descargar datos personales, copia la carpeta a este PC y luego impórtala.",
    "⇪ Import…": "⇪ Importar…", "⇪ Import": "⇪ Importar",
    "Measure your waist.": "Mide tu cintura.", "Measure your waist": "Mide tu cintura",
    "The last time was {}. It shows progress the scale can miss.": "La última vez fue el {}. Muestra progresos que la báscula no ve.",
    "once. It shows fat loss even when the scale is stuck.": "una vez. Muestra la pérdida de grasa aunque la báscula no se mueva.",
    "Measure": "Medir", "Weight today": "Peso de hoy", "Not yet": "Aún no", "Best now: after the bathroom, before breakfast": "Mejor ahora: después del baño, antes de desayunar",
    "last: {} kg on {}": "último: {} kg el {}", "add your first weigh-in": "añade tu primera pesada", "Weigh in": "Pesarme", "first weigh-in": "primera pesada",
    "{} since {} · 7-day avg {}": "{} desde el {} · media 7 días {}", "since {} · 7-day avg {}": "desde el {} · media 7 días {}",
    "Steps today": "Pasos de hoy", "last logged: {} on {}": "último registro: {} el {}", "nothing logged yet": "nada registrado aún", "Log steps": "Apuntar pasos",
    "goal reached 🎉": "objetivo cumplido 🎉", "{} to go: about {} min walking": "faltan {}: unos {} min andando",
    "Water today": "Agua de hoy", "/ {} glasses": "/ {} vasos", "{} more to go": "faltan {}", "well done 💧": "muy bien 💧", "+1 glass": "+1 vaso",
    "I drank a glass": "Me he bebido un vaso", "Take one off": "Quitar uno", "💧 Water goal reached!": "💧 ¡Objetivo de agua cumplido!",
    "Food today": "Comida de hoy", "Nothing yet": "Nada aún", "+ Add food": "+ Añadir comida",
    "🗺️ {}": "🗺️ {}", "{} of {} km": "{} de {} km", "Next stop:": "Próxima parada:", "in {} km on the treadmill.": "a {} km en la cinta.",
    "in {} km, about {} steps.": "a {} km, unos {} pasos.", "Finished! 🏅": "¡Terminada! 🏅", "Choose your next route on the Activity tab.": "Elige tu próxima ruta en la pestaña Actividad.",
    "🏆 Next achievement": "🏆 Próximo logro", "almost": "casi", "💬 Your coach says": "💬 Tu coach dice", "💡 Tip of the day": "💡 Consejo del día", "Ask your coach →": "Pregunta a tu coach →",

    // ---------- Weight ----------
    "Since {} · last weigh-in {}": "Desde el {} · última pesada el {}", "Add your first weigh-in below.": "Añade tu primera pesada abajo.",
    "Current": "Actual", "started at {} kg": "empezaste con {} kg", "Lost so far": "Perdido hasta ahora", "{} kg per week on average": "{} kg por semana de media",
    "To goal ({} kg)": "Hasta el objetivo ({} kg)", "{}% of the way there": "{}% del camino", "{}% of the way": "{}% del camino", "Goal forecast": "Previsión del objetivo",
    "add weigh-ins first": "primero añade pesadas", "Reached!": "¡Conseguido!", "your 7-day average is at goal 🎉": "tu media de 7 días está en el objetivo 🎉",
    "needs a few more weigh-ins in the last 4 weeks": "faltan algunas pesadas en las últimas 4 semanas", "Holding": "Estable", "no downward trend in the last 4 weeks": "sin tendencia a la baja en las últimas 4 semanas",
    "2+ years": "2+ años", "at {} kg/week (last 4 weeks)": "a {} kg/semana (últimas 4 semanas)", "BMI": "IMC",
    "below the healthy range": "por debajo del rango saludable", "in the healthy range": "en el rango saludable", "overweight range": "rango de sobrepeso", "obesity range": "rango de obesidad",
    "add your height": "añade tu altura", "to see it": "para verlo", "Waist": "Cintura", "+ add a measurement": "+ añadir una medida", "Go to body measurements": "Ir a las medidas corporales",
    "first measurement": "primera medida", "{} cm since {}": "{} cm desde el {}", "{} cm since {} · waist/height {}": "{} cm desde el {} · cintura/altura {}", "first measurement · waist/height {}": "primera medida · cintura/altura {}",
    "Weight over time (kg)": "Peso en el tiempo (kg)", "Reset zoom": "Quitar zoom", "All": "Todo", "1M": "1M", "3M": "3M",
    "7-day average": "Media de 7 días", "Goal forecast ": "Previsión", "One dot per day (morning)": "Un punto por día (mañana)",
    "Zoom:": "Zoom:", "drag across the chart or scroll the mouse wheel; once zoomed in, drag to move left and right (Shift+drag zooms again). Double-click to zoom out. Click a dot with a photo to open it.":
      "arrastra sobre el gráfico o usa la rueda del ratón; con zoom, arrastra para moverte (Mayús+arrastrar vuelve a hacer zoom). Doble clic para alejar. Clic en un punto con foto para abrirla.",
    "today": "hoy", "Goal {}": "Objetivo {}", "Weigh-in (filled = has photo)": "Pesada (relleno = con foto)", "Forecast to goal": "Previsión hasta el objetivo", "Goal": "Objetivo",
    "No weigh-ins yet": "Aún no hay pesadas", "No weigh-ins yet.": "Aún no hay pesadas.", "Line chart of weight in kilograms over time": "Gráfico de líneas del peso en kilos",
    "7-day average: {} kg": "Media de 7 días: {} kg",
    "Add a weigh-in": "Añadir una pesada", "Date": "Fecha", "Time": "Hora", "Weight (kg)": "Peso (kg)", "Note": "Nota", "optional": "opcional",
    "Scale photo (optional)": "Foto de la báscula (opcional)", "Click, drag a photo here, or paste one (Ctrl+V)": "Haz clic, arrastra una foto aquí o pégala (Ctrl+V)",
    "Save weigh-in": "Guardar pesada", "✨ Read weight from photo": "✨ Leer el peso de la foto", "remove": "quitar", "pasted image": "imagen pegada",
    "Reading the display…": "Leyendo la pantalla…", "Read {} kg (display: {}). Please check it before saving.": "Leído {} kg (pantalla: {}). Compruébalo antes de guardar.",
    "Weigh-in saved": "Pesada guardada", "Saved": "Guardado", "Deleted": "Borrado",
    "Import from your scale photos folder": "Importar desde tu carpeta de fotos de la báscula", "✨ Read all weights": "✨ Leer todos los pesos", "Check folder for new photos": "Buscar fotos nuevas en la carpeta",
    "Folder: {}": "Carpeta: {}", "Folder: (not set, see Settings)": "Carpeta: (sin elegir, mira Ajustes)", "Checking…": "Comprobando…",
    "No new photos. Everything in the folder is already imported.": "No hay fotos nuevas. Todo lo de la carpeta ya está importado.",
    "Add": "Añadir", "✨ Read": "✨ Leer", "Skip": "Saltar", "Reading…": "Leyendo…", "Read: {}. Check it, then Add.": "Leído: {}. Compruébalo y pulsa Añadir.",
    "Type the weight shown on the scale first, or click ✨ Read": "Escribe primero el peso de la báscula, o pulsa ✨ Leer", "Imported": "Importado",
    "History": "Historial", "{} weigh-ins · last {} kg on {}": "{} pesadas · última {} kg el {}", "1 weigh-in · last {} kg on {}": "1 pesada · última {} kg el {}", "no weigh-ins yet": "aún no hay pesadas",
    "Change": "Cambio", "Photo": "Foto", "Edit": "Editar", "Delete": "Borrar", "Cancel": "Cancelar", "Show all {}": "Mostrar las {}", "Show all": "Mostrar todo", "Scale photo": "Foto de la báscula",
    "Starting weight": "Peso inicial",

    // ---------- Body ----------
    "Body measurements": "Medidas corporales",
    "Near your goal, the scale moves slowly but your waist keeps shrinking. Measure every week or two, the same way each time.": "Cerca del objetivo la báscula se mueve despacio, pero la cintura sigue bajando. Mídete cada una o dos semanas, siempre igual.",
    "📏 How to measure": "📏 Cómo medirte", "Before you start": "Antes de empezar", "When:": "Cuándo:",
    "in the morning, after the bathroom, before eating or drinking. Same day of the week each time.": "por la mañana, después del baño, antes de comer o beber. Siempre el mismo día de la semana.",
    "Tape:": "Cinta:", "a soft tape measure that doesn't stretch (a tailor's tape). Not a metal one.": "una cinta métrica blanda que no se estire (de costura). No una metálica.",
    "Clothes:": "Ropa:", "on bare skin, or very thin underwear. Thick clothes add 1–2 cm.": "sobre la piel, o con ropa interior muy fina. La ropa gruesa añade 1–2 cm.",
    "Stand:": "Postura:", "straight and relaxed, feet together, weight on both feet, arms by your sides. Look straight ahead, not down.": "recto y relajado, pies juntos, el peso en los dos pies, brazos a los lados. Mira al frente, no hacia abajo.",
    "Breathe:": "Respira:", "breathe out normally and read the tape at the end of the breath. Don't suck your belly in or push it out.": "suelta el aire con normalidad y lee la cinta al final. No metas ni saques la barriga.",
    "Where": "Dónde", "Waist:": "Cintura:",
    "straight around your body at the level of your belly button. (Another common spot is halfway between your lowest rib and the top of your hip bone. Either is fine; just always use the same one.)":
      "alrededor del cuerpo a la altura del ombligo. (Otro sitio habitual es a medio camino entre la última costilla y la cadera. Cualquiera vale; usa siempre el mismo.)",
    "Hips:": "Caderas:", "around the widest part of your bottom, with your feet together.": "por la parte más ancha del trasero, con los pies juntos.",
    "Chest:": "Pecho:", "around the fullest part of your chest, under your armpits, with your arms down.": "por la parte más ancha del pecho, bajo las axilas, con los brazos bajados.",
    "Get the same number every time": "Para que salga igual cada vez", "Keep the tape": "Mantén la cinta", "level": "nivelada", "all the way round: check in a mirror that it isn't lower at the back.": "en toda la vuelta: mira en un espejo que no quede más baja por detrás.",
    "The tape should lie": "La cinta debe quedar", "flat and snug": "plana y ajustada", "on the skin without pressing in.": "sobre la piel, sin apretar.",
    "Measure": "Medir", "twice": "dos veces", ". If the two differ by more than 0.5 cm, measure again and use the average.": ". Si las dos difieren más de 0,5 cm, vuelve a medir y usa la media.",
    "Changes under 0.5 cm are normal day-to-day noise. Look at the trend over several weeks.": "Cambios de menos de 0,5 cm son ruido normal del día a día. Fíjate en la tendencia de varias semanas.",
    "Where to put the tape: chest under the armpits, waist just above the belly button, hips at the widest part": "Dónde poner la cinta: pecho bajo las axilas, cintura justo encima del ombligo, caderas en la parte más ancha",
    "Click to enlarge": "Clic para ampliar",
    "Waist (cm)": "Cintura (cm)", "Hips (cm)": "Caderas (cm)", "Chest (cm)": "Pecho (cm)", "Save": "Guardar", "Update": "Actualizar", "Hips": "Caderas", "Chest": "Pecho",
    "No measurements yet.": "Aún no hay medidas.", "Measurement saved": "Medida guardada", "Waist measurement over time": "Medida de cintura en el tiempo",
    "Progress photos": "Fotos de progreso", "Front": "Frente", "Side": "Perfil", "Back": "Espalda",
    "The mirror shows changes the scale misses. Take one every 2–4 weeks: same place, same light, same clothes, phone at chest height. Photos stay on this PC.":
      "El espejo muestra cambios que la báscula no ve. Haz una cada 2–4 semanas: mismo sitio, misma luz, misma ropa, el móvil a la altura del pecho. Las fotos se quedan en este PC.",
    "Pose": "Postura", "Choose photo…": "Elegir foto…", "or drag photos onto this card": "o arrastra fotos a esta tarjeta",
    "Click a photo to put it on the": "Haz clic en una foto para ponerla a la", "left": "izquierda", "; Shift+click (or right-click) for the": "; Mayús+clic (o clic derecho) para la", "right": "derecha",
    "Add another front photo later to compare.": "Añade otra foto de frente más adelante para comparar.", "Add another side photo later to compare.": "Añade otra foto de perfil más adelante para comparar.", "Add another back photo later to compare.": "Añade otra foto de espalda más adelante para comparar.",
    "No front photos yet. Add your first one above; in a few weeks you can compare.": "Aún no hay fotos de frente. Añade la primera arriba; en unas semanas podrás comparar.",
    "No side photos yet. Add your first one above; in a few weeks you can compare.": "Aún no hay fotos de perfil. Añade la primera arriba; en unas semanas podrás comparar.",
    "No back photos yet. Add your first one above; in a few weeks you can compare.": "Aún no hay fotos de espalda. Añade la primera arriba; en unas semanas podrás comparar.",
    "Delete this photo": "Borrar esta foto", "Photo added": "Foto añadida", "{} photos added": "{} fotos añadidas",
    "{} weeks apart": "{} semanas de diferencia", "{} days apart": "{} días de diferencia", "{} weeks apart:": "{} semanas de diferencia:", "{} days apart:": "{} días de diferencia:",
    " · waist {} cm": " · cintura {} cm",

    // ---------- Activity ----------
    "Last logged day": "Último día registrado", "steps on {}": "pasos el {}", "Last 7 days": "Últimos 7 días", "average steps per day": "media de pasos al día",
    "This week at goal": "Esta semana en el objetivo", "days with {}+ steps": "días con {}+ pasos", "Best day": "Mejor día", "Water, last 7 days": "Agua, últimos 7 días",
    "glasses a day (goal {})": "vasos al día (objetivo {})", "Steps per day": "Pasos al día", "2W": "2S",
    "Dashed green line: your goal of {} steps. Hover a bar for that day's details.": "Línea verde discontinua: tu objetivo de {} pasos. Pasa el ratón por una barra para ver ese día.",
    "No steps logged yet": "Aún no hay pasos", "Bar chart of steps per day": "Gráfico de barras de pasos al día", "Nothing logged": "Nada registrado",
    "{} steps": "{} pasos", "incl. {} on the treadmill": "incl. {} en la cinta", "{} min walking": "{} min andando", "{} glasses of water": "{} vasos de agua",
    "Log a day": "Apuntar un día", "⇪ Import from Samsung Health…": "⇪ Importar de Samsung Health…", "Choose the folder you exported from Samsung Health": "Elige la carpeta que exportaste de Samsung Health",
    "Steps": "Pasos", "Walking (min)": "Paseo (min)", "Water (glasses)": "Agua (vasos)", "Save day": "Guardar día", "Update day": "Actualizar día", "Cancel edit": "Cancelar edición",
    "Saving a date that's already logged replaces that day.": "Guardar una fecha ya registrada sustituye ese día.", "Day saved": "Día guardado",
    "Week by week": "Semana a semana", "Week of": "Semana del", "Total steps": "Pasos totales", "Avg steps/day": "Media pasos/día", "Walking (min) ": "Paseo (min)",
    "Days at goal": "Días en objetivo", "Days {}+": "Días {}+", "Avg water": "Media agua", "Daily log": "Registro diario", "Water": "Agua", "Goal reached": "Objetivo cumplido",
    "{} weeks · this week {} steps": "{} semanas · esta semana {} pasos", "1 week · this week {} steps": "1 semana · esta semana {} pasos",
    "{} days · last {}": "{} días · último {}", "1 day · last {}": "1 día · último {}", "Nothing logged yet.": "Aún no hay nada registrado.",
    "from the treadmill": "de la cinta", "incl. {} treadmill": "incl. {} de cinta",
    "No Samsung Health step file in that folder. Choose the folder named samsunghealth_… that the export made.": "No hay archivo de pasos de Samsung Health en esa carpeta. Elige la carpeta samsunghealth_… que creó la exportación.",
    "No steps found in that export.": "No hay pasos en esa exportación.", "{} days imported": "{} días importados", "{} days imported, height set": "{} días importados, altura guardada",

    // ---------- start a route again, watch the walk again ----------
    "🔁 Watch again": "🔁 Verlo otra vez", "See the walker walk again": "Ver otra vez cómo camina", "↺ Walk it again": "↺ Hacerla otra vez",
    "Start this route again from 0": "Empezar esta ruta otra vez desde 0",
    "Start {} again from the beginning? Its km go back to 0; the badges you've earned stay.": "¿Empezar {} otra vez desde el principio? Sus km vuelven a 0; los logros que has ganado se quedan.",
    "↺ {} starts again from 0. Off you go!": "↺ {} empieza otra vez desde 0. ¡A caminar!",
    "❓ Help": "❓ Ayuda", "How to use the app": "Cómo usar la app",
    // ---------- other exercise ----------
    "Squats": "Sentadillas", "Push-ups": "Flexiones", "Abs (crunches)": "Abdominales", "Lunges": "Zancadas", "Plank": "Plancha", "Rowing machine": "Máquina de remo",
    "Exercise bike": "Bicicleta estática", "Other": "Otro", "Exercise": "Ejercicio", "Yoga, swimming, dumbbells…": "Yoga, natación, mancuernas…", "Sets": "Series",
    "Reps each": "Repeticiones por serie", "Reps": "Repeticiones", "Seconds each": "Segundos por serie", "Metres": "Metros", "Km": "Km", "filled in like last time": "rellenado como la última vez",
    "💪 Other exercise": "💪 Otro ejercicio",
    "Legs and bottom": "Piernas y glúteos", "Chest and arms (on your knees is fine)": "Pecho y brazos (de rodillas también vale)",
    "Lying down, knees bent": "Tumbado, con las rodillas dobladas", "One foot forward, bend both knees": "Un pie delante, dobla las dos rodillas",
    "On your forearms, body straight": "Sobre los antebrazos, el cuerpo recto", "Minutes and metres": "Minutos y metros", "Minutes and km": "Minutos y km",
    "Yoga, swimming, anything": "Yoga, natación, lo que sea", "Not done yet": "Aún no lo has hecho", "Yesterday": "Ayer", "Log something else": "Apuntar otra cosa",
    "Routine": "Tabla", "Routine · ✓ Done today": "Tabla · ✓ Hecha hoy", "{} exercises, about {} min": "{} ejercicios, unos {} min",
    "No exercises in your routine": "Tu tabla no tiene ejercicios", "Well done! You can do it again, or just one exercise.": "¡Bien hecho! Puedes repetirla, o hacer solo un ejercicio.",
    "Click one to do just that one.": "Pulsa uno para hacer solo ese.", "▶ Start the routine": "▶ Empezar la tabla", "▶ Do it again": "▶ Repetirla", "✏️ Change it": "✏️ Cambiarla",
    "Your routine": "Tu tabla", "Choose the exercises": "Elige los ejercicios", "Tick the ones you want. Plank is in seconds.": "Marca los que quieras. La plancha va en segundos.",
    "Seconds": "Segundos", "Tick at least one exercise": "Marca al menos un ejercicio", "Routine saved ✓": "Tabla guardada ✓", "▶ Routine": "▶ Tabla",
    "Exercise {} of {}": "Ejercicio {} de {}", "Say each step out loud": "Decir cada paso en voz alta", "End and save what's done": "Terminar y guardar lo hecho",
    "Get ready": "Prepárate", "Rest · next up": "Descanso · ahora viene", "Rest": "Descanso", "Next up": "Ahora viene", "Set {} of {}": "Serie {} de {}",
    "{} seconds": "{} segundos", "{} reps": "{} repeticiones", "Hold it, breathe calmly": "Aguanta, respira tranquilo", "Follow the figure's pace": "Sigue el ritmo del muñeco",
    "✓ Done": "✓ Hecho", "⏭ Skip the rest": "⏭ Saltar el descanso", "Skip this set": "Saltar esta serie",
    "Ended": "Terminado", "Routine done!": "¡Tabla hecha!", "🎉 Well done!": "🎉 ¡Bien hecho!", "💪 Good effort": "💪 Buen esfuerzo",
    "Nothing saved": "No se ha guardado nada", "Maybe later 🙂": "Quizá luego 🙂", "💪 Saved: {} exercises": "💪 Guardado: {} ejercicios", "{}-day streak": "racha de {} días", "{} sessions this week": "{} sesiones esta semana", "Nothing this week yet": "Nada esta semana todavía",
    "Choose an exercise": "Elige un ejercicio", "Pick one to log it: it remembers what you did last time.": "Elige uno para apuntarlo: recuerda lo que hiciste la última vez.",
    "Today:": "Hoy:", "All sessions ({})": "Todas las sesiones ({})", "Delete this session?": "¿Borrar esta sesión?", "Add the minutes or the reps": "Añade los minutos o las repeticiones",
    "💪 Saved! {} days in a row 🔥": "💪 ¡Guardado! {} días seguidos 🔥", "💪 Saved: {}": "💪 Guardado: {}", "Exercise today": "Ejercicio de hoy", "session": "sesión", "sessions": "sesiones",
    "Squats, push-ups, abs, rowing…": "Sentadillas, flexiones, abdominales, remo…", "+ Log": "+ Apuntar", "reps": "repeticiones", "best": "mejor",
    "unknown exercise": "ejercicio desconocido", "a number is out of range": "un número está fuera de rango", "give the exercise a name": "ponle un nombre al ejercicio", "enter what you did": "escribe lo que hiciste",
    "Let's move": "¡A moverse!", "Log your first session of other exercise": "Apunta tu primera sesión de otro ejercicio", "100 squats": "100 sentadillas", "Do 100 squats in all": "Haz 100 sentadillas en total",
    "1,000 squats": "1.000 sentadillas", "Do 1,000 squats in all": "Haz 1.000 sentadillas en total", "100 push-ups": "100 flexiones", "Do 100 push-ups in all": "Haz 100 flexiones en total",
    "1,000 push-ups": "1.000 flexiones", "Do 1,000 push-ups in all": "Haz 1.000 flexiones en total", "Iron core": "Abdomen de hierro", "Do 500 crunches in all": "Haz 500 abdominales en total",
    "One-minute plank": "Plancha de un minuto", "Hold a plank for a minute": "Aguanta una plancha un minuto", "Three-minute plank": "Plancha de tres minutos", "Hold a plank for three minutes": "Aguanta una plancha tres minutos",
    "5 km rowed": "5 km remados", "Row 5 km in all on the rowing machine": "Rema 5 km en total en la máquina de remo", "Rowed a marathon": "Un maratón remando", "Row 42.2 km in all on the rowing machine": "Rema 42,2 km en total en la máquina de remo",
    "100 km on the bike": "100 km en bici", "Ride 100 km in all on the exercise bike": "Pedalea 100 km en total en la bicicleta estática", "Workout week": "Semana de entreno", "Exercise 7 days in a row": "Haz ejercicio 7 días seguidos",
    "30 workout days": "30 días de entreno", "Exercise on 30 different days": "Haz ejercicio 30 días distintos",

    // ---------- elevation, postcards, progress card ----------
    "Elevation": "Desnivel", "Elevation profile": "Perfil de desnivel", "{} m climbed of {} m": "{} m subidos de {} m", "{} m down in all": "{} m de bajada en total",
    "highest point {} m": "punto más alto {} m", "{} m": "{} m",
    "Postcard": "Postal", "On the way": "De camino", "Postcard at {} km": "Postal en el km {}", "Previous": "Anterior", "Next": "Siguiente", "No story found for this place yet. You were here!": "Aún no hay historia para este lugar. ¡Pero has estado aquí!",
    "No internet: the postcard comes when you're back online.": "Sin internet: la postal llegará cuando vuelvas a estar conectado.", "Read more on Wikipedia": "Leer más en Wikipedia",
    "Text and photo: Wikipedia (CC BY-SA)": "Texto y foto: Wikipedia (CC BY-SA)",
    "A postcard from each stop you've reached": "Una postal de cada parada a la que has llegado", "Postcards ({})": "Postales ({})",
    "A picture of your progress to send": "Una imagen de tu progreso para enviar", "📸 Share": "📸 Compartir", "📸 Progress card": "📸 Tarjeta de progreso", "Progress card": "Tarjeta de progreso",
    "Show the kilos I've lost": "Mostrar los kilos que he perdido", "📋 Copy for WhatsApp": "📋 Copiar para WhatsApp", "💾 Save as a picture…": "💾 Guardar como imagen…", "Save as a picture…": "Guardar como imagen…",
    "Copy, then paste it into a WhatsApp chat with Ctrl+V.": "Cópiala y pégala en un chat de WhatsApp con Ctrl+V.", "Picture copied: paste it into WhatsApp with Ctrl+V": "Imagen copiada: pégala en WhatsApp con Ctrl+V",
    "Picture saved": "Imagen guardada", "{}'s progress": "El progreso de {}", "My progress": "Mi progreso", "next: {}": "siguiente: {}", "steps this week": "pasos esta semana",
    "on routes": "en rutas", "badges": "logros", "since the start": "desde el principio", "postcards": "postales",
    "First postcard": "Primera postal", "Reach a stop on a route and get its postcard": "Llega a una parada de una ruta y consigue su postal",
    "Postcard collector": "Coleccionista de postales", "Collect 10 postcards from route stops": "Consigue 10 postales de paradas de rutas",
    "Globetrotter": "Trotamundos", "Collect 50 postcards from route stops": "Consigue 50 postales de paradas de rutas",
    "First hill": "Primera cuesta", "Climb 100 m on your routes": "Sube 100 m en tus rutas", "Mountain goat": "Cabra montesa", "Climb 1,000 m on your routes": "Sube 1.000 m en tus rutas",
    "As high as the Mulhacén": "Tan alto como el Mulhacén", "Climb 3,479 m on your routes, the height of the Mulhacén": "Sube 3.479 m en tus rutas, la altura del Mulhacén",
    "Everest": "Everest", "Climb 8,849 m on your routes, the height of Everest": "Sube 8.849 m en tus rutas, la altura del Everest",
    // ---------- walk together (co-op) ----------
    "❓ How does it work?": "❓ ¿Cómo funciona?", "Your walker": "Tu caminante", "How you look on your route, and on the routes of the people you walk with.": "Cómo te ves en tu ruta, y en las rutas de quienes caminan contigo.",
    "You can cheer again in a few minutes": "Podrás animar otra vez en unos minutos",
    "Your friend": "Tu compañero", "steps": "pasos", "incl.": "incl.", "treadmill": "cinta", "Loading…": "Cargando…", "This day already has {} steps. Add another {} (OK), or keep the day as it is (Cancel)?": "Este día ya tiene {} pasos. ¿Sumar otros {} (Aceptar) o dejar el día como está (Cancelar)?", "Their app sends only today and the week, not every day yet.": "Su app solo manda hoy y la semana, aún no cada día.", "just now": "ahora mismo", "{} min ago": "hace {} min", "{} h ago": "hace {} h", "{} days ago": "hace {} días",
    "👫 {} is walking with you now!": "👫 ¡{} ya camina contigo!", "👏 {} cheered for you!": "👏 ¡{} te ha animado!", "🏅 {} finished {}!": "🏅 ¡{} ha terminado {}!",
    "📍 {} reached {}!": "📍 ¡{} ha llegado a {}!", "🏆 {} earned a badge: {}": "🏆 {} ha ganado un logro: {}",
    "👫 Walking together": "👫 Caminando juntos", "Together: {} km on routes": "Juntos: {} km en rutas", "the same route as you": "la misma ruta que tú",
    "{} steps today": "{} pasos hoy", "No steps logged today yet": "Hoy aún no hay pasos", "{} this week": "{} esta semana", "👏 Cheer": "👏 Animar", "Send a cheer": "Enviar ánimos",
    "{} is right next to you!": "¡{} está justo a tu lado!", "{} is {} km ahead. Catch up!": "{} va {} km por delante. ¡Alcánzale!",
    "You're {} km ahead of {}.": "Vas {} km por delante de {}.", "{} is on {}: {} of {} km.": "{} está en {}: {} de {} km.",
    "👫 Walk together": "👫 Caminar juntos",
    "Share your walking with family or friends: their walker shows on your route and yours on theirs, and you can cheer each other on. Only your first name, route, km, steps and badges are shared, and what you switch on below. Never your progress photos; weight and waist only if you switch them on.":
      "Comparte tus paseos con familia o amigos: su caminante aparece en tu ruta y el tuyo en la suya, y podéis animaros. Solo se comparten tu nombre, ruta, km, pasos y logros, y lo que actives abajo. Nunca tus fotos de progreso; peso y cintura solo si los activas.",
    "Put your name in “You” above first, so the others know who you are.": "Primero pon tu nombre en “Tú”, arriba, para que los demás sepan quién eres.",
    "🌐 Online (automatic)": "🌐 Por internet (automático)", "Family code:": "Código de familia:", "📋 Copy": "📋 Copiar",
    "Send this code to the others (on WhatsApp, for example): they paste it here under Join. While the app is open, your progress is shared by itself.":
      "Envía este código a los demás (por WhatsApp, por ejemplo): lo pegan aquí, en Unirme. Mientras la app esté abierta, tu progreso se comparte solo.",
    "Shared {}": "Compartido {}", "Leave the family": "Salir de la familia", "Start a family": "Crear una familia", "or": "o", "Paste a family code": "Pega un código de familia", "Join": "Unirme",
    "One of you starts a family and sends the code; the others join with it.": "Uno de vosotros crea una familia y envía el código; los demás se unen con él.",
    "Paste the family code someone sent you.": "Pega el código de familia que te han enviado.",
    "📁 Shared folder (Google Drive, OneDrive…)": "📁 Carpeta compartida (Google Drive, OneDrive…)", "Change folder…": "Cambiar carpeta…", "Stop using the folder": "Dejar de usar la carpeta",
    "Choose the shared folder…": "Elegir la carpeta compartida…",
    "In Google Drive, make a folder and share it with the other person; each of you picks it here (with Google Drive for desktop it's on drive G:, under My Drive; a folder shared with you needs “Add shortcut to Drive” first).":
      "En Google Drive, crea una carpeta y compártela con la otra persona; cada uno la elige aquí (con Google Drive para ordenador está en la unidad G:, en Mi unidad; a una carpeta que te han compartido primero hay que darle “Añadir acceso directo a Drive”).",
    "💬 By WhatsApp": "💬 Por WhatsApp", "📤 Send my progress": "📤 Enviar mi progreso", "📥 Open a progress file…": "📥 Abrir un archivo de progreso…",
    "“Send my progress” saves a small file and copies it: paste it into a WhatsApp chat with Ctrl+V. When you get one, save it and open it here, or drag it onto this window.":
      "“Enviar mi progreso” guarda un archivo pequeño y lo copia: pégalo en un chat de WhatsApp con Ctrl+V. Cuando recibas uno, guárdalo y ábrelo aquí, o arrástralo a esta ventana.",
    "People you walk with": "Con quién caminas", "online": "por internet", "shared folder": "carpeta compartida", "file": "archivo", "updated {}": "actualizado {}", "Remove": "Quitar",
    "Family started! Copy the code and send it to the others.": "¡Familia creada! Copia el código y envíalo a los demás.", "Paste the family code first": "Primero pega el código de familia",
    "Joined! {} more in the family.": "¡Te has unido! Hay {} más en la familia.", "Joined! Nobody else has shared yet.": "¡Te has unido! Nadie más ha compartido todavía.",
    "Code copied: paste it into WhatsApp": "Código copiado: pégalo en WhatsApp",
    "Leave the family? The others won't see your progress any more.": "¿Salir de la familia? Los demás ya no verán tu progreso.",
    "Remove this person? They come back if they share again.": "¿Quitar a esta persona? Volverá si comparte de nuevo.",
    "Progress file copied: paste it into a WhatsApp chat with Ctrl+V": "Archivo de progreso copiado: pégalo en un chat de WhatsApp con Ctrl+V",
    "Progress file saved: its folder is open": "Archivo de progreso guardado: su carpeta está abierta", "Progress of {} added": "Añadido el progreso de {}",
    "You already had that progress (or a newer one)": "Ya tenías ese progreso (o uno más nuevo)", "👏 Cheer sent to {}!": "👏 ¡Ánimos enviados a {}!",
    "👏 Cheer saved: it goes with your next progress file to {}": "👏 Ánimos guardados: van con tu próximo archivo de progreso para {}",
    "Send my progress": "Enviar mi progreso", "Open a progress file": "Abrir un archivo de progreso",
    "The online service isn't set up yet.": "El servicio por internet aún no está preparado.", "That family code doesn't look right.": "Ese código de familia no parece correcto.",
    "That isn't a Weight Tracker progress file.": "Eso no es un archivo de progreso de Weight Tracker.",
    "Together": "Juntos", "Walking buddies": "Compañeros de camino", "Walk together with someone: Settings → Walk together": "Camina junto a alguien: Ajustes → Caminar juntos",
    "Cheerleader": "Animador", "Cheer for someone you walk with": "Anima a alguien con quien caminas", "Fan club": "Club de fans", "Get a cheer from someone you walk with": "Recibe ánimos de alguien con quien caminas",
    "Number one fan": "Fan número uno", "Send 25 cheers": "Envía ánimos 25 veces", "Team 100": "Equipo 100", "Walk 100 km on routes, all of you together": "Caminad 100 km en rutas, entre todos",
    "Team 500": "Equipo 500", "Walk 500 km on routes, all of you together": "Caminad 500 km en rutas, entre todos",

    // ---------- route and treadmill ----------
    // the walker's speech bubble
    "Every step counts. Keep going!": "Cada paso cuenta. ¡Sigue así!", "Slow and steady wins the race.": "Paso a paso se llega lejos.",
    "You're doing great. One more walk today?": "Lo estás haciendo genial. ¿Otro paseo hoy?", "Small steps every day make big changes.": "Pequeños pasos cada día hacen grandes cambios.",
    "The hardest step is the first one out the door.": "El paso más difícil es el primero al salir de casa.", "Your future self will thank you.": "Tu yo del futuro te lo agradecerá.",
    "A walk a day keeps the kilos away!": "¡Un paseo al día y los kilos se van!", "Don't stop now, the view is better up ahead.": "No pares ahora, la vista es mejor más adelante.",
    "Progress, not perfection.": "Progreso, no perfección.", "Glad to see you here today.": "Me alegra verte por aquí hoy.",
    "Drink some water and let's walk!": "¡Bebe agua y a caminar!", "Rain or shine, we keep walking.": "Llueva o haga sol, seguimos caminando.",
    "You finished {}! Pick your next route.": "¡Has terminado {}! Elige tu próxima ruta.", "{} km to {}: about {} steps.": "{} km hasta {}: unos {} pasos.",
    "{} km to {}. Let's go!": "{} km hasta {}. ¡Vamos!", "{} km left to {}.": "Quedan {} km hasta {}.",
    "Step goal done today: {} steps! 🎉": "¡Objetivo de pasos cumplido hoy: {} pasos! 🎉", "{} steps to go today.": "Faltan {} pasos hoy.",
    "Next badge: {} ({} / {}).": "Próximo logro: {} ({} / {}).", "Next badge: {}.": "Próximo logro: {}.", "Click me for another one": "Haz clic para otro mensaje",
    "🗺️ Your route": "🗺️ Tu ruta", "👟 All my steps": "👟 Todos mis pasos", "🚶 Treadmill km": "🚶 Km de cinta", "🚶 Only the treadmill": "🚶 Solo la cinta",
    "Every step counts: Log a day, the phone import (and the treadmill, if its steps are added)": "Cuentan todos los pasos: Apuntar un día, lo importado del móvil (y la cinta, si sumas sus pasos)",
    "Only treadmill sessions move you; steps from Log a day don't count here": "Solo te hacen avanzar las sesiones de cinta; los pasos de Apuntar un día no cuentan aquí", "What moves you along the route": "Qué te hace avanzar en la ruta",
    "from {} to {} · {} of {} km": "de {} a {} · {} de {} km", "Next:": "Siguiente:", "in {} km": "a {} km", "Pick your next route": "Elige tu próxima ruta", "Choose another route": "Elegir otra ruta",
    "Virtual walk: {}, {} of {} km": "Paseo virtual: {}, {} de {} km", "start": "salida", "{} km": "{} km",
    "Every km on the treadmill moves you along.": "Cada km en la cinta te hace avanzar.",
    "Click the route's name to choose another: each one keeps its own progress, so you can come back and carry on.": "Haz clic en el nombre de la ruta para elegir otra: cada una guarda su progreso, así que puedes volver y seguir.",
    "Every km on the treadmill moves you along. Click the route's name to choose another: each one keeps its own progress, so you can come back and carry on.": "Cada km en la cinta te hace avanzar. Haz clic en el nombre de la ruta para elegir otra: cada una guarda su progreso, así que puedes volver y seguir.",
    "Your daily steps move you along ({} cm a step, from your height): about {} steps a km. Steps count on the route you had chosen that day. Click the route's name to choose another: each one keeps its own progress, so you can come back and carry on.":
      "Tus pasos diarios te hacen avanzar ({} cm por paso, según tu altura): unos {} pasos por km. Los pasos cuentan en la ruta que tenías elegida ese día. Haz clic en el nombre de la ruta para elegir otra: cada una guarda su progreso, así que puedes volver y seguir.",
    "Your daily steps move you along ({} cm a step): about {} steps a km. Steps count on the route you had chosen that day. Click the route's name to choose another: each one keeps its own progress, so you can come back and carry on.":
      "Tus pasos diarios te hacen avanzar ({} cm por paso): unos {} pasos por km. Los pasos cuentan en la ruta que tenías elegida ese día. Haz clic en el nombre de la ruta para elegir otra: cada una guarda su progreso, así que puedes volver y seguir.",
    "Near you: Lanjarón and the Alpujarra": "Cerca de ti: Lanjarón y la Alpujarra", "Caminos de Santiago": "Caminos de Santiago",
    "Lanjarón to Granada": "De Lanjarón a Granada", "Lanjarón to the sea": "De Lanjarón al mar", "Up the Mulhacén": "Subida al Mulhacén",
    "Not started": "Sin empezar", "Walking now · Not started": "Andando ahora · Sin empezar", "Walking now · {}": "Andando ahora · {}", "Walking now": "Andando ahora", "Done 🏅": "Hecha 🏅",
    "{} of {} km done": "{} de {} km hechos", "{} → {} · {} km": "{} → {} · {} km",
    "Distances are about right, measured along the walking route between towns.": "Las distancias son aproximadas, medidas por el camino entre pueblos.",
    "🏅 You finished {}! Choose your next route.": "🏅 ¡Has terminado {}! Elige tu próxima ruta.", "📍 You reached {} on {}!": "📍 ¡Has llegado a {} en {}!",
    "🚶 Treadmill": "🚶 Cinta", "▶ Start walking": "▶ Empezar a andar", "+ Log a session": "+ Apuntar una sesión", "All sessions": "Todas las sesiones",
    "km/h": "km/h", "Incline": "Inclinación", "kcal": "kcal", "Add treadmill steps to my daily steps": "Sumar los pasos de la cinta a mis pasos diarios",
    "Turn on if no phone app counts your steps. Without a step count on the display, steps are worked out from the distance and your height.": "Actívalo si ninguna app del móvil cuenta tus pasos. Si la pantalla no muestra pasos, se calculan con la distancia y tu altura.",
    "I don't use a treadmill: hide this": "No uso cinta: ocultar esto", "This week": "Esta semana", "/ {} km": "/ {} km", "{} sessions": "{} sesiones", "1 session": "1 sesión", "0 sessions": "0 sesiones",
    "{} sessions · goal reached 🎉": "{} sesiones · objetivo cumplido 🎉", "Streak": "Racha", "days": "días", "day": "día", "in a row, keep it going": "seguidos, ¡sigue así!", "walk today to start one": "anda hoy para empezar una",
    "All together": "En total", "{} h {} min on the treadmill": "{} h {} min en la cinta", "Average speed": "Velocidad media", "last 5 sessions": "últimas 5 sesiones",
    "▲ {} faster than before": "▲ {} más rápido que antes", "▼ {} slower than before": "▼ {} más lento que antes",
    "No sessions yet. Press": "Aún no hay sesiones. Pulsa", "when you step on, or log one from the display afterwards.": "al subirte, o apunta una desde la pantalla después.", "No sessions yet.": "Aún no hay sesiones.",
    "Minutes walked": "Minutos andados", "Average speed (right axis)": "Velocidad media (eje derecho)", "Session goal ({} min)": "Objetivo de sesión ({} min)",
    "Log a treadmill session": "Apuntar una sesión de cinta", "Edit treadmill session": "Editar sesión de cinta",
    "📷 Photo of the treadmill display: click, drag one here, or paste (Ctrl+V). ✨ Claude reads the numbers.": "📷 Foto de la pantalla de la cinta: haz clic, arrástrala aquí o pégala (Ctrl+V). ✨ Claude lee los números.",
    "Start": "Inicio", "Minutes": "Minutos", "Distance (km)": "Distancia (km)", "Avg speed (km/h)": "Vel. media (km/h)", "Heart rate": "Pulso", "auto": "auto", "bpm": "ppm",
    "Treadmill steps aren't added to your daily steps: your phone or Samsung Health may already count them.": "Los pasos de la cinta no se suman a tus pasos diarios: puede que el móvil o Samsung Health ya los cuenten.",
    "Save session": "Guardar sesión", "Session saved": "Sesión guardada", "Session updated": "Sesión actualizada", "Session deleted": "Sesión borrada",
    "Delete the treadmill session from {} ({} km)?": "¿Borrar la sesión de cinta del {} ({} km)?",
    "Reading photos works in the desktop app. Type the numbers.": "Leer fotos solo funciona en la app de escritorio. Escribe los números.",
    "✨ Reading the display…": "✨ Leyendo la pantalla…", "Read: {}. Check the numbers, then save.": "Leído: {}. Revisa los números y guarda.",
    "Treadmill session": "Sesión de cinta", "▶ Walking": "▶ Andando", "Speed": "Velocidad", "Set the same speed here as on the treadmill, so the distance comes out right.": "Pon aquí la misma velocidad que en la cinta para que la distancia salga bien.",
    "goal {} min": "objetivo {} min", "kcal (about)": "kcal (aprox.)", "{} km to {} on {}": "{} km hasta {} en {}", "▶ Start": "▶ Empezar", "■ Finish": "■ Terminar", "⏸ Pause": "⏸ Pausa", "▶ Go on": "▶ Seguir",
    "Slower": "Más despacio", "Faster": "Más rápido", "Less incline": "Menos inclinación", "More incline": "Más inclinación", "goal reached ✓": "objetivo cumplido ✓",
    "That was under 30 seconds, so nothing was saved": "Han sido menos de 30 segundos, así que no se ha guardado nada", "Stop this walk without saving it?": "¿Parar este paseo sin guardarlo?",
    "Animations are turned off in Windows": "Las animaciones están desactivadas en Windows", ", so the walker, the route and the confetti stand still. Turn them on in Windows:": ", así que el caminante, la ruta y el confeti no se mueven. Actívalas en Windows:",
    "Settings → Accessibility → Visual effects → Animation effects": "Configuración → Accesibilidad → Efectos visuales → Efectos de animación", ". Or show them only in this app.": ". O muéstralas solo en esta app.",
    "Open Windows settings": "Abrir la configuración de Windows", "Show animations in this app": "Mostrar animaciones en esta app", "Not now": "Ahora no",
    "Animations on ✓ (you can change it in Settings)": "Animaciones activadas ✓ (puedes cambiarlo en Ajustes)", "Treadmill hidden. Turn it back on in Settings → Walking": "Cinta oculta. Vuelve a activarla en Ajustes → Andar",
    "{}: {} min, {} km, {} km/h": "{}: {} min, {} km, {} km/h",
    "Share this route (save it as a GPX file)": "Compartir esta ruta (guardarla como archivo GPX)", "Share this route": "Compartir esta ruta", "Share the route": "Compartir la ruta",
    "📋 {}.gpx is copied: paste it (Ctrl+V) into WhatsApp or an email. It opens with 📂 Import GPX in Create a route.": "📋 {}.gpx está copiada: pégala (Ctrl+V) en WhatsApp o en un correo. Se abre con 📂 Importar GPX en Crear una ruta.",
    "Sharing works in the desktop app": "Compartir funciona en la app de escritorio",
    "Saved {}.gpx. Send it by WhatsApp or email; it opens with 📂 Import GPX in Create a route.": "Guardada {}.gpx. Mándala por WhatsApp o correo; se abre con 📂 Importar GPX en Crear una ruta.",
    "For a day that's already logged, what you type replaces it and empty boxes keep what it had. Only minutes? The steps are worked out from them.": "Si el día ya tiene datos, lo que escribas los sustituye y las casillas vacías conservan lo que tenía. ¿Solo minutos? Los pasos se calculan con ellos.",
    "Day saved: about {} steps from {} min walking": "Día guardado: unos {} pasos por {} min andando", "≈ {} steps": "≈ {} pasos",
    // ---------- people on this PC (people.js) ----------
    "(how you look on your route, and to the people you walk with)": "(cómo se te ve en tu ruta, y cómo te ven los que caminan contigo)",
    "Who's using the app": "Quién usa la app", "Me": "Yo", "No name yet": "Aún sin nombre", "＋ Add a person": "＋ Añadir una persona",
    "Each person has their own weight, steps, route and badges. Two or more walk together by themselves.": "Cada persona tiene su propio peso, pasos, ruta y logros. Dos o más caminan juntos solos.",
    "Take this person off this PC": "Quitar a esta persona de este PC", "Taken off this PC. Their data is kept in the people-removed folder.": "Quitada de este PC. Sus datos se guardan en la carpeta people-removed.",
    "on this PC": "en este PC",

    // ---------- weekly challenges (challenges.js) ----------
    "🎯 This week's challenges": "🎯 Retos de esta semana", "{} days left": "quedan {} días", "{} of {} done": "{} de {} hechos", "Last day!": "¡Último día!", "🌟 Perfect week!": "🌟 ¡Semana perfecta!",
    "New challenges every Monday, picked from what you did the weeks before.": "Retos nuevos cada lunes, elegidos según lo que hiciste las semanas anteriores.",
    "Reach {} steps on {} days": "Llega a {} pasos {} días", "Walk {} steps this week": "Camina {} pasos esta semana",
    "Beat your best day of last week: {} steps or more": "Supera tu mejor día de la semana pasada: {} pasos o más",
    "Reach {} steps 3 days in a row": "Llega a {} pasos 3 días seguidos", "Weigh yourself on {} days": "Pésate {} días",
    "Drink {} glasses of water on {} days": "Bebe {} vasos de agua {} días",
    "Try some other exercise once: squats, push-ups, a plank…": "Prueba otro ejercicio una vez: sentadillas, flexiones, una plancha…",
    "Do other exercise on {} days": "Haz otro ejercicio {} días", "{} treadmill sessions this week": "{} sesiones de cinta esta semana",
    "Challenge done!": "¡Reto conseguido!", "🌟 Perfect week: all three challenges done!": "🌟 Semana perfecta: ¡los tres retos conseguidos!",
    "Challenges": "Retos", "Challenge accepted": "Reto aceptado", "Finish a weekly challenge": "Completa un reto semanal",
    "Up for anything": "A por todas", "Finish 10 weekly challenges": "Completa 10 retos semanales",
    "Challenge machine": "Máquina de retos", "Finish 50 weekly challenges": "Completa 50 retos semanales",
    "Perfect week": "Semana perfecta", "Finish all three challenges of a week": "Completa los tres retos de una semana",
    "Four perfect weeks": "Cuatro semanas perfectas", "Finish all three challenges in 4 different weeks": "Completa los tres retos en 4 semanas distintas",
    "Unstoppable": "Imparable", "12 perfect weeks": "12 semanas perfectas",
    "Champion of the week": "Campeón de la semana", "Walk the most km of everyone you walk with in a week (Monday to Sunday)": "Camina más km que todos con los que caminas en una semana (de lunes a domingo)",
    "Five-time champion": "Cinco veces campeón", "Win the week's duel 5 times": "Gana el duelo de la semana 5 veces",

    // ---------- walk together: the duel and the family road ----------
    "Family road": "Camino en familia", "{} km to {}": "{} km hasta {}", "{} km to": "{} km hasta",
    "Everyone's km since you started walking together move this one walker.": "Los km de todos desde que caminan juntos mueven a este caminante.",
    "Together you reached {}!": "¡Juntos habéis llegado a {}!", "🏡 🎉 The family road is done! You start it again.": "🏡 🎉 ¡Camino en familia terminado! Empezáis otra vez.",
    "This week's duel": "Duelo de esta semana", "🥊 This week's duel": "🥊 Duelo de esta semana", "Last week's champion": "Campeón de la semana pasada",
    "🏡 Together you're {} km from {}!": "🏡 ¡Juntos estáis a {} km de {}!", "🥊 You're winning this week's duel!": "🥊 ¡Vas ganando el duelo de esta semana!",
    "🥊 {} is winning this week's duel. {} km to catch up!": "🥊 {} va ganando el duelo de esta semana. ¡{} km para alcanzarle!",
    "To the ferry": "Al ferry", "On the family road, reach Dover together (125 km)": "En el camino en familia, llegad juntos a Dover (125 km)",
    "Together in Paris": "Juntos en París", "On the family road, reach Paris together (455 km)": "En el camino en familia, llegad juntos a París (455 km)",
    "Together in Madrid": "Juntos en Madrid", "On the family road, reach Madrid together (1,765 km)": "En el camino en familia, llegad juntos a Madrid (1.765 km)",
    "London to Lanjarón": "De Londres a Lanjarón", "Walk the whole family road together (2,415 km)": "Recorred juntos todo el camino en familia (2.415 km)",

    // ---------- walk together: what each person shares of their day ----------
    "📋 What else you share": "📋 Qué más compartes", "💪 Today's exercise": "💪 El ejercicio de hoy", "📋 My routine (they can copy it)": "📋 Mi tabla (la pueden copiar)",
    "📊 Weekly stats (12 weeks)": "📊 Estadísticas semanales (12 semanas)", "🏆 My badges": "🏆 Mis logros", "⚖️ My weight (last 90 days)": "⚖️ Mi peso (últimos 90 días)",
    "All off at first. Whoever has your family code (or your progress file) can see what you switch on. Turn one off and it's gone from your next update.":
      "Todo empieza apagado. Quien tenga tu código de familia (o tu archivo de progreso) puede ver lo que actives. Si apagas algo, desaparece en tu siguiente envío.",
    "📋 What they share": "📋 Lo que comparte", "last week": "la semana pasada", "Latest badges": "Últimos logros", "Copy to my routine": "Copiar a mi tabla",
    "🔒 Their weight is shared encrypted: this version can't read it.": "🔒 Su peso va cifrado: esta versión no puede leerlo.",
    "Blood pressure": "Tensión", "Waist": "Cintura", "down {} cm since {}": "{} cm menos desde el {}", "up {} cm since {}": "{} cm más desde el {}", "Closest badge": "Logro más cerca",
    "🎯 How close I am to the badges I don't have yet": "🎯 Lo cerca que estoy de los logros que aún no tengo", "📏 My waist (last 90 days)": "📏 Mi cintura (últimos 90 días)",
    "🎯 On the way": "🎯 En camino", "📷 Use a photo…": "📷 Usar una foto…", "📷 Change the photo…": "📷 Cambiar la foto…", "Remove the photo": "Quitar la foto", "Choose a photo for this walker": "Elegir una foto para este caminante",
    "👥 Together, week by week": "👥 Juntos, semana a semana", "Backpack": "Mochila", "Your backpack": "Tu mochila", "Move": "Mover", "to": "a", "minutes": "minutos", "🎒 Move": "🎒 Mover", "↶ Undo": "↶ Deshacer", "Undone": "Deshecho",
    "Take km off one route and put them on another, or keep them in the backpack for later. Steps and minutes are turned into km.": "Quita km de una ruta y ponlos en otra, o guárdalos en la mochila para más adelante. Los pasos y los minutos se pasan a km.",
    "Move km from one route to another, or keep them in your backpack": "Mover km de una ruta a otra, o guardarlos en la mochila", "How many?": "¿Cuántos?", "Whose backpack": "De quién es la mochila", "❤️ Health": "❤️ Salud", "⚖️ Weight": "⚖️ Peso", "📏 Body": "📏 Cuerpo", "🥗 Food": "🥗 Comida", "💬 Coach": "💬 Coach", "Routes completed": "Rutas completadas", "🌐 People on this PC, online too": "🌐 Personas de este PC, también online",
    "Ticked: the people in your online family see them too, as one more person (their route, km, steps and badges, and what they switch on to share). Unticked: only on this PC.": "Marcada: tu familia online la ve también, como una persona más (su ruta, km, pasos y logros, y lo que active para compartir). Sin marcar: solo en este PC.",
    "🌐 Shown online too, from the next update": "🌐 También online, desde la próxima actualización", "Only on this PC now": "Ahora solo en este PC", "{}'s backpack": "Mochila de {}",
    "Choose another place to move them to": "Elige otro sitio adonde moverlos", "There are only {} km there": "Ahí solo hay {} km", "only {} km there": "ahí solo hay {} km",
    "🎒 {} km: {} → {}": "🎒 {} km: {} → {}", "Frame your photo": "Encuadra tu foto", "Zoom in and drag so what matters fills the circle: it's shown small on the map.": "Acerca y arrastra para que lo importante llene el círculo: en el mapa se ve pequeño.",
    "how it looks": "así se verá", "Zoom": "Zoom", "Use this": "Usar esta", "Kilometres": "Kilómetros", "Minutes": "Minutos", "no data": "sin datos", "Week of {}": "Semana del {}",
    "All weeks": "Todas las semanas", "Click to see its days": "Pulsa para ver sus días", "that week": "esa semana", "this week": "esta semana",
    "Minutes from friends online come from their weekly stats or their days, when they share them.": "Los minutos de los amigos en línea salen de sus estadísticas semanales o de sus días, cuando los comparten.",
    "Friends online send only their last 14 days; from now on they're kept here, so older weeks fill in with time.": "Los amigos en línea solo mandan sus 14 últimos días; desde ahora se guardan aquí, así que con el tiempo se llenan las semanas de atrás.", "📷 Photo saved": "📷 Foto guardada",
    "Optional: your walker shows your photo instead of the emoji, for you and for the people you walk with (a small square picture). The 📷 in the people menu (top) does it for anyone on this PC.": "Opcional: tu caminante lleva tu foto en lugar del emoji, para ti y para quienes caminan contigo (una imagen cuadrada pequeña). El 📷 del menú de personas (arriba) lo hace para cualquiera de este PC.",
    "📷 Photo saved: the people you walk with will see it": "📷 Foto guardada: la verán quienes caminan contigo", "That picture couldn't be used": "Esa imagen no se puede usar", "You have it ✓": "Tú lo tienes ✓", "down {} kg since {}": "{} kg menos desde el {}", "up {} kg since {}": "{} kg más desde el {}",
    "{} km until you meet": "{} km para encontraros", "🏡 {} km until you meet on the family road!": "🏡 ¡{} km para encontraros en el camino en familia!",
    "One side walks from London and the other from Lanjarón: you meet when together you've walked the whole road.": "Unos salen de Londres y otros de Lanjarón: os encontráis cuando entre todos habéis recorrido el camino entero.",
    "🏡 🤝 You met on the family road! It starts again.": "🏡 🤝 ¡Os habéis encontrado en el camino en familia! Empieza otra vez.",
    "You met in {}!": "¡Os habéis encontrado en {}!", "You met in {}": "Os encontrasteis en {}", "The family road is done. Well walked!": "Camino en familia terminado. ¡Bien caminado!",
    "On the family road, reach Dover (from either end)": "En el camino en familia, llegad a Dover (desde cualquier lado)",
    "On the family road, reach Paris (from either end)": "En el camino en familia, llegad a París (desde cualquier lado)",
    "On the family road, reach Madrid (from either end)": "En el camino en familia, llegad a Madrid (desde cualquier lado)", "Last time you met: {}, {}": "La última vez os encontrasteis: {}, {}",
    "You reached {}!": "¡Has llegado a {}!", "{} reached {}!": "¡{} ha llegado a {}!",
    "🏡 On the family road you start from": "🏡 En el camino en familia sales de", "London": "Londres",
    "125 km together": "125 km juntos", "On the family road, walk 125 km between you": "En el camino en familia, caminad 125 km entre todos",
    "455 km together": "455 km juntos", "On the family road, walk 455 km between you": "En el camino en familia, caminad 455 km entre todos",
    "1,765 km together": "1.765 km juntos", "On the family road, walk 1,765 km between you": "En el camino en familia, caminad 1.765 km entre todos",
    "You met!": "¡Os habéis encontrado!", "Meet on the family road: one side from London, the other from Lanjarón (2,415 km between you)": "Encontraos en el camino en familia: unos desde Londres y otros desde Lanjarón (2.415 km entre todos)",
    "Who": "Quién", "Saved for {}": "Guardado para {}", "Me (I choose it)": "Yo (la elijo yo)", "🗺️ Walk the route chosen by": "🗺️ Camina la ruta que elija",
    "Whenever they change route, yours changes too, so you walk it together.": "Cuando cambie de ruta, la tuya cambia también, para que la caminéis juntos.",
    "Your route follows {}'s: now {}": "Tu ruta sigue la de {}: ahora {}",
    "My routine": "Mi tabla", "(walks only)": "(solo paseos)", "Their steps come only from the walks they log (no step counter)": "Sus pasos salen solo de los paseos que apunta (sin podómetro)", "None of those exercises are in this app": "Ninguno de esos ejercicios está en esta app",
    "Replace your routine with this one?": "¿Cambiar tu tabla por esta?", "Routine copied ✓": "Tabla copiada ✓",

    // ---------- weight notes (weight-insights.js) ----------
    "💡 What your weight is telling you": "💡 Lo que te dice tu peso",
    "Up {} kg since {}": "{} kg más desde el {}", "Down {} kg since {}": "{} kg menos desde el {}",
    "That's water, not fat: putting on 1 kg of fat takes about 7,700 kcal more than you burn.": "Es agua, no grasa: para ganar 1 kg de grasa hacen falta unas 7.700 kcal más de las que gastas.",
    "Salty or big meals, more carbs, a hard workout, poor sleep or the time you weigh all move water for a few days.": "Las comidas saladas o copiosas, más hidratos, un entrenamiento duro, dormir mal o la hora a la que te pesas mueven el agua durante unos días.",
    "Your 7-day average (the orange line) is still going down.": "Tu media de 7 días (la línea naranja) sigue bajando.",
    "Watch the orange 7-day line, not a single day.": "Fíjate en la línea naranja de 7 días, no en un solo día.",
    "Part of a quick drop is water, so a little may come back in the next days. That's normal: the trend is what counts.": "Parte de una bajada rápida es agua, así que puede volver un poco en los próximos días. Es normal: lo que cuenta es la tendencia.",
    "Holding steady for {} weeks": "Estable desde hace {} semanas",
    "Your 7-day average moved {} kg in {} weeks. Plateaus are normal: the body often holds on to water for a while, then lets it go all at once.": "Tu media de 7 días se ha movido {} kg en {} semanas. Los estancamientos son normales: el cuerpo suele retener agua un tiempo y luego la suelta de golpe.",
    "Your steps: {} a day lately, {} a day before.": "Tus pasos: {} al día últimamente, {} al día antes.",
    "Keep going as you are for another week or two before changing anything.": "Sigue igual una o dos semanas más antes de cambiar nada.",
    "To get it moving again: about 1,500 more steps a day, or a look at portions, snacks and drinks, usually does it.": "Para que vuelva a moverse: unos 1.500 pasos más al día, o revisar raciones, picoteo y bebidas, suele bastar.",
    "Losing fast: {} kg a week": "Bajas rápido: {} kg a la semana",
    "That's more than 1% of your weight a week. Faster than that, you lose muscle as well as fat, and it tends to come back.": "Es más del 1 % de tu peso a la semana. Más rápido que eso se pierde músculo además de grasa, y suele volver.",
    "Eat enough protein, keep moving, and it's fine to slow down a little.": "Come suficiente proteína, sigue moviéndote, y no pasa nada por ir un poco más despacio.",
    "Good pace: {} kg a week": "Buen ritmo: {} kg a la semana",
    "About {}% of your weight a week: a steady pace like this is the kind that stays off.": "Más o menos el {} % de tu peso a la semana: un ritmo constante así es el que no se recupera.",
    "Going up {} kg a week": "Subiendo {} kg a la semana",
    "Over the last 4 weeks your 7-day average has gone up. No drama: look at what changed (steps, snacks, drinks, sleep) and pick one thing to fix.": "En las últimas 4 semanas tu media de 7 días ha subido. Sin dramas: mira qué ha cambiado (pasos, picoteo, bebidas, sueño) y elige una sola cosa que corregir.",
    "No weigh-in for {} days": "{} días sin pesarte",
    "Once or twice a week is enough to see the trend: same time, after the bathroom, before breakfast.": "Una o dos veces por semana basta para ver la tendencia: a la misma hora, después del baño y antes de desayunar.",
    "🚶 Your treadmill sessions don't count here yet (your phone may count those steps already).": "🚶 Tus sesiones de cinta aún no cuentan aquí (puede que el móvil ya cuente esos pasos).",
    "＋ Count the treadmill too": "＋ Contar también la cinta",
    "Couldn't check for updates: {}": "No se pudo buscar actualizaciones: {}", "Couldn't load your data: {}": "No se pudieron cargar tus datos: {}",
    "The voice didn't work. {}": "La voz no ha funcionado. {}",
    "Your steps from today on move you along the route 👟": "Desde hoy tus pasos te hacen avanzar en la ruta 👟", "Treadmill km move you along the route 🚶": "Los km de cinta te hacen avanzar en la ruta 🚶",
    "Treadmill steps now count in your daily steps": "Los pasos de la cinta ya cuentan en tus pasos diarios", "Treadmill steps no longer added": "Los pasos de la cinta ya no se suman",
    "👟 Steps and route": "👟 Pasos y ruta", "🏃 Treadmill": "🏃 Cinta", "💪 Exercise": "💪 Ejercicio",
    "This day already has {}. What you type:": "Este día ya tiene {}. Lo que escribas:", "➕ adds to it": "➕ se suma", "✏️ replaces it": "✏️ lo sustituye",
    "→ {} + {} = {} steps": "→ {} + {} = {} pasos", "Added: the day now has {} steps": "Sumado: el día tiene ahora {} pasos", "{} steps · {} min walking": "{} pasos · {} min andando", "{} steps · {} glasses of water": "{} pasos · {} vasos de agua", "{} min walking · {} glasses of water": "{} min andando · {} vasos de agua",
    "{} glasses of water": "{} vasos de agua", "{} steps · {} min walking · {} glasses of water": "{} pasos · {} min andando · {} vasos de agua",
    "Only minutes? The steps are worked out from them. For a day that already has data, you choose whether what you type adds to it or replaces it.": "¿Solo minutos? Los pasos se calculan con ellos. Si el día ya tiene datos, eliges si lo que escribas se suma o lo sustituye.",
    "Route complete!": "¡Ruta completada!", "Route complete": "Ruta completada", "complete": "completada", "Choose the next route": "Elegir la siguiente ruta",
    "🎒 {} km extra saved: they go to the next route you choose.": "🎒 {} km de más guardados: van a la siguiente ruta que elijas.",
    "Choose your next route: every route keeps its own progress.": "Elige tu siguiente ruta: cada ruta guarda su progreso.",
    "✅ Route complete: {}! Choose your next route.": "✅ Ruta completada: ¡{}! Elige tu siguiente ruta.",
    "✅ Route complete: {}! {} km extra saved for the next one 🎒 Choose your next route.": "✅ Ruta completada: ¡{}! {} km de más guardados para la siguiente 🎒 Elige tu siguiente ruta.",
    "New route: {}. Your {} km extra are already on it 🎒": "Ruta nueva: {}. Tus {} km de más ya están en ella 🎒",
    "Back on {}: {} km, with your {} km extra 🎒": "De vuelta en {}: {} km, con tus {} km de más 🎒",
    "Take this route off the list": "Quitar esta ruta de la lista", "Show the hidden routes ({})": "Mostrar las rutas ocultas ({})",
    "{} is off the list. \"Show the hidden routes\" brings it back.": "{} ya no está en la lista. \"Mostrar las rutas ocultas\" la recupera.",
    "Your routes": "Tus rutas", "＋ Create a route": "＋ Crear una ruta", "Edit this route": "Editar esta ruta", "Delete this route": "Borrar esta ruta",
    "Click places on a map, or import a GPX file (Wikiloc, AllTrails…). The walking path between them is worked out for you.": "Haz clic en sitios del mapa, o importa un archivo GPX (Wikiloc, AllTrails…). El camino a pie entre ellos se calcula solo.",
    "Route saved: {}": "Ruta guardada: {}", "New route: {}. Buen camino! 🚶": "Ruta nueva: {}. ¡Buen camino! 🚶", "Back on {}: carrying on from {} km": "De vuelta en {}: sigues desde el km {}",
    "Delete your route {}? The {} km walked on it stay in your history.": "¿Borrar tu ruta {}? Los {} km andados en ella se quedan en tu historial.", "Delete your route {}?": "¿Borrar tu ruta {}?", "Route deleted": "Ruta borrada",
    "Create a route": "Crear una ruta", "Edit your route": "Editar tu ruta", "Name": "Nombre", "My route": "Mi ruta", "Finish line icon": "Icono de la meta",
    "Find a place: a town, a mountain…": "Busca un sitio: un pueblo, una montaña…", "Find": "Buscar", "📂 Import GPX…": "📂 Importar GPX…",
    "A route saved as a GPX file, from Wikiloc, AllTrails, Komoot or a watch": "Una ruta guardada como archivo GPX, de Wikiloc, AllTrails, Komoot o un reloj",
    "↶ Undo last stop": "↶ Quitar la última parada", "Save route": "Guardar ruta", "Looking up the name…": "Buscando el nombre…", "Stop name": "Nombre de la parada", "Remove this stop": "Quitar esta parada",
    "{} km in all": "{} km en total", "Working out the walking path…": "Calculando el camino a pie…", "Click on the map where your walk starts.": "Haz clic en el mapa donde empieza tu paseo.",
    "Now click the next place. Add as many stops as you like.": "Ahora haz clic en el siguiente sitio. Añade todas las paradas que quieras.",
    "⚠ No walking path was found for a part (or there's no internet), so it's a straight line.": "⚠ No se encontró camino a pie para un tramo (o no hay internet), así que es una línea recta.",
    "Click to add more stops. Drag a stop to move it.": "Haz clic para añadir más paradas. Arrastra una parada para moverla.",
    "Nothing found with that name": "No se encontró nada con ese nombre", "The search didn't work. Is there internet?": "La búsqueda no funcionó. ¿Hay internet?",
    "No track found in that file": "No hay ninguna ruta en ese archivo", "That file couldn't be read": "No se pudo leer ese archivo", "Stop": "Parada", "Start": "Salida", "Stop {}": "Parada {}",
    "A route needs at least two stops": "Una ruta necesita al menos dos paradas",
    "Trail colours": "Colores de la ruta", "Yellow and orange": "Amarillo y naranja", "Green": "Verde", "Blue": "Azul", "Pink": "Rosa", "Purple": "Morado",
    "⛰ Topo": "⛰ Topográfico", "🛣 Streets": "🛣 Calles",
    "〰 Simple": "〰 Simple", "🗺️ Map": "🗺️ Mapa", "How to show the route": "Cómo mostrar la ruta",
    // 📅 your day (schedule.js)
    "Walk": "Paseo", "Not today": "Hoy no", "Done": "Hecho", "What": "Qué", "Days": "Días", "Nothing yet.": "Nada todavía.", "✏️ Change": "✏️ Cambiar", "missed": "se pasó",
    "I'll remind you at {}.": "Te aviso a las {}.", "No problem. Tomorrow's another day 🙂": "No pasa nada. Mañana será otro día 🙂",
    "🚶 Enjoy your walk! Your steps will move you along your route.": "🚶 ¡Disfruta del paseo! Tus pasos te moverán por tu ruta.", "💪 Go for it!": "💪 ¡A por ello!",
    "In 10 minutes. Get your shoes ready!": "En 10 minutos. ¡Prepara las zapatillas!", "It's time! Shall we?": "¡Es la hora! ¿Vamos?",
    "💪 Let's go": "💪 Vamos", "⏰ Later": "⏰ Luego", "Remind me in 30 minutes": "Avísame dentro de 30 minutos", "📅 Your day": "📅 Tu día",
    "Set times for a walk, your routine or the scale, and get a reminder 10 minutes before and on time.": "Pon horas para un paseo, tu tabla o la báscula, y te aviso 10 minutos antes y a la hora.",
    "＋ Plan my day": "＋ Organizar mi día", "Nothing planned today. Enjoy it!": "Hoy no hay nada previsto. ¡Disfrútalo!",
    "Reminders come while the app is open. To get them with the window closed, tick \"Keep running in the tray when I close the window\" in Settings.": "Los avisos llegan con la app abierta. Para recibirlos con la ventana cerrada, marca «Seguir en la bandeja al cerrar la ventana» en Ajustes.",
    "Name (optional)": "Nombre (opcional)", "📅 Plan your day": "📅 Organiza tu día", "Plan your day": "Organiza tu día",
    "A reminder comes 10 minutes before and on time: 💪 Let's go, ⏰ Later (30 minutes) or Not today. A weigh-in, routine or treadmill walk you log counts as done.": "Te aviso 10 minutos antes y a la hora: 💪 Vamos, ⏰ Luego (30 minutos) u Hoy no. Una pesada, una tabla o una caminata en la cinta que apuntes cuenta como hecha.",
    "＋ Add a time": "＋ Añadir una hora", "Keep running in the tray, so reminders come with the window closed": "Seguir en la bandeja, para que los avisos lleguen con la ventana cerrada",
    "Each one needs a time": "Cada una necesita una hora", "📅 Saved. I'll remind you.": "📅 Guardado. Te avisaré.", "At most 20 times a day": "Como mucho 20 horas al día",
    "⏰ I'll remind you at {}.": "⏰ Te aviso a las {}.",
    // 🔥 kind streak (streak.js, today.js)
    "Active streak": "Racha activa", "today counts ✓": "hoy cuenta ✓", "🤒 resting today: the streak waits for you": "🤒 hoy descansas: la racha te espera",
    "do something today to keep it": "haz algo hoy para mantenerla", "exercise, the treadmill or half your step goal": "ejercicio, la cinta o la mitad de tu meta de pasos",
    "This week's free day: still yours": "Día libre de esta semana: aún lo tienes", "This week's free day: used": "Día libre de esta semana: usado",
    "A day counts with exercise, a treadmill walk or half your step goal. One missed day a week is let off, and so are days you don't feel well (2 in 14 at most).": "Un día cuenta con ejercicio, una caminata en la cinta o la mitad de tu meta de pasos. Se perdona un día sin nada a la semana, y también los días que no te encuentras bien (2 de cada 14 como mucho).",
    "🤒 I don't feel well": "🤒 No me encuentro bien", "A day off that doesn't break your streak (2 in 14 days at most)": "Un día de descanso que no rompe tu racha (2 de cada 14 días como mucho)",
    "Undo 🤒": "Deshacer 🤒", "🤒 Rest well. Your streak is kept for today.": "🤒 Descansa. Tu racha se mantiene hoy.", "Undone.": "Deshecho.",
    "Only today or the last few days": "Solo hoy o los últimos días", "At most 2 days in 14: rest well, and see a doctor if it goes on": "Como mucho 2 días de cada 14: descansa, y ve al médico si sigue",
    "No internet: the map shows only what's saved on this PC. ⬇️ on the map saves the whole route; the Simple view always works.": "Sin internet: el mapa muestra solo lo guardado en este PC. ⬇️ en el mapa guarda toda la ruta; la vista Simple siempre funciona.",
    "The map couldn't be shown: {}": "No se pudo mostrar el mapa: {}", "no map for this route": "esta ruta no tiene mapa", "Close": "Cerrar",

    // ---------- Coach ----------
    "Your coach": "Tu coach", "Your coach, walking on a treadmill": "Tu coach, andando en una cinta", "COACH": "COACH", "proud of you": "orgulloso de ti", "thinking…": "pensando…", "speaking…": "hablando…",
    "Hello!": "¡Hola!", "Your week": "Tu semana", "This week so far": "Esta semana hasta ahora", "📅 Your week in review": "📅 Resumen de tu semana", "Last week": "La semana pasada",
    "Earlier week": "Semana anterior", "Later week": "Semana siguiente", "Weight (7-day average)": "Peso (media de 7 días)", "7-day average {} → {}": "media de 7 días {} → {}",
    "need weigh-ins the week before too": "hacen falta pesadas también la semana anterior", "no weigh-ins": "sin pesadas", "Weigh-ins": "Pesadas", "lowest {} kg": "mínimo {} kg",
    "Steps a day": "Pasos al día", "{} of {} days at goal · {} min walking": "{} de {} días en objetivo · {} min andando", "{} of {} days at goal": "{} de {} días en objetivo", "nothing logged": "nada registrado",
    "not measured this week": "sin medir esta semana", "✅ Went well": "✅ Fue bien", "🎯 Focus for this week": "🎯 Para esta semana", "🎯 For the rest of the week": "🎯 Para el resto de la semana",
    "Your 7-day average went down {} kg.": "Tu media de 7 días bajó {} kg.", "New lowest weight: {} kg 🎉": "Nuevo peso mínimo: {} kg 🎉", "You weighed in {} of {} days. Great habit.": "Te pesaste {} de {} días. ¡Buen hábito!",
    "You weighed in {} of 7 days. Try every morning: the average gets much more reliable.": "Te pesaste {} de 7 días. Prueba cada mañana: la media es mucho más fiable.",
    "{} days at your {}-step goal.": "{} días en tu objetivo de {} pasos.", "Steps averaged {} a day. Add a 20-minute walk (about 2,000 steps) on most days.": "Media de {} pasos al día. Añade un paseo de 20 minutos (unos 2.000 pasos) casi todos los días.",
    "No steps logged. Add them on the Activity tab so I can track your movement.": "No hay pasos. Añádelos en la pestaña Actividad para que pueda seguir tu movimiento.",
    "Water averaged {} glasses (goal {}). Keep a bottle in sight.": "Media de {} vasos de agua (objetivo {}). Ten una botella a la vista.",
    "Waist {} cm smaller.": "Cintura {} cm menos.", "{} progress photos taken.": "{} fotos de progreso.", "1 progress photo taken.": "1 foto de progreso.",
    "Your average went up a little. One week up is normal; look at the evenings and weekends.": "Tu media subió un poco. Una semana al alza es normal; fíjate en las noches y los fines de semana.",
    "💬 Ask the coach about this week": "💬 Pregunta al coach por esta semana", "Today ": "Hoy",
    "Ask your coach": "Pregunta a tu coach", "🔊 Speak": "🔊 Hablar", "Read the answers out loud": "Leer las respuestas en voz alta", "New conversation": "Conversación nueva",
    "Hi! I'm your coach. I can see your weigh-ins, steps and measurements. Ask me anything.": "¡Hola! Soy tu coach. Veo tus pesadas, pasos y medidas. Pregúntame lo que quieras.",
    "How did my week go?": "¿Qué tal fue mi semana?", "Why did my weight go up today?": "¿Por qué ha subido hoy mi peso?", "What should I focus on this week?": "¿En qué me centro esta semana?",
    "How many steps should I aim for?": "¿Cuántos pasos debería hacer?", "When will I reach my goal?": "¿Cuándo llegaré a mi objetivo?",
    "Ask anything: food ideas, why the scale went up, how your week went…": "Pregunta lo que quieras: por qué subió la báscula, qué tal tu semana…", "Send": "Enviar", "Stop": "Parar",
    "The coach uses the free local AI set in": "El coach usa la IA local gratuita elegida en", "(first model found)": "(el primer modelo encontrado)", "first model found": "el primer modelo encontrado",
    "({}); your data stays on your computer or network. Small local models can get numbers wrong, so double-check important ones. It's not medical advice: for health questions, ask your doctor or your coach.":
      "({}); tus datos se quedan en tu ordenador o tu red. Los modelos locales pequeños pueden equivocarse con los números, así que comprueba los importantes. No es consejo médico: para temas de salud, pregunta a tu médico o a tu coach.",
    "One per line, e.g. What should I eat before long walks? Should I raise my step goal?": "Una por línea, p. ej.\n¿Qué como antes de un paseo largo?\n¿Debería subir mi objetivo de pasos?",
    "); your data stays on your computer or network. Small local models can get numbers wrong, so double-check important ones. It's not medical advice: for health questions, ask your doctor or your coach.":
      "); tus datos se quedan en tu ordenador o tu red. Los modelos locales pequeños pueden equivocarse con los números, así que comprueba los importantes. No es consejo médico: para temas de salud, pregunta a tu médico o a tu coach.",
    "The coach is Claude (by Anthropic). Each question sends a short summary of your data to Anthropic and costs about 2–4 US cents on your Anthropic account. You can switch to a free local AI in":
      "El coach es Claude (de Anthropic). Cada pregunta envía un resumen de tus datos a Anthropic y cuesta unos 2–4 céntimos de dólar en tu cuenta de Anthropic. Puedes cambiar a una IA local gratuita en",
    ". It's not medical advice: for health questions, ask your doctor or your coach.": ". No es consejo médico: para temas de salud, pregunta a tu médico o a tu coach.",
    "The coach works in the desktop app": "El coach funciona en la app de escritorio",
    "💬 Set up your free coach": "💬 Prepara tu coach gratuito", "The coach runs on a free AI program on this PC, called Ollama. It isn't running yet ({}).": "El coach funciona con un programa de IA gratuito en este PC, llamado Ollama. Aún no está en marcha ({}).",
    "Download Ollama for Windows from": "Descarga Ollama para Windows de", "and install it. It starts by itself and sits next to the clock.": "e instálalo. Se abre solo y se queda junto al reloj.",
    "Come back here and click": "Vuelve aquí y pulsa", "Check again": "Comprobar otra vez", ". I'll then download the coach's brain for you (about 3 GB, once).": ". Entonces descargaré el cerebro del coach por ti (unos 3 GB, una sola vez).",
    "Or use Claude instead: better answers, a few cents a question, needs an Anthropic API key. Choose it in": "O usa Claude: mejores respuestas, unos céntimos por pregunta, necesita una clave de API de Anthropic. Elígelo en",
    "Settings → Coach AI": "Ajustes → IA del coach", "Settings": "Ajustes", "💬 Almost ready": "💬 Casi listo",
    "Ollama is running, but it has no AI model yet. Download one to give the coach a brain: about 3 GB, once. It works offline after that.": "Ollama está en marcha, pero aún no tiene ningún modelo de IA. Descarga uno para darle cerebro al coach: unos 3 GB, una vez. Después funciona sin internet.",
    "⬇ Download the coach ({})": "⬇ Descargar el coach ({})", "Starting…": "Empezando…", "Done ✓": "Hecho ✓", "{}% downloading…": "{}% descargando…",
    "Your coach is ready. Ask it anything!": "Tu coach está listo. ¡Pregúntale lo que quieras!", "💬 One step to set up your coach": "💬 Falta un paso para tu coach",
    "You chose Claude, but there's no Anthropic API key yet. Get one at": "Elegiste Claude, pero aún no hay clave de API de Anthropic. Consíguela en", "and paste it in": "y pégala en",
    ". Or switch to the free local AI there.": ". O cambia allí a la IA local gratuita.", "💬 Check the coach's model": "💬 Revisa el modelo del coach",
    "The model chosen in Settings ({}) isn't in Ollama any more. Pick another in": "El modelo elegido en Ajustes ({}) ya no está en Ollama. Elige otro en", ", or leave it empty to use the first one found.": ", o déjalo vacío para usar el primero que encuentre.",
    "Treadmill minutes per day for the last 30 days, with average speed": "Minutos de cinta por día en los últimos 30 días, con la velocidad media",
    "http://<address>:<port>/v1": "http://<dirección>:<puerto>/v1",
    "Nothing answered at {}. Is Ollama or llama-swap running?": "Nada respondió en {}. ¿Está Ollama en marcha?",

    // coach tips
    "📉 Your 7-day average is": "📉 Tu media de 7 días ha", "down {} kg": "bajado {} kg", "on last week ({} → {}). Nice work!": "respecto a la semana pasada ({} → {}). ¡Buen trabajo!",
    "Your 7-day average is up {} kg on last week. One week up is normal; look at your steps for the week and keep going.": "Tu media de 7 días subió {} kg respecto a la semana pasada. Una semana al alza es normal; mira tus pasos de la semana y sigue.",
    "Your 7-day average is steady at {} kg this week.": "Tu media de 7 días está estable en {} kg esta semana.",
    "⚠️ You're losing more than 1% of your weight a week ({} kg/week over 2 weeks). That's fast; make sure you eat enough protein and check with your coach.": "⚠️ Estás perdiendo más del 1% de tu peso por semana ({} kg/semana en 2 semanas). Es rápido; asegúrate de comer suficiente proteína y coméntalo con tu coach.",
    "⏸️ Your average has stayed within 0.3 kg for 3 weeks. Plateaus are normal. Ideas: add 2,000 steps a day, log your food for a week to spot extras, or add strength exercises. Your waist may still be shrinking.":
      "⏸️ Tu media lleva 3 semanas sin moverse más de 0,3 kg. Los estancamientos son normales. Ideas: añade 2.000 pasos al día, apunta lo que comes una semana para ver extras, o haz ejercicios de fuerza. Puede que tu cintura siga bajando.",
    "🎯 At this pace you'll reach": "🎯 A este ritmo llegarás a", "{} kg around {}": "{} kg hacia el {}", "🏆 Your 7-day average is at your goal of {} kg. Time to talk to your coach about maintenance!": "🏆 Tu media de 7 días está en tu objetivo de {} kg. ¡Es hora de hablar con tu coach sobre el mantenimiento!",
    "🎉": "🎉", "New lowest weight: {} kg!": "¡Nuevo peso mínimo: {} kg!", "🏅 You've passed": "🏅 Has superado", "{} kg lost": "{} kg perdidos", "! That's {}% of your starting weight.": "! Es el {}% de tu peso inicial.",
    "You've lost {} kg so far, {}% of your starting weight.": "Has perdido {} kg hasta ahora, el {}% de tu peso inicial.",
    "Up {} kg since {}? That's water, not fat: salt, a late or big meal, carbs, or hard exercise all do it. Your 7-day average is what counts.": "¿{} kg más desde el {}? Es agua, no grasa: la sal, una cena tarde o grande, los hidratos o el ejercicio intenso lo hacen. Lo que cuenta es tu media de 7 días.",
    "It's been {} days since your last weigh-in. Hop on the scale tomorrow morning; regular weigh-ins keep you on track.": "Hace {} días de tu última pesada. Súbete a la báscula mañana por la mañana; pesarte a menudo te mantiene en el buen camino.",
    "No weigh-in yet today. Best done now: after the bathroom, before breakfast.": "Aún no te has pesado hoy. Mejor ahora: después del baño, antes de desayunar.",
    "🔥 {}-day weigh-in streak. Keep it going!": "🔥 Racha de {} días pesándote. ¡Sigue así!",
    "👟 {}:": "👟 {}:", "👟 Today:": "👟 Hoy:", "👟 Today so far:": "👟 Hoy hasta ahora:", ", goal reached ✓": ", objetivo cumplido ✓",
    "👟 {}: {} of {} steps. A 20-minute walk adds about 2,000.": "👟 {}: {} de {} pasos. Un paseo de 20 minutos suma unos 2.000.", "👟 Today so far: {} of {} steps. A 20-minute walk adds about 2,000.": "👟 Hoy hasta ahora: {} de {} pasos. Un paseo de 20 minutos suma unos 2.000.",
    "Your weekends are quieter: {} steps vs {} on weekdays. Plan a weekend walk or bike ride.": "Tus fines de semana son más tranquilos: {} pasos frente a {} entre semana. Planea un paseo o una salida en bici el fin de semana.",
    "🔥 {} days in a row at your step goal.": "🔥 {} días seguidos en tu objetivo de pasos.", "No steps logged this week. Add them on the Activity tab; walking is one of the easiest ways to lose more.": "No hay pasos esta semana. Añádelos en la pestaña Actividad; andar es una de las formas más fáciles de perder más.",
    "💧 About {} glasses of water a day lately (goal {}). Keep a bottle on your desk.": "💧 Unos {} vasos de agua al día últimamente (objetivo {}). Ten una botella en la mesa.",
    "📏 Your waist is {} cm smaller than on {}.": "📏 Tu cintura tiene {} cm menos que el {}.", "📏 Your waist is {} cm smaller than on {}. Your waist is now under half your height, a healthy sign ✓": "📏 Tu cintura tiene {} cm menos que el {}. Ya mide menos de la mitad de tu altura, buena señal ✓",
    "It's been a while since you measured your waist ({}). Measure this week to see progress the scale might hide.": "Hace tiempo que no mides tu cintura ({}). Mídete esta semana para ver progresos que la báscula puede esconder.",
    "Measure your waist once (Body tab). It shows fat loss even when the scale is stuck.": "Mide tu cintura una vez (pestaña Cuerpo). Muestra la pérdida de grasa aunque la báscula no se mueva.",
    "Add your height in Settings to see your BMI.": "Añade tu altura en Ajustes para ver tu IMC.",
    // tips of the day
    "Fill half your plate with vegetables first; they fill you up for very few calories.": "Llena primero medio plato de verdura; sacia con muy pocas calorías.",
    "Put protein in every meal (dal, tofu, yogurt, eggs, paneer). It keeps you full and protects your muscles while you lose fat.": "Pon proteína en cada comida (legumbres, tofu, yogur, huevos, queso fresco). Sacia y protege tus músculos mientras pierdes grasa.",
    "Thirsty often feels like hungry. Drink a glass of water before each meal.": "La sed a menudo parece hambre. Bebe un vaso de agua antes de cada comida.",
    "A 10-minute walk after meals helps your blood sugar and adds about 1,000 steps.": "Un paseo de 10 minutos después de comer ayuda al azúcar en sangre y suma unos 1.000 pasos.",
    "Sleep matters: less than 7 hours makes you hungrier the next day.": "El sueño importa: dormir menos de 7 horas te da más hambre al día siguiente.",
    "Weigh yourself at the same time each day: in the morning, after the bathroom, before eating or drinking.": "Pésate a la misma hora cada día: por la mañana, después del baño, antes de comer o beber.",
    "Oil adds up fast: one tablespoon is about 120 kcal. Measure it instead of pouring.": "El aceite suma rápido: una cucharada son unas 120 kcal. Mídelo en vez de echarlo a ojo.",
    "Pulses (lentils, chickpeas, beans) give protein and fiber together. Aim for one portion a day.": "Las legumbres (lentejas, garbanzos, alubias) dan proteína y fibra a la vez. Intenta tomar una ración al día.",
    "Eat slowly. It takes about 20 minutes for your brain to notice you're full.": "Come despacio. El cerebro tarda unos 20 minutos en notar que estás lleno.",
    "Plan tomorrow's meals tonight: it's easier to eat well when you've already decided.": "Planea esta noche las comidas de mañana: es más fácil comer bien cuando ya lo has decidido.",
    "Keep cut fruit or vegetables in the fridge at eye level, and snacks out of sight.": "Ten fruta o verdura cortada en la nevera a la altura de los ojos, y los picoteos fuera de la vista.",
    "Strength exercises 2–3 times a week (even squats and push-ups at home) help you keep muscle as you lose weight.": "Ejercicios de fuerza 2–3 veces por semana (aunque sean sentadillas y flexiones en casa) te ayudan a mantener el músculo mientras adelgazas.",
    "Liquid calories count: juices, sweet coffee drinks and alcohol add up without filling you.": "Las calorías líquidas cuentan: zumos, cafés dulces y alcohol suman sin saciar.",
    "Nuts are healthy but dense: a small handful (about 30 g) is a portion.": "Los frutos secos son sanos pero densos: un puñado pequeño (unos 30 g) es una ración.",
    "A bad day doesn't undo a good week. Just make the next meal a good one.": "Un mal día no deshace una buena semana. Simplemente haz que la próxima comida sea buena.",
    "Soak or sprout pulses and grains: it helps your body absorb more iron and zinc.": "Pon en remojo o germina legumbres y cereales: ayuda a absorber más hierro y zinc.",
    "Tea and coffee block iron. Have them between meals rather than with them.": "El té y el café bloquean el hierro. Tómalos entre comidas mejor que con ellas.",
    "Swap white rice or bread for whole grains some of the time: more fiber, longer fullness.": "Cambia a veces el arroz o el pan blanco por integrales: más fibra y más saciedad.",
    "Take the stairs, park further away, walk while on the phone: small steps add up.": "Sube por las escaleras, aparca más lejos, anda mientras hablas por teléfono: los pequeños pasos suman.",
    "Measurements and how your clothes fit show progress the scale can miss.": "Las medidas y cómo te queda la ropa muestran progresos que la báscula no ve.",
    "Restaurant tip: start with a salad or soup, and ask for sauces on the side.": "En el restaurante: empieza con ensalada o sopa y pide las salsas aparte.",
    "Greek yogurt with berries and a spoon of chia is a high-protein, high-fiber snack.": "Yogur griego con frutos rojos y una cucharada de chía es un tentempié con mucha proteína y fibra.",
    "Write down what you eat: people who log their food lose more weight.": "Apunta lo que comes: quienes lo hacen pierden más peso.",
    "Hungry at night? Have a cup of herbal tea and wait 15 minutes before deciding.": "¿Hambre por la noche? Tómate una infusión y espera 15 minutos antes de decidir.",
    "Celebrate non-scale wins: more energy, better sleep, walking further.": "Celebra los logros fuera de la báscula: más energía, mejor sueño, andar más lejos.",
    "Cook a big pot of dal or chili on Sunday: easy healthy meals for days.": "Cocina el domingo una olla grande de lentejas o chili: comidas sanas y fáciles para varios días.",
    "Spices like chili, cumin and ginger add lots of flavor for no calories.": "Especias como guindilla, comino y jengibre dan mucho sabor sin calorías.",
    "Weekends are where progress often stalls. Plan one active thing for Saturday and Sunday.": "El fin de semana es donde más se atasca el progreso. Planea algo activo para el sábado y el domingo.",

    // ---------- Achievements ----------
    "Achievements": "Logros", "{} of {} unlocked ·": "{} de {} desbloqueados ·", "of {} unlocked ·": "de {} desbloqueados ·", "points · 🤫 {} of {} secrets found": "puntos · 🤫 {} de {} secretos encontrados", "{} points to level {}": "{} puntos para el nivel {}",
    "level": "nivel", "Sound": "Sonido", "Unlocked": "Desbloqueados", "Still to do": "Pendientes", "Milestones": "Hitos", "Treadmill": "Cinta", "Habits": "Hábitos", "Secret": "Secretos", "Routes": "Rutas",
    "🎖️ Milestones": "🎖️ Hitos", "{} · next: {}": "{} · siguiente: {}", "{} km · next: {} km": "{} km · siguiente: {} km", "{} · all done! 🎉": "{} · ¡todo hecho! 🎉",
    "Total steps": "Pasos totales", "Distance walked (from your steps)": "Distancia andada (según tus pasos)", "Treadmill distance": "Distancia en cinta", "Treadmill sessions": "Sesiones de cinta", "Days with food logged": "Días con comida apuntada",
    "Total steps: reach {}": "Pasos totales: llega a {}", "Distance walked (from your steps): reach {}": "Distancia andada: llega a {}", "Treadmill distance: reach {}": "Distancia en cinta: llega a {}", "Treadmill sessions: reach {}": "Sesiones de cinta: llega a {}", "Weigh-ins: reach {}": "Pesadas: llega a {}",
    "{} steps ": "{} pasos", "{} weigh-ins": "{} pesadas", "{} sessions ": "{} sesiones",
    // shared with K-Fitness (2026-12-16)
    "{} days": "{} días", "1 day": "1 día", "{} exercises": "{} ejercicios", "1 exercise": "1 ejercicio",
    "Active days (exercise, a treadmill walk or your step goal)": "Días activos (ejercicio, un paseo en cinta o tu objetivo de pasos)",
    "Active days (exercise, a treadmill walk or your step goal): reach {}": "Días activos: llega a {}",
    "Exercises done": "Ejercicios hechos", "Exercises done: reach {}": "Ejercicios hechos: llega a {}", "Repetitions": "Repeticiones", "Repetitions: reach {}": "Repeticiones: llega a {}",
    "Half-minute plank": "Plancha de medio minuto", "Hold a plank for 30 seconds": "Aguanta 30 segundos en plancha",
    "Two-minute plank": "Plancha de dos minutos", "Hold a plank for two minutes": "Aguanta dos minutos en plancha",
    "Trying things": "Probando cosas", "Try 5 different exercises": "Prueba 5 ejercicios distintos",
    "Tried them all": "Los he probado todos", "Do every exercise at least once: squats, push-ups, abs, lunges, plank, rowing and the bike": "Haz cada ejercicio al menos una vez: sentadillas, flexiones, abdominales, zancadas, plancha, remo y bici",
    "Whole body": "Todo el cuerpo", "In one week, work legs, upper body and core (squats or lunges or bike; push-ups or rowing; abs or plank)": "En una semana, trabaja piernas, tren superior y abdomen (sentadillas, zancadas o bici; flexiones o remo; abdominales o plancha)",
    "Whole body, 4 weeks": "Todo el cuerpo, 4 semanas", "Work the whole body in 4 different weeks": "Trabaja todo el cuerpo en 4 semanas distintas",
    "Whole body, 12 weeks": "Todo el cuerpo, 12 semanas", "Work the whole body in 12 different weeks": "Trabaja todo el cuerpo en 12 semanas distintas",
    "New record": "Nuevo récord", "Beat your own best at an exercise (more reps in a set, a longer plank, more km)": "Supera tu mejor marca en un ejercicio (más repeticiones en una serie, una plancha más larga, más km)",
    "Ten records": "Diez récords", "Beat your own best 10 times": "Supera tu mejor marca 10 veces", "Record breaker": "Rompe récords", "Beat your own best 30 times": "Supera tu mejor marca 30 veces",
    "Two good weeks": "Dos buenas semanas", "2 weeks in a row with 3 active days or more (one short week is let off)": "2 semanas seguidas con 3 días activos o más (se perdona una semana floja)",
    "A good month": "Un buen mes", "4 weeks in a row with 3 active days or more": "4 semanas seguidas con 3 días activos o más",
    "Eight good weeks": "Ocho buenas semanas", "8 weeks in a row with 3 active days or more": "8 semanas seguidas con 3 días activos o más",
    "A good quarter": "Un buen trimestre", "12 weeks in a row with 3 active days or more": "12 semanas seguidas con 3 días activos o más",
    "Half a good year": "Medio buen año", "26 weeks in a row with 3 active days or more": "26 semanas seguidas con 3 días activos o más",
    "A good year": "Un buen año", "52 weeks in a row with 3 active days or more": "52 semanas seguidas con 3 días activos o más",
    "150 minutes": "150 minutos", "A week with 150 minutes of exercise, the least the WHO recommends (brisk walking counts)": "Una semana con 150 minutos de ejercicio, lo mínimo que recomienda la OMS (andar a buen paso cuenta)",
    "150 × 4": "150 × 4", "4 weeks with 150 minutes of exercise": "4 semanas con 150 minutos de ejercicio", "150 × 12": "150 × 12", "12 weeks with 150 minutes of exercise": "12 semanas con 150 minutos de ejercicio",
    "150 × 26": "150 × 26", "26 weeks with 150 minutes of exercise": "26 semanas con 150 minutos de ejercicio",
    "A 3 km walk": "Un paseo de 3 km", "Walk 3 km in one go on the treadmill": "Camina 3 km de una vez en la cinta",
    "A 5 km walk": "Un paseo de 5 km", "Walk 5 km in one go on the treadmill": "Camina 5 km de una vez en la cinta",
    "A 10 km walk": "Un paseo de 10 km", "Walk 10 km in one go on the treadmill": "Camina 10 km de una vez en la cinta",
    "Four weeks on the scale": "Cuatro semanas en la báscula", "Weigh in at least once in 4 different weeks": "Pésate al menos una vez en 4 semanas distintas",
    "Twelve weeks on the scale": "Doce semanas en la báscula", "Weigh in at least once in 12 different weeks": "Pésate al menos una vez en 12 semanas distintas",
    "Half a year on the scale": "Medio año en la báscula", "Weigh in at least once in 26 different weeks": "Pésate al menos una vez en 26 semanas distintas",
    "Both at the finish": "Los dos en la meta", "You and someone you walk with have both finished the same route": "Tú y alguien con quien caminas habéis terminado la misma ruta",
    "Side by side": "Codo con codo", "You and someone you walk with both walk 7 days in a row, the same days": "Tú y alguien con quien caminas andáis 7 días seguidos, los mismos días",
    "Bronze": "Bronce", "Silver": "Plata", "Gold": "Oro", "Legend": "Leyenda", "Go there →": "Ir allí →", "Not yet · {} ·": "Aún no · {} ·", "{} / {} · {} ·": "{} / {} · {} ·", "✓ {} · {}": "✓ {} · {}",
    "Secret achievement. Keep going: it shows itself when you earn it.": "Logro secreto. Sigue así: se mostrará cuando lo consigas.", "A secret achievement": "Un logro secreto", "Nothing here yet.": "Aún no hay nada aquí.",
    "🏆 Achievement unlocked": "🏆 Logro desbloqueado", "🤫 Secret achievement": "🤫 Logro secreto", "{} · {} +{}": "{} · {} +{}", "🏆 Achievement unlocked · {} +{}": "🏆 Logro desbloqueado · {} +{}", "🤫 Secret achievement · {} +{}": "🤫 Logro secreto · {} +{}",
    "{} achievements unlocked": "{} logros desbloqueados", "for everything you've done so far. Open the Achievements tab to see them all.": "por todo lo que has hecho hasta ahora. Abre la pestaña Logros para verlos todos.",
    "+{} more achievements": "+{} logros más", "Open the Achievements tab to see them all.": "Abre la pestaña Logros para verlos todos.",
    "First step": "Primer paso", "Log your first weigh-in": "Apunta tu primera pesada", "A week on the scale": "Una semana en la báscula", "Weigh in 7 days in a row": "Pésate 7 días seguidos",
    "Month of mornings": "Un mes de mañanas", "Weigh in 30 days in a row": "Pésate 30 días seguidos", "Proof on the scale": "Prueba en la báscula", "Save a weigh-in with a photo of the scale": "Guarda una pesada con foto de la báscula",
    "First kilo": "Primer kilo", "Your 7-day average is 1 kg below where you started": "Tu media de 7 días está 1 kg por debajo de donde empezaste", "Three down": "Tres menos", "7-day average 3 kg below your start": "Media de 7 días 3 kg por debajo de tu inicio",
    "Five kilos lighter": "Cinco kilos menos", "7-day average 5 kg below your start": "Media de 7 días 5 kg por debajo de tu inicio", "Ten kilos lighter": "Diez kilos menos", "7-day average 10 kg below your start": "Media de 7 días 10 kg por debajo de tu inicio",
    "Fifteen kilos": "Quince kilos", "7-day average 15 kg below your start": "Media de 7 días 15 kg por debajo de tu inicio", "Halfway there": "A mitad de camino", "Lose half of what you set out to lose": "Pierde la mitad de lo que te propusiste",
    "Goal reached": "Objetivo cumplido", "Your 7-day average reaches your goal weight": "Tu media de 7 días llega a tu peso objetivo", "Healthy range": "Rango saludable", "7-day average BMI under 25": "IMC (media de 7 días) por debajo de 25",
    "Tape measure": "Cinta métrica", "Log your first waist measurement": "Apunta tu primera medida de cintura", "Belt notch": "Un agujero del cinturón", "Your waist is 3 cm smaller than your first measurement": "Tu cintura tiene 3 cm menos que en tu primera medida",
    "New jeans": "Vaqueros nuevos", "Your waist is 6 cm smaller than your first measurement": "Tu cintura tiene 6 cm menos que en tu primera medida", "Mirror, mirror": "Espejito, espejito", "Add your first progress photo": "Añade tu primera foto de progreso",
    "Before and after": "Antes y después", "Add 6 progress photos": "Añade 6 fotos de progreso", "5,000 steps": "5.000 pasos", "10,000 steps": "10.000 pasos", "15,000 steps": "15.000 pasos", "20,000 steps": "20.000 pasos",
    "Walk 5,000 steps in a day": "Anda 5.000 pasos en un día", "Walk 10,000 steps in a day": "Anda 10.000 pasos en un día", "Walk 15,000 steps in a day": "Anda 15.000 pasos en un día", "Walk 20,000 steps in a day": "Anda 20.000 pasos en un día",
    "On target": "En el objetivo", "Reach your step goal on 7 days": "Cumple tu objetivo de pasos 7 días", "Week on fire": "Semana en llamas", "Reach your step goal 7 days in a row": "Cumple tu objetivo de pasos 7 días seguidos",
    "Well watered": "Bien hidratado", "Reach your water goal on 7 days": "Cumple tu objetivo de agua 7 días", "Half an hour": "Media hora", "Walk 30 minutes in one session": "Anda 30 minutos en una sesión",
    "The full hour": "La hora completa", "Walk 60 minutes in one session": "Anda 60 minutos en una sesión", "Brisk walker": "Paso ligero", "Average 5 km/h or more over a session of 10+ minutes": "Media de 5 km/h o más en una sesión de 10+ minutos",
    "Power walker": "Marcha rápida", "Average 6 km/h or more over a session of 10+ minutes": "Media de 6 km/h o más en una sesión de 10+ minutos", "Hill climber": "Escalador", "20+ minutes at an incline of 5 or more": "20+ minutos con inclinación de 5 o más",
    "Three in a row": "Tres seguidos", "Treadmill on 3 days in a row": "Cinta 3 días seguidos", "Seven in a row": "Siete seguidos", "Treadmill on 7 days in a row": "Cinta 7 días seguidos",
    "Hello, coach": "Hola, coach", "Ask the coach a question": "Hazle una pregunta al coach", "Good student": "Buen alumno", "Ask the coach 10 questions": "Hazle 10 preguntas al coach",
    "Safe and sound": "Sano y salvo", "Turn on the automatic weekly backup": "Activa la copia de seguridad semanal automática",
    "Double shift": "Doble turno", "Two treadmill sessions on the same day": "Dos sesiones de cinta el mismo día", "Night owl": "Búho nocturno", "A treadmill walk after midnight": "Un paseo en la cinta después de medianoche",
    "Early bird": "Madrugador", "A treadmill walk before 7 in the morning": "Un paseo en la cinta antes de las 7 de la mañana", "Lucky sevens": "Sietes de la suerte", "Exactly 7,777 steps in a day": "Exactamente 7.777 pasos en un día",
    "Palindrome": "Capicúa", "A day's steps read the same backwards, like 12,321": "Los pasos de un día se leen igual al revés, como 12.321", "Bang on": "Clavado", "A weigh-in of an exact whole number of kilos": "Una pesada de un número exacto de kilos",
    "Christmas walk": "Paseo de Navidad", "A walk on Christmas Day": "Un paseo el día de Navidad", "New year, new me": "Año nuevo, vida nueva", "Weigh in on the 1st of January": "Pésate el 1 de enero",
    "Comeback": "La vuelta", "Weigh in again after two weeks or more away": "Vuelve a pesarte tras dos semanas o más sin hacerlo",
    "Walk all of {} ({} → {}, {} km), with your steps or on the treadmill": "Recorre toda la ruta {} ({} → {}, {} km), con tus pasos o en la cinta",

    // ---------- Settings ----------
    "You": "Tú", "Mine": "Míos", "All of us": "Todos", "{} badges": "{} logros", "{} you have too": "{} los tienes tú también", "On this PC: only you see this.": "En este PC: solo lo ves tú.", "👥 At a glance": "👥 De un vistazo", "🌐 Online friends: only what they share.": "🌐 Amigos en línea: solo lo que comparten.", "km this week": "km esta semana", "🥊 {} is {} km ahead of you this week (about {} steps). A walk this evening?": "🥊 {} te lleva {} km esta semana (unos {} pasos). ¿Un paseo esta tarde?", "🥊 In the evening, tell me if someone is ahead of me in this week's duel": "🥊 Por la tarde, avísame si alguien me lleva ventaja en el duelo de la semana", "Halfway hug": "Abrazo a medio camino", "Meet someone on the road between your homes": "Encuéntrate con alguien en el camino entre vuestras casas", "Three meetings": "Tres encuentros", "Meet 3 people on the roads between your homes": "Encuéntrate con 3 personas en los caminos entre vuestras casas", "There and back": "Ida y vuelta", "Meet someone between your homes, then both walk back home": "Encuéntrate con alguien entre vuestras casas y volved los dos a casa", "A long way for a hug": "Mucho camino para un abrazo", "Meet someone on a road of 1,000 km or more": "Encuéntrate con alguien en un camino de 1.000 km o más", "Measuring the road…": "Midiendo el camino…", "Round trip done": "Ida y vuelta hecha", "You {} km, {} {} km": "Tú {} km, {} {} km", "Met on {}": "Os encontrasteis el {}", "💡 Choose a folder inside Google Drive or OneDrive (with their app on this PC): the backups go to the cloud by themselves, so nothing is lost if this PC breaks.": "💡 Elige una carpeta dentro de Google Drive o OneDrive (con su app en este PC): las copias suben solas a la nube y no se pierde nada si este PC se estropea.", "Weight, last 30 days": "Peso, últimos 30 días", "30 days": "30 días", "🚶 Remind me to get up after": "🚶 Recuérdame levantarme después de", "minutes at the computer": "minutos en el ordenador", "Counts while you use the keyboard or mouse; a 5-minute break starts it again. Not between 22:00 and 08:00. Needs the app open or in the tray.": "Cuenta mientras usas el teclado o el ratón; un descanso de 5 minutos lo pone a cero. No entre las 22:00 y las 08:00. Necesita la app abierta o en la bandeja.", "Team goal this week": "Reto de equipo esta semana", "Km for all of us together": "Km entre todos", "No goal yet this week.": "Aún no hay reto esta semana.", "🎯 Set one for everyone": "🎯 Poner uno para todos", "Done!": "¡Conseguido!", "🎯 Team goal reached: {} km together!": "🎯 ¡Reto de equipo conseguido: {} km entre todos!", "🎯 Team goal: {} km this week. Everyone sees it.": "🎯 Reto de equipo: {} km esta semana. Lo ven todos.", "Enter the km.": "Escribe los km.", "Between our homes": "Entre nuestras casas", "On the way back": "De vuelta", "Round trip {}": "Ida y vuelta {}", "{} km to go": "Faltan {} km", "You {} km · {} {} km, since {}": "Tú {} km · {} {} km, desde el {}", "🤝 You met {}! Now the way back.": "¡🤝 Os habéis encontrado con {}! Ahora, la vuelta.", "🏠 Back home with {}: a whole round trip!": "🏠 De vuelta a casa con {}: ¡ida y vuelta entera!", "🏠 Your town": "🏠 Tu pueblo", "Town or city": "Pueblo o ciudad", "🔎 Find": "🔎 Buscar", "With each friend who says their town too, there's a road between your homes: what you both walk brings you closer. Only the town is shared, never your address.": "Con cada amigo que diga también su pueblo, hay un camino entre vuestras casas: lo que andáis los dos os acerca. Solo se comparte el pueblo, nunca tu dirección.", "Nothing found: try the town's name with its country.": "No se ha encontrado: prueba con el nombre del pueblo y su país.", "The search needs internet.": "La búsqueda necesita internet.", "🏠 Saved: {}": "🏠 Guardado: {}", "Removed.": "Quitado.", "Last week together": "La semana pasada, juntos", "Together: {} km": "Juntos: {} km", "🏆 Badges earned": "🏆 Logros conseguidos", "📋 Copy as a picture": "📋 Copiar como imagen", "💾 Save the picture…": "💾 Guardar la imagen…", "Close until next Monday": "Cerrar hasta el lunes que viene", "🧸 Simple mode: only Today, steps and your route, exercise and badges": "🧸 Modo sencillo: solo Hoy, pasos y tu ruta, ejercicio y logros", "🧭 Who's where": "🧭 Quién va por dónde", "Level with you": "Vais a la par", "{} km ahead of you": "Te lleva {} km", "{} km behind you": "Va {} km detrás de ti", "Saved for {}.": "Guardado para {}.", "Enter a weight in kg.": "Escribe un peso en kg.", "Enter the steps.": "Escribe los pasos.", "Showing {}'s day. Weight and steps are saved for them; for the rest,": "Viendo el día de {}. El peso y los pasos se guardan para esa persona; para lo demás,", "latest:": "último:", "Online": "En línea", "Whose day": "De quién es el día", "Showing {}'s day. To change it,": "Viendo el día de {}. Para cambiarlo,", "open their profile": "abre su perfil", "and": "y", "Km walked this week: steps (with each one's stride) and treadmill.": "Km andados esta semana: pasos (con la zancada de cada uno) y cinta.", "🌍 World map": "🌍 Mapa del mundo", "🛰 World satellite": "🛰 Satélite del mundo", "Up to 3,000 pictures a time: on a long route the closest zooms are left out.": "Hasta 3.000 imágenes cada vez: en una ruta larga se quedan fuera los niveles más cercanos.", "The world satellite is less sharp up close than the IGN's.": "El satélite del mundo se ve menos nítido de cerca que el del IGN.", "📱 Your phone": "📱 Tu móvil", "Weigh yourself in the bathroom, or log today's steps or an exercise, from your phone. It reaches this app the next time this PC is on.": "Pésate en el baño, o apunta los pasos de hoy o un ejercicio, desde el móvil. Llega a esta app la próxima vez que este PC esté encendido.", "Scan it with your phone's camera": "Escanéalo con la cámara del móvil", ", then add the page to your home screen (browser menu → Add to Home screen).": " y añade la página a la pantalla de inicio (menú del navegador → Añadir a pantalla de inicio).", "Or send yourself the link. It's yours only: anyone with it can add to your data.": "O mándate el enlace. Es solo tuyo: quien lo tenga puede añadir a tus datos.", "📋 Copy the link": "📋 Copiar el enlace", "🔄 Look now": "🔄 Mirar ahora", "Last from the phone:": "Lo último del móvil:", "📱 Set up my phone": "📱 Preparar mi móvil", "QR code for your phone": "Código QR para tu móvil", "Stop the phone page? Its link stops working; a new one can be made any time.": "¿Parar la página del móvil? Su enlace deja de funcionar; puedes hacer otro cuando quieras.", "📋 Link copied: send it to yourself (WhatsApp, email) and open it on your phone.": "📋 Enlace copiado: mándatelo (WhatsApp, correo) y ábrelo en el móvil.", "Nothing new from the phone.": "Nada nuevo del móvil.", "📱 From your phone: {}": "📱 Desde tu móvil: {}", "from": "de", "Share with the people you walk with": "Compartir con quienes caminas", "Shared with the people you walk with: click to stop": "Compartida con quienes caminas: pulsa para dejar de compartir", "changed the route": "ha cambiado la ruta", "made a route:": "ha creado una ruta:", "🗺️ {} changed the route {}. It's on your route card: Update or No.": "🗺️ {} ha cambiado la ruta {}. Está en tu tarjeta de la ruta: Actualizar o No.", "🗺️ {} made a route: {}. It's on your route card: Add or No.": "🗺️ {} ha creado una ruta: {}. Está en tu tarjeta de la ruta: Añadir o No.", "🗺️ {} is up to date.": "🗺️ {} está al día.", "🗺️ {} is in your routes now: pick it in the route list to walk it.": "🗺️ {} ya está en tus rutas: elígela en la lista para andarla.", "👫 {} is shared: the people you walk with can add it.": "👫 {} está compartida: quienes caminan contigo pueden añadirla.", "{} is not shared any more. Whoever added it keeps it.": "{} ya no se comparte. Quien la añadió la conserva.", "🛰 Satellite (IGN)": "🛰 Satélite (IGN)", "🗾 Map (IGN)": "🗾 Mapa (IGN)", "🏘 Streets (IGN)": "🏘 Calles (IGN)", "Save this route's map to see it with no internet": "Guardar el mapa de esta ruta para verlo sin internet", "Stop saving the map?": "¿Dejar de guardar el mapa?", "This map is already saved: it shows with no internet.": "Este mapa ya está guardado: se ve sin internet.", "Save the map {} of this route on this PC?": "¿Guardar el mapa {} de esta ruta en este PC?", "{} pictures, about {} MB. It can take a few minutes; you can keep using the app.": "{} imágenes, unos {} MB. Puede tardar unos minutos; puedes seguir usando la app.", "Only Spain: the IGN has no maps of other countries.": "Solo España: el IGN no tiene mapas de otros países.", "A map is already being saved.": "Ya se está guardando un mapa.", "Stopped. {} of {} pictures saved; ⬇️ again carries on.": "Parado. {} de {} imágenes guardadas; ⬇️ otra vez sigue.", "✓ Map saved: {} shows with no internet.": "✓ Mapa guardado: {} se ve sin internet.", "({} pictures failed; ⬇️ again tries them.)": "({} imágenes fallaron; ⬇️ otra vez las intenta.)", "Switch to this person": "Cambiar a esta persona", "Open": "Abrir", "No weigh-in yet": "Aún sin pesarse", "No exercise today": "Hoy sin ejercicio", "session today": "sesión hoy", "sessions today": "sesiones hoy", "A badge from their app": "Un logro de su app", "You too ✓": "Tú también ✓", "You: not yet": "Tú: aún no", "No badges shared yet.": "Aún no comparte logros.", "👥 Zoom to us": "👥 Acercar a nosotros", "Ctrl + wheel to zoom the map": "Ctrl + rueda para acercar el mapa", "Zoom in on where you all are": "Acercar el mapa a donde estáis todos", "The whole route": "La ruta entera", "At {}": "En {}", "Between {} and {}": "Entre {} y {}", "At the finish": "En la meta", "Level with you.": "Vais a la par.", "{} km ahead of you.": "Te lleva {} km.", "{} km behind you.": "Va {} km detrás de ti.", "Km {} · {} m high": "Kilómetro {} · {} m de altura", "Km {}": "Kilómetro {}", "Your name (for reports)": "Tu nombre (para los informes)", "✨ Run the first-time setup again": "✨ Repetir la configuración inicial", "Height (cm)": "Altura (cm)",
    "Saved for {}: {} kg ✓": "Guardado para {}: {} kg ✓", "Saved for {}: {} steps ✓": "Guardado para {}: {} pasos ✓", "Type today's steps": "Escribe los pasos de hoy", "Type your weight": "Escribe tu peso", "Your weight": "Tu peso", "Last time: {} kg": "La última vez: {} kg", "Today's total (it replaces what's there)": "El total de hoy (sustituye lo que hay)", "Saved: {} kg ✓": "Guardado: {} kg ✓", "Saved: {} steps ✓": "Guardado: {} pasos ✓", "Expand": "Expandir", "Minimise": "Minimizar", "Reset layout": "Volver a colocar", "Put the panels back where they were": "Devuelve los paneles a su sitio", "Zoom in": "Acercar", "Zoom out": "Alejar", "Level": "Nivel", "Good morning": "Buenos días", "Good afternoon": "Buenas tardes", "Good evening": "Buenas noches", "{} points · {} to level {}": "{} puntos · {} para el nivel {}", "Import your steps": "Importa tus pasos", "of {} steps": "de {} pasos", "day in a row": "día seguido", "days in a row": "días seguidos", "last: {}": "último: {}", "in a week": "en una semana", "about {} steps": "unos {} pasos", "🌲 Adventure": "🌲 Aventura", "☀️ Clean": "☀️ Limpio", "🌌 Night": "🌌 Noche", "🌅 Sunset": "🌅 Atardecer", "🎨 Theme": "🎨 Tema",
    "Report": "Informe", "📄 Report": "📄 Informe", "Make a PDF progress report": "Crea un informe en PDF de tu progreso", "🔊 Voice (for the routine)": "🔊 Voz (para la tabla)", "Claude (reading a scale or treadmill photo)": "Claude (leer la foto de la báscula o de la cinta)",
    "👣 Steps and your weight": "👣 Pasos y tu peso", "Week by week: green bars are your average steps a day (darker at your goal), the orange line your average weight that week.": "Semana a semana: las barras verdes son tus pasos medios al día (más oscuras si llegaste a la meta) y la línea naranja tu peso medio de esa semana.", "In your more active weeks ({}+ steps a day) your weight changed {} kg a week; in the others, {} kg.": "En tus semanas más activas ({}+ pasos al día) tu peso cambió {} kg por semana; en las demás, {} kg.", "A few more weeks of steps and weigh-ins and this will tell you how your steps move your weight.": "Con unas semanas más de pasos y pesajes, aquí verás cómo tus pasos mueven tu peso.", "A step goal that fits you": "Una meta de pasos a tu medida", "You're walking more than your goal: {} steps a day over the last 2 weeks. A goal of {} would keep it a challenge.": "Andas más que tu meta: {} pasos al día en las últimas 2 semanas. Una meta de {} seguiría siendo un reto.", "Your last 2 weeks: {} steps a day. A goal of {} is a little above that, so you can reach it more often and build from there.": "Tus últimas 2 semanas: {} pasos al día. Una meta de {} está un poco por encima, así llegarás más a menudo y podrás ir subiendo.", "Now: {}.": "Ahora: {}.", "Use {} steps": "Usar {} pasos", "Step goal: {} a day.": "Meta de pasos: {} al día.",
    "Famous walks in Spain": "Rutas famosas de España", "Los Cahorros de Monachil": "Los Cahorros de Monachil", "Vía Verde del Aceite": "Vía Verde del Aceite", "Camino del Norte": "Camino del Norte", "Back in Monachil": "De vuelta en Monachil", "Puente colgante": "Puente colgante",
    "Height is used for your BMI and waist-to-height ratio.": "La altura se usa para tu IMC y la relación cintura/altura.", "Language": "Idioma",
    "The app's language, and the coach's answers and voice.": "El idioma de la app, y de las respuestas y la voz del coach.",
    "Weight goal": "Objetivo de peso", "Starting weight (kg)": "Peso inicial (kg)", "Start date": "Fecha de inicio", "Goal (kg)": "Objetivo (kg)", "Daily goals": "Objetivos diarios",
    "Treadmill session (min)": "Sesión de cinta (min)", "Treadmill per week (km)": "Cinta por semana (km)", "Not sure what to aim for? Ask your coach; these are starting points.": "¿No sabes qué objetivo poner? Pregunta a tu coach; esto es un punto de partida.",
    "Scale photos folder": "Carpeta de fotos de la báscula", "Folder": "Carpeta", "\"Check folder for new photos\" on the Weight tab looks here.": "\"Buscar fotos nuevas en la carpeta\" de la pestaña Peso mira aquí.",
    "Walking": "Andar", "I use a treadmill (show the Treadmill card on the Activity tab)": "Uso una cinta (mostrar la tarjeta Cinta en Actividad)",
    "Turn this on if no phone app (like Samsung Health) counts your steps. If it does, leave it off so treadmill steps aren't counted twice.": "Actívalo si ninguna app del móvil (como Samsung Health) cuenta tus pasos. Si lo hace, déjalo apagado para no contar dos veces los pasos de la cinta.",
    "Animations": "Animaciones", "🥗 Show the Food diary (meals, foods and nutrients)": "🥗 Mostrar el diario de comidas (comidas, alimentos y nutrientes)", "Show animations even if Windows has animation effects turned off": "Mostrar animaciones aunque Windows tenga los efectos de animación apagados",
    "The treadmill walker, confetti and moving charts. Windows' own switch is in Settings → Accessibility → Visual effects → Animation effects.": "El caminante de la cinta, el confeti y los gráficos que se mueven. El interruptor de Windows está en Configuración → Accesibilidad → Efectos visuales → Efectos de animación.",
    "Reminders": "Recordatorios", "Remind me every day at": "Recuérdamelo cada día a las",
    "Shows a Windows notification if you haven't weighed in or logged your steps yet. Reminders keep the app running in the system tray (next to the clock) when you close the window.": "Muestra un aviso de Windows si aún no te has pesado o no has apuntado tus pasos. Los recordatorios mantienen la app en la bandeja del sistema (junto al reloj) al cerrar la ventana.",
    "Keep running in the tray when I close the window": "Seguir en la bandeja al cerrar la ventana", "Start with Windows (in the tray)": "Abrir al iniciar Windows (en la bandeja)",
    "Once a week: my week in review": "Una vez por semana: el resumen de mi semana", "Shown on Monday, or the first time you open the app that week.": "Se muestra el lunes, o la primera vez que abres la app esa semana.",
    "Once a week, remind me to import my Samsung Health steps if I haven't for 7 days": "Una vez por semana, recuérdame importar mis pasos de Samsung Health si llevo 7 días sin hacerlo",
    "Coach AI": "IA del coach", "Local AI on this PC or your network: free and private": "IA local en este PC o tu red: gratis y privada", "Claude (Anthropic): better answers, about 2–4 US cents a question": "Claude (Anthropic): mejores respuestas, unos 2–4 céntimos de dólar por pregunta",
    "Local AI address": "Dirección de la IA local", "Model": "Modelo", "(first one found)": "(el primero que encuentre)", "Find models": "Buscar modelos", "Looking…": "Buscando…",
    "Works with Ollama (": "Funciona con Ollama (", "), llama-swap or llama.cpp (": "), llama-swap o llama.cpp (", ") and LM Studio (": ") y LM Studio (",
    "). Small local models give simpler answers and can get numbers wrong.": "). Los modelos locales pequeños dan respuestas más simples y pueden equivocarse con los números.",
    "Found {} models. Pick one and click Save settings.": "Encontrados {} modelos. Elige uno y pulsa Guardar ajustes.", "Found 1 model. Pick one and click Save settings.": "Encontrado 1 modelo. Elígelo y pulsa Guardar ajustes.", "The server has no chat models yet.": "El servidor aún no tiene modelos de chat.",
    "Coach voice (🔊 Speak)": "Voz del coach (🔊 Hablar)", "A natural voice (Paradee) that runs on this PC: free and private.": "Una voz natural (Paradee) que funciona en este PC: gratis y privada.",
    "Voice": "Voz", "▶ Try it": "▶ Probar", "Getting ready…": "Preparando…", "Speaking…": "Hablando…",
    "The voice downloads once (8.5 MB) the first time it speaks, then works offline.": "La voz se descarga una vez (8,5 MB) la primera vez que habla; después funciona sin internet.",
    "Voice ready ✓ It works offline.": "Voz lista ✓ Funciona sin internet.", "Voice downloaded ✓ It works offline.": "Voz descargada ✓ Funciona sin internet.",
    "Downloading the voice… {}% (once only, 8.5 MB)": "Descargando la voz… {}% (solo una vez, 8,5 MB)",
    "The voice couldn't start: {}. Check your internet for the first download, then try again.": "La voz no ha podido arrancar: {}. Mira si hay internet para la primera descarga y vuelve a probar.",
    "Save settings": "Guardar ajustes", "Saved ✓": "Guardado ✓", "Reminders keep the app in the tray, so that's switched on too": "Los recordatorios mantienen la app en la bandeja, así que eso también se ha activado",
    "Claude (photo reading, and the coach if you pick Claude)": "Claude (leer fotos, y el coach si eliges Claude)",
    "\"✨ Read weight\" (and the coach, if you pick Claude above) uses Claude, Anthropic's AI, on your own Anthropic account: about 1–2 US cents per photo and 2–4 cents per coach question. Each question sends a summary of your data to Anthropic; each photo reading sends that photo. Always check a read weight before saving it.":
      "\"✨ Leer el peso\" (y el coach, si eliges Claude arriba) usa Claude, la IA de Anthropic, con tu propia cuenta de Anthropic: unos 1–2 céntimos de dólar por foto y 2–4 por pregunta al coach. Cada pregunta envía un resumen de tus datos a Anthropic; cada lectura envía esa foto. Comprueba siempre el peso leído antes de guardarlo.",
    "No key saved.": "No hay clave guardada.", "Key saved": "Clave guardada", "Anthropic API key": "Clave de API de Anthropic", "Save key": "Guardar clave", "Remove key": "Quitar clave", "Remove the saved API key?": "¿Quitar la clave de API guardada?",
    "Get a key at": "Consigue una clave en", ". It's stored encrypted on this PC only. If you've signed in on this PC with the Anthropic command-line tool (": ". Se guarda cifrada solo en este PC. Si has iniciado sesión en este PC con la herramienta de línea de comandos de Anthropic (", "), you don't need a key.": "), no necesitas clave.",
    "Your data": "Tus datos", "💾 Back up everything": "💾 Copia de seguridad de todo", "Restore a backup…": "Restaurar una copia…", "📊 Export to Excel": "📊 Exportar a Excel", "Open data folder": "Abrir la carpeta de datos",
    "Your data is saved in {}": "Tus datos se guardan en {}", "Back up automatically once a week": "Copia de seguridad automática una vez por semana", "No folder chosen yet.": "Aún no has elegido carpeta.",
    "Choose folder…": "Elegir carpeta…", "Back up now": "Copiar ahora", "Automatic backup is off.": "La copia automática está apagada.", "The first backup is made in a moment.": "La primera copia se hace en un momento.", "Backing up…": "Haciendo copia…",
    "Last automatic backup: {}, {}": "Última copia automática: {}, {}", ". Next one in about {} days.": ". La siguiente en unos {} días.", "Backup saved": "Copia guardada", "Backup saved: {}": "Copia guardada: {}", "Backup restored": "Copia restaurada", "Saved: {}": "Guardado: {}",
    "The backup folder isn't there: {}. Is the drive connected?": "La carpeta de copias no está: {}. ¿Está conectado el disco?", "The automatic backup failed: {}": "Falló la copia automática: {}",
    "Pick a folder on another drive or one that syncs to the cloud (Google Drive, OneDrive), so a broken PC can't take your data with it. The newest 6 automatic backups are kept.": "Elige una carpeta en otro disco o una que se sincronice con la nube (Google Drive, OneDrive), para que un PC roto no se lleve tus datos. Se guardan las 6 copias automáticas más recientes.",
    "A backup is one file with all your weigh-ins, photos, activity, food diary, recipes and settings. Keep a copy on a USB stick or cloud drive.": "Una copia es un archivo con todas tus pesadas, fotos, actividad, diario de comidas, recetas y ajustes. Guarda una copia en un USB o en la nube.",
    "About": "Acerca de", "Version {}": "Versión {}", "Version {} (development)": "Versión {} (desarrollo)",
    "Updates download by themselves. Use the button at the top of the window to check now or to restart into a new version.": "Las actualizaciones se descargan solas. Usa el botón de arriba para buscar ahora o reiniciar con una versión nueva.",
    "Food data: USDA FoodData Central (SR Legacy), public domain. Source code:": "Datos de alimentos: USDA FoodData Central (SR Legacy), dominio público. Código fuente:",
    "up to date (checked {})": "al día (comprobado a las {})", "last check failed: {}": "falló la última comprobación: {}", "downloading an update…": "descargando una actualización…", "version {} is ready to install": "la versión {} está lista para instalar", "checking…": "comprobando…",
    "You have the latest version": "Tienes la última versión", "Updates only work in the installed app": "Las actualizaciones solo funcionan en la app instalada",
    "Version {} is ready. Click the green button at the top to restart.": "La versión {} está lista. Pulsa el botón verde de arriba para reiniciar.",
    "Heart · US woman (best)": "Heart · mujer, EE. UU. (la mejor)", "Bella · US woman": "Bella · mujer, EE. UU.", "Nicole · US woman, soft": "Nicole · mujer, EE. UU., suave", "Sarah · US woman": "Sarah · mujer, EE. UU.",
    "Michael · US man": "Michael · hombre, EE. UU.", "Fenrir · US man": "Fenrir · hombre, EE. UU.", "Puck · US man": "Puck · hombre, EE. UU.", "Emma · UK woman": "Emma · mujer, Reino Unido", "Isabella · UK woman": "Isabella · mujer, Reino Unido",
    "George · UK man": "George · hombre, Reino Unido", "Fable · UK man": "Fable · hombre, Reino Unido",

    // ---------- coach report dialog ----------
    "Coach report": "Informe para el coach", "A PDF summary of your progress (weight, steps, water": "Un resumen en PDF de tu progreso (peso, pasos, agua", "and measurements) like the one you made for your coach.": "y medidas) como el que hiciste para tu coach.",
    "From": "Desde", "To": "Hasta", "1 week": "1 semana", "4 weeks": "4 semanas", "12 weeks": "12 semanas", "Your name": "Tu nombre", "Coach (optional)": "Coach (opcional)",
    "Questions or notes for your coach (optional)": "Preguntas o notas para tu coach (opcional)", "Create PDF": "Crear PDF", "Building the PDF…": "Creando el PDF…", "Saved and opened ✓": "Guardado y abierto ✓",
    "'From' must be before 'To'": "'Desde' debe ser antes que 'Hasta'", "Reports work in the desktop app": "Los informes funcionan en la app de escritorio",
    // the report itself
    "Progress report": "Informe de progreso", "made {}": "hecho el {}", "Weight now": "Peso actual", "Change this period": "Cambio en este periodo", "Lost since {}": "Perdido desde el {}",
    "from {} kg · goal {} kg": "desde {} kg · objetivo {} kg", "Average steps": "Media de pasos", "Highlights": "Lo más destacado", "Weigh-in": "Pesada", "Avg weight (kg)": "Peso medio (kg)",
    "Water (glasses/day)": "Agua (vasos/día)", "Body measurements (cm)": "Medidas corporales (cm)", "Questions and notes": "Preguntas y notas",
    "Made with Weight Tracker. Weights are from the scale (morning reading used for daily averages); steps and water as logged.": "Hecho con Weight Tracker. Pesos de la báscula (se usa la pesada de la mañana para las medias); pasos y agua según se apuntaron.",

    // ---------- first-time setup ----------
    "Welcome to Weight Tracker!": "¡Bienvenido a Weight Tracker!",
    "A minute of setup and you're ready: your height, weight and goal, how you walk, and your daily goals. You can change everything later in Settings.": "Un minuto de configuración y listo: tu altura, peso y objetivo, cómo andas y tus objetivos diarios. Puedes cambiarlo todo después en Ajustes.",
    "What should I call you?": "¿Cómo te llamo?", "(optional)": "(opcional)", "Moving from another computer? Restore a backup": "¿Vienes de otro ordenador? Restaura una copia", "Let's start →": "Empezar →", "Skip setup": "Saltar la configuración",
    "Your first name": "Tu nombre", "About you": "Sobre ti", "Weight today (kg)": "Peso de hoy (kg)", "Your weight today becomes your starting point, so you can see how far you've come.": "Tu peso de hoy será tu punto de partida, para que veas cuánto has avanzado.",
    "← Back": "← Atrás", "Next →": "Siguiente →", "Your goal": "Tu objetivo", "Goal weight (kg)": "Peso objetivo (kg)", "How do you walk?": "¿Cómo andas?", "Do you use a treadmill at home?": "¿Usas una cinta en casa?",
    "Yes": "Sí", "No": "No", "I walk on a treadmill": "Ando en una cinta", "I walk outside or around": "Ando por la calle o por ahí", "Does your phone or watch count your steps?": "¿Tu móvil o reloj cuenta tus pasos?",
    "Samsung Health, Google Fit…": "Samsung Health, Google Fit…", "I'll type them or use the treadmill": "Los apuntaré o usaré la cinta", "Daily step goal": "Objetivo de pasos diario",
    "Your treadmill steps will count as your daily steps.": "Los pasos de la cinta contarán como tus pasos diarios.", "Your phone already counts your treadmill steps, so they won't be counted twice.": "Tu móvil ya cuenta los pasos de la cinta, así que no se contarán dos veces.",
    "Your steps will move you along a virtual walk, like the Camino de Santiago.": "Tus pasos te harán avanzar por un paseo virtual, como el Camino de Santiago.",
    "Good starting points. Change them any time in Settings, or ask the coach.": "Buenos puntos de partida. Cámbialos cuando quieras en Ajustes, o pregunta al coach.",
    "Remind me to weigh in every morning at": "Recuérdame pesarme cada mañana a las", "Finish ✓": "Terminar ✓", "All set!": "¡Todo listo!", "All set, {}!": "¡Todo listo, {}!", "Here's how to get going:": "Así puedes empezar:",
    ": weigh in each morning, before breakfast. A photo of the scale works too.": ": pésate cada mañana, antes de desayunar. También vale una foto de la báscula.",
    ": press ▶ Start walking when you step on the treadmill.": ": pulsa ▶ Empezar a andar cuando te subas a la cinta.", ": add your steps each day, or import them from your phone's health app.": ": apunta tus pasos cada día, o impórtalos de la app de salud del móvil.",
    ": ask anything about your progress. It runs on a free AI program; the Coach tab shows you how to set it up.": ": pregúntale lo que quieras sobre tu progreso. Funciona con un programa de IA gratuito; la pestaña Coach te explica cómo prepararlo.",
    ": badges unlock as you go. Some are secret…": ": las medallas se desbloquean sobre la marcha. Algunas son secretas…", "Start ✓": "Empezar ✓",
    "You can set your goals any time in Settings": "Puedes poner tus objetivos cuando quieras en Ajustes", "Backup restored. Welcome back!": "Copia restaurada. ¡Bienvenido de nuevo!",
    "Healthy range for your height: {}–{} kg (BMI 18.5–25).": "Rango saludable para tu altura: {}–{} kg (IMC 18,5–25).",
  };

  // ---------- lookup ----------
  const exact = new Map(), pats = [];
  const esc = s => s.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  for (const [k, v] of Object.entries(ES)) {
    if (!k.includes("{}")) { exact.set(k, v); continue; }
    const re = new RegExp("^" + k.split("{}").map(esc).join("(.+?)") + "$");
    pats.push([re, v, k.replace(/\{\}/g, "").length]);
  }
  pats.sort((a, b) => b[2] - a[2]);   // the most specific first, so "{} km" doesn't swallow "{} km · next: {}"
  function tr(s) {
    if (LANG !== "es" || !s) return s;
    const t = s.replace(/\s+/g, " ").trim();
    if (!t || !/[A-Za-z]/.test(t)) return s;
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
    let out = exact.get(t);
    if (out == null) for (const [re, v] of pats) {
      const m = t.match(re); if (!m) continue;
      let i = 0;
      const vals = m.slice(1).map(x => exact.get(x) ?? x);
      out = v.replace(/\{(\d?)\}/g, (_, n) => vals[n ? n - 1 : i++] ?? "");
      break;
    }
    return out == null ? s : lead + out + trail;
  }
  window.tr = tr;
  window.t = s => tr(s);
  if (LANG !== "es") return;

  // ---------- dates and numbers the Spanish way ----------
  for (const [proto, names] of [[Date.prototype, ["toLocaleDateString", "toLocaleTimeString", "toLocaleString"]], [Number.prototype, ["toLocaleString"]]])
    for (const n of names) { const orig = proto[n]; proto[n] = function (loc, opt) { return orig.call(this, loc === undefined ? "es-ES" : loc, opt); }; }

  // ---------- the page: translate texts and tooltips as they appear ----------
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  const skip = el => !el || el.closest("script, style, textarea, [data-notr], .msg");
  const done = new WeakMap();
  // 0.88 → 0,88; leaves versions (1.14.0) and Spanish thousands (12.500, made by toLocaleString) alone
  const comma = s => s.replace(/(^|[^\d.v])(\d+)\.(\d+)(?![\d.])/g, (m, a, i, f) => f.length === 3 && i !== "0" && i.length <= 3 ? m : `${a}${i},${f}`);
  function textNode(n) {
    if (done.get(n) === n.nodeValue || skip(n.parentElement)) return;
    const v = comma(tr(n.nodeValue));
    if (v !== n.nodeValue) n.nodeValue = v;
    done.set(n, n.nodeValue);
  }
  function attrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
  }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1 || skip(root)) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n; (n = w.nextNode());) n.nodeType === 3 ? textNode(n) : attrs(n);
  }
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "characterData") textNode(m.target);
      else if (m.type === "attributes") { if (!skip(m.target)) attrs(m.target); }
      else for (const n of m.addedNodes) walk(n);
    }
  });
  const start = () => { walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); document.title = tr(document.title); };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  // pop-ups that aren't part of the page
  const conf = window.confirm, al = window.alert;
  window.confirm = m => conf(String(m).split("\n").map(tr).join("\n"));
  window.alert = m => al(String(m).split("\n").map(tr).join("\n"));
  if (window.Notification) {
    const N = window.Notification;
    window.Notification = class extends N { constructor(title, o = {}) { super(tr(title), { ...o, body: tr(o.body || "") }); } };
    window.Notification.permission = N.permission;
  }
})();
