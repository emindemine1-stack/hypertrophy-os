// ============================================================================
// HYPERTROPHY OS — Complete Russian (RU) & Turkish (TR) UI Dictionaries
// Keyed by the canonical English string passed to tr(de, en), plus dynamic
// pattern translators for interpolated strings.
// ============================================================================

export const RU_DICT: Record<string, string> = {
  // Navigation & Global
  'Main navigation': 'Главная навигация',
  Volume: 'Объём',
  Profile: 'Профиль',
  Language: 'Язык',
  'Select language': 'Выбрать язык',
  Close: 'Закрыть',
  Cancel: 'Отмена',
  Save: 'Сохранить',
  Delete: 'Удалить',
  Edit: 'Изменить',
  Done: 'Готово',
  Back: 'Назад',
  Next: 'Далее',
  Add: 'Добавить',
  Create: 'Создать',
  Reset: 'Сброс',
  Search: 'Поиск',
  Active: 'Активно',
  ACTIVE: 'АКТИВНО',
  active: 'активно',
  Off: 'Выкл',
  All: 'Все',
  Default: 'По умолчанию',
  Skip: 'Пропустить',
  Confirm: 'Подтвердить',
  Discard: 'Отменить',
  Today: 'Сегодня',
  Yesterday: 'Вчера',
  Days: 'Дни',
  Day: 'День',
  day: 'день',
  days: 'дней',
  d: 'д',
  wk: 'нед',
  wks: 'нед',
  Sets: 'Подходы',
  Set: 'Подход',
  S: 'П',
  sets: 'подх.',
  Reps: 'Повторы',
  REPS: 'ПОВТ.',
  reps: 'повт.',
  Rest: 'Отдых',
  rest: 'отдых',
  Notes: 'Заметки',
  Loading: 'Загрузка',
  Optional: 'Необязательно',
  General: 'Общее',
  Manual: 'Вручную',
  Preview: 'Превью',
  Play: 'Воспроизвести',
  Pause: 'Пауза',
  Paused: 'Пауза',
  Remove: 'Удалить',
  delete: 'удалить',
  Select: 'Выбрать',
  Deselect: 'Снять выбор',
  SELECTED: 'ВЫБРАНО',
  Saved: 'Сохранено',
  Tip: 'Совет',
  Step: 'Шаг',
  Setup: 'Настройка',
  Explain: 'Гид',
  Check: 'Проверить',
  Lookup: 'Найти',
  Log: 'Записать',
  LOG: 'ЗАПИСАТЬ',
  TOTAL: 'ИТОГО',
  left: 'осталось',
  complete: 'выполнено',
  around: 'около',
  evaluated: 'оценено',
  ex: 'упр.',
  exercise: 'упражнение',
  exercises: 'упражнений',
  direct: 'прямых',
  indirect: 'косвенных',
  caf: 'коф.',

  // Onboarding
  'Your clean slate.': 'Твой чистый старт.',
  'Your nutrition goal.': 'Твоя цель по питанию.',
  'No account, no prescribed plans. Your data stays private on your device.':
    'Без аккаунта и навязанных планов. Все данные остаются приватно на твоём устройстве.',
  'Calculates your starting budget. You can build your own workout split freely in the Workout tab.':
    'Рассчитывает стартовый бюджет. Свой сплит тренировок ты свободно соберёшь во вкладке Workout.',
  'Your profile': 'Твой профиль',
  'Quick setup — everything stays 100% local on your device.':
    'Быстрая настройка — все данные хранятся локально на твоём устройстве.',
  'First name (optional)': 'Имя (необязательно)',
  'e.g. Alex': 'напр. Алекс',
  'Current weight in kg': 'Текущий вес (кг)',
  'Start weight (kg)': 'Начальный вес (kg)',
  'Weight (kg)': 'Вес (кг)',
  'Current (kg)': 'Текущий (кг)',
  'Height (cm)': 'Рост (см)',
  Age: 'Возраст',
  Sex: 'Пол',
  Male: 'Муж.',
  Female: 'Жен.',
  'Your goal': 'Твоя цель',
  Goal: 'Цель',
  Cut: 'Сушка',
  Maintain: 'Поддержание',
  Maintenance: 'Поддержание',
  Bulk: 'Набор',
  Gentle: 'Мягко',
  Moderate: 'Умеренно',
  Faster: 'Быстрее',
  Sedentary: 'Низкая',
  'Very high': 'Очень высокая',
  '<5k': '<5 тыс.',
  '<5k steps': '<5 тыс. шагов',
  NEAT: 'NEAT',
  'Daily activity (steps)': 'Дневная активность (шаги)',
  'Daily activity (NEAT)': 'Дневная активность (NEAT)',
  'Starting daily target': 'Стартовая дневная цель',
  'Start HYPERTROPHY': 'Запустить HYPERTROPHY',
  'Get Started': 'Начать',
  'Get started': 'Начать',
  'Basic stats': 'Основные данные',
  'Have a backup?': 'Есть бэкап?',
  'Restore a JSON backup from another device': 'Восстановить JSON-бэкап с другого устройства',
  'Profile ready': 'Профиль настроен',

  // Rates & Plateau
  '+0.25%/wk': '+0,25%/нед',
  '-0.5%/wk': '-0,5%/нед',
  '0%/wk': '0%/нед',
  '0.0%/wk': '0,0%/нед',
  '14-day pause': 'Пауза 14 дн.',
  'Paused (14d)': 'Пауза (14 дн.)',
  '5% calories · 5% activity': '5% калорий · 5% активности',
  '+5% calories active in budget · reduce NEAT/cardio ~5% to restart lean gain.':
    '+5% калорий активно в бюджете · снизь NEAT/кардио на ~5% для возобновления набора.',
  '−5% calories active in budget · add ~5% daily activity (+1,500–2,000 steps/day).':
    '−5% калорий активно в бюджете · добавь ~5% активности (+1500–2000 шагов/день).',
  'Plateau on': 'Плато вкл.',

  // Workout Tab
  'Custom splits & training days': 'Свои сплиты и тренировочные дни',
  'Add day': 'День',
  'Active workout': 'Активная тренировка',
  Resume: 'Продолжить',
  'New training day': 'Новый тренировочный день',
  'e.g. Push, Pull, Legs, Upper…': 'напр. Push, Pull, Ноги, Верх…',
  'No training days yet': 'Пока нет тренировочных дней',
  'Create your own split manually — or let the AI Coach build a custom plan from your days, focus muscles & PDFs.':
    'Создай свой сплит вручную — или попроси AI-тренера собрать план под твои дни, фокус-мышцы и PDF.',
  'Create first training day': 'Создать первый день',
  'Build with AI Coach': 'Создать с AI-тренером',
  'AI Coach': 'AI-тренер',
  'Start workout': 'Начать тренировку',
  'Finish workout': 'Завершить тренировку',
  'Add exercise': 'Добавить упражнение',
  'Add exercises': 'Добавить упражнения',
  'Add exercise to day': 'Добавить упражнение в день',
  'Add exercise to workout': 'Добавить упражнение в тренировку',
  'Add set': 'Добавить подход',
  'Remove last set': 'Удалить последний подход',
  'Remove exercise': 'Удалить упражнение',
  Exercise: 'Упражнение',
  'Exercise name (e.g. Bench Press, Lat Pulldown)':
    'Название упражнения (напр. Жим лёжа, Тяга верхнего блока)',
  'Search exercise or muscle…': 'Поиск упражнения или мышцы…',
  Library: 'Библиотека',
  Swap: 'Заменить',
  'Swap exercise': 'Заменить упражнение',
  'Back to training days': 'К тренировочным дням',
  'Rename training day': 'Переименовать день',
  'Delete day': 'Удалить день',
  'Move up': 'Вверх',
  'Move down': 'Вниз',
  'Move exercise up': 'Поднять упражнение',
  'Move exercise down': 'Опустить упражнение',
  'No exercises in this workout yet.': 'В этой тренировке пока нет упражнений.',
  'No exercises yet.': 'Пока нет упражнений.',
  'Last time': 'Прошлый раз',
  Last: 'Прошл.',
  'Copy last values': 'Копировать прошлые значения',
  'Rest timer': 'Таймер отдыха',
  'Rest complete': 'Отдых завершён',
  'Close timer': 'Закрыть таймер',
  'Create custom': 'Создать своё',
  Muscle: 'Мышца',
  'Muscle group': 'Группа мышц',
  'Target sets': 'Целевые подходы',
  'Target reps': 'Целевые повторы',
  'Minimum reps': 'Мин. повторов',
  'Maximum reps': 'Макс. повторов',
  'Rest (sec)': 'Отдых (сек)',
  'Note (optional)': 'Заметка (необязательно)',
  'Short note (optional)…': 'Короткая заметка (необязательно)…',
  'Workout saved': 'Тренировка сохранена',
  'Decrease weight': 'Уменьшить вес',
  'Increase weight': 'Увеличить вес',
  'Decrease reps': 'Уменьшить повторы',
  'Increase reps': 'Увеличить повторы',
  'Decrease amount': 'Уменьшить количество',
  'Increase amount': 'Увеличить количество',
  'Decrease grams': 'Уменьшить граммы',
  'Increase grams': 'Увеличить граммы',
  'Decrease target weight': 'Уменьшить целевой вес',
  'Increase target weight': 'Увеличить целевой вес',
  'Decrease weekly gym goal': 'Уменьшить цель тренировок',
  'Increase weekly gym goal': 'Увеличить цель тренировок',
  'Decrease weekly food goal': 'Уменьшить цель питания',
  'Increase weekly food goal': 'Увеличить цель питания',
  Training: 'Тренировки',
  'Recent workouts': 'Недавние тренировки',

  // AI Training Coach
  'AI Training Coach': 'AI-тренер',
  'Coach Chat': 'Чат тренера',
  'Knowledge / PDFs': 'Знания / PDF',
  'Your Evidence-Based Hypertrophy Coach': 'Твой научный AI-тренер по гипертрофии',
  'Ask for a custom training plan — I will ask 2–3 quick questions (days/week, focus muscles, equipment) and generate a ready-to-train split you can import into your Workout tab in 1 tap.':
    'Попроси составить план — я задам 2–3 быстрых вопроса (дни в неделю, фокус-мышцы, инвентарь) и соберу готовый сплит для импорта в 1 тап.',
  'Quick start': 'Быстрый старт',
  'Training days': 'Тренировочные дни',
  'Import plan to Workouts': 'Импортировать план',
  'Imported to Workout tab': 'Импортировано в тренировки',
  'Add days': 'Добавить дни',
  'Replace split': 'Заменить сплит',
  'Toggle details': 'Показать/скрыть детали',
  'Coach is thinking…': 'Тренер думает…',
  'Ask the coach or describe your goal…': 'Спроси тренера или опиши цель…',
  'Upload your own knowledge': 'Загрузи свои материалы',
  'Upload training PDFs, text guides (.txt/.md), or custom notes. Everything stays 100% local on your device and is used by the AI Coach.':
    'Загружай PDF-программы, текстовые гайды (.txt/.md) или заметки. Всё хранится локально на устройстве и используется AI-тренером.',
  'Upload PDF / TXT': 'Загрузить PDF / TXT',
  'Reading PDF…': 'Читаю PDF…',
  'Add note': 'Заметка',
  'Title (e.g. My Arm Notes)': 'Заголовок (напр. Заметки по рукам)',
  'Paste training rules, favorite exercises, or guide excerpts here…':
    'Вставь сюда правила тренировок, любимые упражнения или выдержки из гайдов…',
  'Save note': 'Сохранить заметку',
  'Your local documents': 'Твои локальные документы',
  'Built-in hypertrophy library (active for everyone)':
    'Встроенная база по гипертрофии (активна для всех)',
  'Reset chat': 'Сбросить чат',
  Send: 'Отправить',
  'Could not read file. Please check that the PDF is not password-protected.':
    'Не удалось прочитать файл. Проверь, что PDF не защищён паролем.',
  'Connection error with Gemini. Please try again.':
    'Ошибка соединения с Gemini. Попробуй ещё раз.',
  'Your Gemini API key was rejected. Please check it via the key icon above.':
    'Твой Gemini API-ключ отклонён. Проверь его через иконку ключа сверху.',
  'Gemini rate limit reached briefly. Wait 15 seconds and retry.':
    'Достигнут лимит запросов Gemini. Подожди 15 секунд и повтори.',
  'Get a free key in Google AI Studio': 'Получить бесплатный ключ в Google AI Studio',
  'Get free key in Google AI Studio': 'Получить бесплатный ключ в Google AI Studio',
  'Uses your free Gemini API key (stored locally on your device — same key as AI Food Assistant).':
    'Использует твой бесплатный Gemini API-ключ (хранится локально — тот же ключ, что и для AI Food).',
  'Enter new key to replace…': 'Введи новый ключ для замены…',
  'Enter new API key (current is active)…': 'Введи новый API-ключ (текущий активен)…',
  'Change API key': 'Сменить API-ключ',
  'Save Key & Start': 'Сохранить ключ и начать',
  'ONE-TIME SETUP': 'РАЗОВАЯ НАСТРОЙКА',
  'Personal Gemini API Key': 'Личный Gemini API-ключ',
  'Gemini API Key (Label OCR)': 'Gemini API-ключ (OCR этикеток)',
  'Optional · stored locally for nutrition label photo scan':
    'Необязательно · хранится локально для сканирования этикеток',
  'Gemini API key invalid or rejected. Tap the key icon above to check it.':
    'Gemini API-ключ недействителен или отклонён. Нажми на иконку ключа сверху.',
  'Gemini free-tier quota exceeded or limit 0 (common on new EU/DE projects). Check aistudio.google.com/rate-limit or enable Pay-as-you-go (~€0.0003/request).':
    'Исчерпана бесплатная квота Gemini (или лимит 0). Проверь aistudio.google.com/rate-limit или включи оплату по факту.',

  // Food Tab, Search, Barcode, AI Food, Supp Stack, Copy Yesterday, Quick Macros
  Diary: 'Дневник',
  Micros: 'Микро',
  Macros: 'Макро',
  'TDEE & Trend': 'TDEE и тренд',
  'Nutrition, micros & trend': 'Питание, микро и тренд',
  Calories: 'Калории',
  Protein: 'Белок',
  Carbs: 'Углеводы',
  Fat: 'Жиры',
  'Fat (g)': 'Жиры (г)',
  'FAT (g)': 'ЖИРЫ (г)',
  Grams: 'Граммы',
  'Serving (g)': 'Порция (г)',
  Breakfast: 'Завтрак',
  Lunch: 'Обед',
  Dinner: 'Ужин',
  Snack: 'Перекус',
  Snacks: 'Перекусы',
  Text: 'Текст',
  'Text analysis': 'Анализ текста',
  Photo: 'Фото',
  'Photo & Search': 'Фото и поиск',
  'Photo analysis': 'Анализ фото',
  'Photo of label / meal': 'Фото этикетки / блюда',
  'Photo ready (JPEG)': 'Фото готово (JPEG)',
  'Attached photo': 'Прикреплённое фото',
  'Remove photo': 'Удалить фото',
  'Camera upload': 'Загрузить фото',
  'Take / upload meal photo': 'Снять / загрузить фото блюда',
  'Take or pick photo': 'Снять или выбрать фото',
  'Analyze photo (nutrition label / meal)': 'Анализ фото (этикетка / блюдо)',
  'Barcode scanner': 'Сканер штрихкода',
  'Scan barcode': 'Сканировать штрихкод',
  'Open camera scanner': 'Открыть сканер камеры',
  'Barcode scanned': 'Штрихкод считан',
  'ALIGN EAN / UPC INSIDE FRAME': 'НАВЕДИТЕ EAN / UPC В РАМКУ',
  'STARTING CAMERA…': 'ЗАПУСК КАМЕРЫ…',
  'Loading scanner…': 'Загрузка сканера…',
  'Reading barcode…': 'Считывание штрихкода…',
  'Scan photo': 'Сканировать фото',
  Flashlight: 'Фонарик',
  'Toggle zoom': 'Зум',
  'Or enter EAN / UPC manually…': 'Или введите EAN / UPC вручную…',
  'Camera is not available in this browser (HTTPS required). Use "Scan photo" or enter the code manually.':
    'Камера недоступна в этом браузере (нужен HTTPS). Используй «Сканировать фото» или введи код вручную.',
  'Camera permission was denied. Please allow camera access in your browser settings or use "Scan photo".':
    'Доступ к камере запрещён. Разреши камеру в настройках браузера или используй «Сканировать фото».',
  'Could not start camera. You can scan a barcode from a photo instead.':
    'Не удалось запустить камеру. Можно отсканировать штрихкод с фото.',
  'No barcode detected in image. Try holding straight over the barcode in good light.':
    'Штрихкод на фото не найден. Держи камеру ровно при хорошем освещении.',
  'No valid EAN/UPC barcode found in photo. Please take a closer, sharper picture.':
    'Действительный EAN/UPC не найден. Сделай более чёткое фото поближе.',
  'AI Food Assistant': 'AI-помощник питания',
  'AI Ask': 'AI-помощник',
  'AI Log': 'AI-запись',
  'Text · Photo · Barcode': 'Текст · Фото · Штрихкод',
  'TEXT · PHOTO · BARCODE': 'ТЕКСТ · ФОТО · ШТРИХКОД',
  'QUICK START': 'БЫСТРЫЙ СТАРТ',
  'Scan Barcode (no key needed)': 'Сканировать штрихкод (без ключа)',
  'Describe your meal, scan a barcode, or snap a nutrition label.':
    'Опиши приём пищи, отсканируй штрихкод или сфотографируй этикетку.',
  'Barcode lookup failed. Snap a quick photo of the nutrition label instead.':
    'Не удалось найти штрихкод. Сфотографируй этикетку с составом.',
  'TEXT · PHOTO · LIVE WEB SEARCH': 'ТЕКСТ · ФОТО · ПОИСК В СЕТИ',
  'TAP AN EXAMPLE': 'НАЖМИ НА ПРИМЕР',
  'Describe your meal, supplements, or snap a nutrition label.':
    'Опиши приём пищи, добавки или сфотографируй этикетку.',
  'Follow up anytime, e.g. "make it 50g whey and drop the banana".':
    'Уточняй в любой момент, напр. «сделай 50 г протеина и убери банан».',
  'Tweak, e.g. "50g whey" or "+ 1 banana"…': 'Уточни, напр. «50 г протеина» или «+ 1 банан»…',
  'The AI Assistant uses your own free Gemini key directly from your device (with live Google Search for brands & label photos). Saved locally and shared with Profile & Label OCR.':
    'AI-помощник использует твой бесплатный Gemini-ключ прямо с устройства (с поиском Google по брендам и фото этикеток). Хранится локально.',
  'DETECTED ITEMS': 'РАСПОЗНАННЫЕ ПОЗИЦИИ',
  'items detected': 'позиций найдено',
  'item(s) ready to sync': 'позиций готово к записи',
  'NO ITEMS SELECTED': 'НИЧЕГО НЕ ВЫБРАНО',
  'Log Selected': 'Записать выбранное',
  'Copy Yesterday': 'Копия вчера',
  'COPY YESTERDAY': 'КОПИЯ ВЧЕРА',
  'COPY SELECTED': 'КОПИРОВАТЬ ВЫБРАННОЕ',
  'Clone yesterday’s meals': 'Повторить вчерашние приёмы пищи',
  'entries copied from yesterday': 'записей скопировано со вчера',
  'Quick Macros': 'Быстрые макро',
  'QUICK MACROS': 'БЫСТРЫЕ МАКРО',
  'Quick Macro Entry': 'Быстрый ввод макро',
  'Quick log': 'Быстрая запись',
  'Log macros directly': 'Записать макро напрямую',
  'LABEL (OPTIONAL)': 'НАЗВАНИЕ (НЕОБЯЗАТЕЛЬНО)',
  'KCAL (4P + 4C + 9F)': 'ККАЛ (4Б + 4У + 9Ж)',
  'KCAL (OVERRIDE)': 'ККАЛ (ВРУЧНУЮ)',
  'Tap number to override': 'Нажми на число, чтобы изменить',
  'Reset to auto': 'Сбросить на авто',
  'Mensa / Restaurant': 'Столовая / Ресторан',
  'Chicken Bowl': 'Боул с курицей',
  'Quark Bowl': 'Боул с творогом',
  'Salmon Plate': 'Тарелка с лососем',
  Quark: 'Творог',
  'Custom Entry': 'Своя запись',
  'Custom entry (0 ms, offline)': 'Своя запись (0 мс, офлайн)',
  'Custom local (0 ms)': 'Локальная база (0 мс)',
  '1-Tap Supplement Stack': 'Стек добавок в 1 тап',
  'Edit Daily Supp Stack': 'Редактировать стек добавок',
  'Edit Supp Stack': 'Настроить добавки',
  'Daily Supp Stack saved': 'Стек добавок сохранён',
  'Daily Supp Stack already logged today · tap gear to edit':
    'Стек добавок уже записан сегодня · нажми на шестерёнку для правки',
  'YOUR STACK': 'ТВОЙ СТЕК',
  'Empty — add whey, creatine, omega-3, or custom items below.':
    'Пусто — добавь протеин, креатин, омега-3 или свои позиции ниже.',
  'Search whey, creatine, vitamin D…': 'Поиск: протеин, креатин, витамин D…',
  'Remove item': 'Удалить позицию',
  'NEW PRODUCT': 'НОВЫЙ ПРОДУКТ',
  'New Product': 'Новый продукт',
  'New product entry': 'Добавление продукта',
  'Unknown → New': 'Неизвестно → Новый',
  Product: 'Продукт',
  'Product Name': 'Название продукта',
  Brand: 'Бренд',
  'Brand (optional)': 'Бренд (необязательно)',
  'Name (e.g. Whey Isolate)': 'Название (напр. Изолят протеина)',
  'e.g. ESN Designer Whey': 'напр. Whey Protein',
  'NUTRITION PER 100 G': 'ПИЩЕВАЯ ЦЕННОСТЬ НА 100 Г',
  'Scan Nutrition Label (AI)': 'Сканировать этикетку (AI)',
  'Scanning label with AI…': 'Сканирую этикетку через AI…',
  'Nutrition facts extracted via Gemini AI — review & save.':
    'Данные считаны через Gemini AI — проверь и сохрани.',
  'AI label scan failed. Check your API key or enter values manually.':
    'Не удалось считать этикетку. Проверь API-ключ или введи значения вручную.',
  'Optional: Add your personal Gemini API key in Profile → Settings for automatic label OCR. You can fill the 4 fields below right away.':
    'Совет: добавь Gemini API-ключ в Профиль → Настройки для авто-сканирования этикеток. Или заполни 4 поля ниже вручную.',
  '1-TAP SAVE': 'СОХРАНИТЬ В 1 ТАП',
  'SAVE LOCALLY & LOG': 'СОХРАНИТЬ И ЗАПИСАТЬ',
  'Save & Log': 'Сохранить и записать',
  'Save & log': 'Сохранить',
  'Saved locally — future scans resolve in 0 ms.':
    'Сохранено локально — повторные сканы сработают за 0 мс.',
  'Fix macros': 'Исправить макро',
  'Fix & Save Locally': 'Исправить и сохранить',
  'FIX & SAVE LOCALLY': 'ИСПРАВИТЬ И СОХРАНИТЬ',
  'Corrected macros saved locally (0 ms)': 'Исправленные макро сохранены локально (0 мс)',
  'Check Macros': 'Проверить макро',
  'Search / History': 'Поиск / История',
  'Search (offline seed) or e.g. 250g quark…': 'Поиск (офлайн) или напр. 250г творога…',
  'Search Online': 'Искать онлайн',
  'SEARCHING…': 'ПОИСК…',
  'Loading online results…': 'Загрузка онлайн-результатов…',
  'OFFLINE MATCHES': 'ОФЛАЙН-СОВПАДЕНИЯ',
  'Cache hit': 'Из кэша',
  'Auto-cached offline (0 ms)': 'Авто-кэш офлайн (0 мс)',
  'History (0 ms)': 'История (0 мс)',
  'History hit (0 ms, offline)': 'Из истории (0 мс, офлайн)',
  'DE Seed (Offline)': 'Офлайн-база',
  'DE Seed hit (0 ms, offline)': 'Из офлайн-базы (0 мс)',
  'Open Food Facts (API)': 'Open Food Facts (API)',
  'No local match — use "Custom Entry".': 'Локально не найдено — используй «Своя запись».',
  'No offline match — tap "Search Online" or press Enter for Open Food Facts.':
    'Офлайн не найдено — нажми «Искать онлайн» или Enter для Open Food Facts.',
  'No online matches found on Open Food Facts.': 'Ничего не найдено в Open Food Facts.',
  'Components detected — adjust grams before saving.':
    'Компоненты распознаны — скорректируй граммы перед сохранением.',
  'SELECT PREP / SAUCE': 'СПОСОБ ПРИГОТОВЛЕНИЯ / СОУС',
  'Offline queue': 'Офлайн-очередь',
  'Voice input': 'Голосовой ввод',
  'Voice input unavailable · sample inserted': 'Голосовой ввод недоступен · вставлен пример',
  'Micronutrients & fiber': 'Микронутриенты и клетчатка',
  'Tap any nutrient for function & food sources. Amino acids are estimated from logged protein when not explicitly declared.':
    'Нажми на любой нутриент, чтобы увидеть функцию и источники. Аминокислоты оцениваются по белку, если не указаны явно.',
  'Fatty acids': 'Жирные кислоты',
  'Omega-6 : Omega-3 ratio': 'Соотношение Омега-6 : Омега-3',
  'Target ≤ 5:1': 'Цель ≤ 5:1',
  'target ≤ 5:1': 'цель ≤ 5:1',
  'optimal ≤ 5:1': 'оптимально ≤ 5:1',
  'Energy today': 'Энергия сегодня',
  'Daily macros': 'Макро за день',
  'Adaptive TDEE': 'Адаптивный TDEE',
  'Adaptive expenditure': 'Адаптивный расход',
  'Avg kcal/day': 'Средн. ккал/день',
  'days data': 'дн. данных',
  Calibrating: 'Калибровка',
  'Weekly check-in': 'Недельный чек-ин',
  'Run weekly check-in': 'Обновить недельный чек-ин',
  'Check-in history': 'История чек-инов',
  'Check-in paused (Profile)': 'Чек-ин на паузе (Профиль)',
  'No meals logged today yet.': 'Сегодня пока нет записей питания.',
  'No entries today yet — use Text, Barcode, or Photo above.':
    'Сегодня записей ещё нет — используй Текст, Штрихкод или Фото выше.',
  'Search food or brand…': 'Поиск продукта или бренда…',
  'Ask AI or dictate your meal…': 'Спроси AI или продиктуй приём пищи…',
  'Checking nutrition & brands…': 'Проверяю нутриенты и бренды…',
  'Analyzing meal…': 'Анализирую приём пищи…',
  Function: 'Функция',
  Sources: 'Источники',
  Supplement: 'Добавка',

  // Volume Tab
  'Working Sets per Muscle': 'Рабочие подходы по мышцам',
  'Working sets per muscle': 'Рабочие подходы по мышцам',
  'Working sets & training days': 'Рабочие подходы и дни тренировок',
  Direct: 'Прямые',
  Indirect: 'Косвенные',
  'No volume yet': 'Объёма пока нет',
  'Create your training days and exercises in the Workout tab — your direct and indirect sets per muscle will appear here automatically.':
    'Создай тренировочные дни и упражнения во вкладке Workout — прямые и косвенные подходы по мышцам появятся здесь автоматически.',
  'Planned / wk': 'План / нед',
  'Logged (7d)': 'За 7 дн.',
  'Logged last 7d': 'За последние 7 дн.',
  'Training calendar': 'Календарь тренировок',
  'Monthly training calendar': 'Календарь тренировок за месяц',
  'Workout days this month': 'Тренировок в этом месяце',
  'No workouts logged this month yet': 'В этом месяце тренировок пока нет',
  'Tap a trained day for details': 'Нажми на день тренировки для деталей',
  Trained: 'Тренировка',
  'Previous month': 'Предыдущий месяц',
  'Next month': 'Следующий месяц',
  'No workouts logged yet.': 'Тренировки ещё не записаны.',
  'Weekly volume': 'Недельный объём',
  Planned: 'План',
  Logged: 'Выполнено',

  // Lemurmin / Avatar Tab & Voice Studio
  'Physique status': 'Статус формы',
  'Auto-sync (Mon–Sun)': 'Автосинхронизация (Пн–Вс)',
  'Weekly Score': 'Оценка недели',
  'Weekly score (Auto-sync)': 'Оценка недели (Авто)',
  'VOLUME SYNC': 'СИНХР. ОБЪЁМА',
  'FOOD SYNC': 'СИНХР. ПИТАНИЯ',
  'pts/workout': 'очк./трен.',
  'pts/hit day': 'очк./день',
  Hold: 'Удерж.',
  Up: 'Рост',
  BUILDING: 'ПРОГРЕСС',
  PROTECTED: 'ЗАЩИТА',
  Protected: 'Защита',
  Recovery: 'Восстановление',
  'Recovery Mode': 'Режим восстановления',
  'Recovery mode active · Level & streak protected':
    'Режим восстановления активен · Уровень и серия защищены',
  'Max level held · Streak +1': 'Макс. уровень удержан · Серия +1',
  'W Streak': 'нед. серия',
  'Tap Lemurmin': 'Нажми на Lemurmin',
  'Food Hit = at least 1 meal logged & ≥ 90% protein target. Week rollover & level updates run automatically every Monday.':
    'Зачёт дня питания = минимум 1 приём пищи и ≥ 90% цели по белку. Итоги недели и уровень обновляются каждый понедельник.',
  '4-Week history': 'История за 4 недели',
  'Share Card (PNG)': 'Карточка (PNG)',
  'Generating Share Card…': 'Создаю карточку…',
  'Share card ready': 'Карточка готова',
  'Share card saved as PNG': 'Карточка сохранена в PNG',
  'Share card cancelled': 'Отправка отменена',
  'Lemur Voice Studio': 'Голос Lemurmin',
  'Lemur Custom Sounds': 'Свои звуки Lemurmin',
  'Record custom Lemur sounds': 'Записать свои звуки Lemurmin',
  'Record short voice effects played when tapping Lemurmin. Speech bubble texts stay the same.':
    'Запиши короткие звуки при нажатии на Lemurmin. Тексты облачков останутся прежними.',
  'Record (max 3s)': 'Запись (макс. 3с)',
  'Stop recording': 'Остановить запись',
  'Recording …': 'Запись…',
  'Recording was too short — try again.': 'Запись слишком короткая — попробуй ещё раз.',
  'Import audio file': 'Импорт аудиофайла',
  'Audio imported': 'Аудио импортировано',
  'Failed to import audio file.': 'Не удалось импортировать аудиофайл.',
  'Failed to save sound.': 'Не удалось сохранить звук.',
  'File is too large (max 3 MB).': 'Файл слишком большой (макс. 3 МБ).',
  'Microphone permission denied or unavailable.': 'Доступ к микрофону запрещён или недоступен.',
  'Microphone recording is not supported in this browser. Use file upload instead.':
    'Запись с микрофона не поддерживается в этом браузере. Используй загрузку файла.',
  'No custom sound for this mood yet. Currently using the creamy default sound.':
    'Для этого настроения ещё нет своего звука. Используется стандартный звук.',
  'Saved sounds': 'Сохранённые звуки',
  'Lemur sound saved': 'Звук Lemurmin сохранён',
  'Random shuffle': 'Случайный выбор',
  'Speech bubbles in this stage': 'Фразы на этом этапе',
  'Sound & Haptics': 'Звук и вибрация',
  'Toggle Sound & Haptics': 'Переключить звук и вибрацию',
  'Micro-sounds & haptics on': 'Микро-звуки и вибрация вкл.',
  'Mute sound': 'Выключить звук',
  'Unmute sound': 'Включить звук',
  Muted: 'Без звука',
  'Weekly gym goal': 'Цель тренировок/нед',
  'Weekly food goal': 'Цель питания/нед',

  // Profile Tab & Tour
  'Energy, Goal & Weight Hub': 'Энергия, цель и вес',
  'Energy, goal & backup': 'Энергия, цель и бэкап',
  'Log weight': 'Записать вес',
  'Today weight in kg': 'Вес сегодня (кг)',
  Scale: 'Весы',
  Trend: 'Тренд',
  'Scale weight': 'Вес на весах',
  'Trend weight': 'Трендовый вес',
  'Weight trend': 'Тренд веса',
  'Weight trend (EWMA)': 'Тренд веса (EWMA)',
  'EWMA trend line': 'Линия тренда EWMA',
  'Daily scale (raw)': 'Вес за день',
  'Target budget': 'Целевой бюджет',
  'Target range': 'Целевой диапазон',
  Target: 'Цель',
  'Coaching mode': 'Режим коучинга',
  'Auto macros': 'Авто-макро',
  'Auto split': 'Авто-расчёт',
  'Custom targets': 'Свои цели',
  'Custom budget': 'Свой бюджет',
  'Fat floor active': 'Минимум жиров активен',
  'Fat floor & protein protected, carbs adjusted':
    'Минимум жиров и белок защищены, скорректированы углеводы',
  'Fat minimum & protein are automatically protected at low calorie budgets.':
    'Минимум жиров и белок автоматически защищаются при низких калориях.',
  'Body stats, g/kg & Plateau': 'Параметры, г/кг и плато',
  '10% plateau adjustment': 'Коррекция плато 10%',
  'Weight forecast': 'Прогноз веса',
  'Weight projection': 'Прогноз веса',
  'Target weight': 'Целевой вес',
  'Target weight (kg)': 'Целевой вес (кг)',
  'Target weight in kg': 'Целевой вес в кг',
  'With current': 'При текущих',
  'You are right at your target weight.': 'Ты уже на своём целевом весе.',
  'Pick a calorie scenario below (or adjust cut/bulk) to project your target date.':
    'Выбери сценарий калорий ниже (или измени сушку/набор), чтобы рассчитать дату цели.',
  'Check-in pause & Habits Backfill': 'Пауза чек-ина и история',
  'Pause check-in': 'Пауза чек-ина',
  'Diet Break': 'Перерыв в диете',
  'Pause Check-Ins': 'Пауза чек-инов',
  'Vacation / Sick': 'Отпуск / Болезнь',
  'Creatine Started': 'Начал креатин',
  'Started creatine': 'Начал креатин',
  'Days (14–30)': 'Дней (14–30)',
  'Backfill 14–30 days': 'Заполнить 14–30 дней',
  'Apply backfill': 'Применить историю',
  'App Guide': 'Гид по приложению',
  'App Tour & Guide': 'Обзор приложения',
  'Interactive walkthrough of all tabs & buttons': 'Интерактивный обзор всех вкладок и кнопок',
  'Close tour': 'Закрыть обзор',
  'Copy summary for Gemini / AI': 'Копировать сводку для Gemini / AI',
  'Copied for Gemini — ready to paste': 'Скопировано для Gemini — готово к вставке',
  'Copy failed': 'Ошибка копирования',
  'Backup & data': 'Бэкап и данные',
  'All data is stored locally on this device. Export or import your JSON backup anytime.':
    'Все данные хранятся локально на этом устройстве. Экспортируй или импортируй JSON-бэкап в любой момент.',
  'Export JSON': 'Экспорт JSON',
  'Import JSON': 'Импорт JSON',
  'Backup exported': 'Бэкап экспортирован',
  'Backup restored': 'Бэкап восстановлен',
  'Invalid backup file': 'Неверный файл бэкапа',
  'Data reset': 'Данные сброшены',
  'Training day deleted': 'Тренировочный день удалён',
  'Exercise added': 'Упражнение добавлено',
  'Workout discarded': 'Тренировка отменена',
  'Exercise swapped': 'Упражнение заменено',
  'Weekly check-in updated': 'Недельный чек-ин обновлён',
  'Target budget updated': 'Целевой бюджет обновлён',
  'Daily activity updated': 'Дневная активность обновлена',
  'Saved to offline queue': 'Сохранено в офлайн-очередь',
  'Hypertrophy Fundamentals & Execution': 'Основы гипертрофии и техника',
  'Mechanical tension, execution quality, RPE/RIR & progressive overload':
    'Механическое напряжение, техника, RPE/RIR и прогрессия нагрузок',
  'Volume, Frequency & Split Architecture': 'Объём, частота и сплиты',
  '10–20 sets/week, 2× frequency & optimal 2–6 day splits':
    '10–20 подходов/нед, частота 2× и сплиты на 2–6 дней',
  'Arm & Forearm Specialization': 'Специализация на руки и предплечья',
  'Biceps, triceps & forearm biomechanics including 3-stimulus model':
    'Биомеханика бицепса, трицепса и предплечий (3-стимульная модель)',
  'Recovery, Deloads & Deficit Adjustments': 'Восстановление, делоады и дефицит',
  'Deload timing, sleep cycles, LISS cardio & deficit volume management':
    'Сроки делоадов, циклы сна, LISS-кардио и объём на сушке',
  'Delete all local data and start fresh?': 'Удалить все локальные данные и начать заново?',
  'Reset app': 'Сбросить данные',
  'Reset all data': 'Сбросить все данные',
  '14-Day Adaptive TDEE Calibration': '14-дневная адаптивная калибровка TDEE',
  '40 pts max': 'макс. 40 очк.',
  '60 pts max': 'макс. 60 очк.',
  '> 14d': '> 14 дн.',
  'Backup recommended': 'Рекомендуется бэкап',
  'Custom Lemur voices active': 'Свои звуки Lemurmin активны',
  'Edit goals': 'Цели',
  'Last backup': 'Последний бэкап',
  Never: 'Никогда',
  'Open settings': 'Открыть настройки',
  Settings: 'Настройки',
  Voice: 'Голос',
  'Weight today': 'Вес сегодня',
  'Weight, energy & goal': 'Вес, энергия и цель',
  'Your TDEE is actively calculated from your EWMA weight trend and logged calorie intake.':
    'Твой TDEE рассчитывается на основе тренда веса (EWMA) и записанных калорий.',
  'last 7d': 'за 7 дн.',
  '1v1 Buddy Mode': 'Режим 1v1 Buddy',
  '1v1 Buddy Pairing': 'Связь 1v1 Buddy',
  '3+ consecutive Food Hit days — Protein Streak active.':
    '3+ дней подряд с выполненным питанием — активна серия белка.',
  'Active pair code': 'Активный код пары',
  'At least 1 workout logged today — fresh pump active.':
    'Сегодня записана минимум 1 тренировка — свежий памп активен.',
  'Buddy unlinked': 'Buddy отключён',
  Copied: 'Скопировано',
  Copy: 'Копировать',
  'Could not create pair code.': 'Не удалось создать код пары.',
  'Crunchtime Storm': 'Шторм дедлайна',
  'Dumbbell (Crunchtime)': 'Гантель (дедлайн)',
  'Failed to join pair.': 'Не удалось присоединиться.',
  'Fresh Pump': 'Свежий памп',
  'Generate Pair Code (LEM-XXXX)': 'Создать код пары (LEM-XXXX)',
  'Imbalance detected: 2+ workouts in 10d with 0 direct quad/back sets.':
    'Дисбаланс: 2+ тренировки за 10 дн. без прямых подходов на ноги/спину.',
  'Inspect Buddy Lemurmin': 'Осмотреть Lemurmin друга',
  Join: 'Войти',
  'Link with a Buddy': 'Связаться с другом',
  'Mock Buddy Preview': 'Предпросмотр Buddy (Mock)',
  'Name saved': 'Имя сохранено',
  'No Back (10d)': 'Нет спины (10 дн.)',
  'No Legs (10d)': 'Нет ног (10 дн.)',
  'No Legs Debuff': 'Дебафф: без ног',
  'Pair code not found.': 'Код пары не найден.',
  'Privacy-first: Only your Lemurmin snapshot (~150 bytes: name, level, score, mood & buffs) is synced — never body weight, calories, macros, or raw logs.':
    'Приватность: синхронизируется только статус Lemurmin (~150 байт: имя, уровень, счёт, настроение) — никогда вес, калории, макро или логи.',
  'Protein Streak': 'Серия белка',
  'Pump / Sweat (Trained today)': 'Памп / Пот (тренировка сегодня)',
  'Shaker (3+d Protein)': 'Шейкер (3+ дн. белок)',
  'Steady idle physique state.': 'Спокойное состояние.',
  'Tap your Lemurmin': 'Нажми на своего Lemurmin',
  'Test the 1v1 shared scene & live states immediately without backend keys':
    'Тестируй 1v1-сцену и живые состояния сразу без бэкенда',
  'Unlink Buddy': 'Отключить Buddy',
  'Weekend >= 16:00 & under 50 pts — Crunchtime!':
    'Выходные >= 16:00 и меньше 50 очков — дедлайн!',
  You: 'Ты',
  'Your display name': 'Твоё имя',
  synced: 'обновлено',
  'Switch view': 'Переключить вид',
}

export const TR_DICT: Record<string, string> = {
  // Navigation & Global
  'Main navigation': 'Ana navigasyon',
  Volume: 'Hacim',
  Profile: 'Profil',
  Language: 'Dil',
  'Select language': 'Dil seç',
  Close: 'Kapat',
  Cancel: 'İptal',
  Save: 'Kaydet',
  Delete: 'Sil',
  Edit: 'Düzenle',
  Done: 'Bitti',
  Back: 'Geri',
  Next: 'İleri',
  Add: 'Ekle',
  Create: 'Oluştur',
  Reset: 'Sıfırla',
  Search: 'Ara',
  Active: 'Aktif',
  ACTIVE: 'AKTİF',
  active: 'aktif',
  Off: 'Kapalı',
  All: 'Tümü',
  Default: 'Varsayılan',
  Skip: 'Atla',
  Confirm: 'Onayla',
  Discard: 'Vazgeç',
  Today: 'Bugün',
  Yesterday: 'Dün',
  Days: 'Günler',
  Day: 'Gün',
  day: 'gün',
  days: 'gün',
  d: 'g',
  wk: 'hf',
  wks: 'hf',
  Sets: 'Setler',
  Set: 'Set',
  S: 'S',
  sets: 'set',
  Reps: 'Tekrar',
  REPS: 'TEKRAR',
  reps: 'tekrar',
  Rest: 'Dinlenme',
  rest: 'dinlenme',
  Notes: 'Notlar',
  Loading: 'Yükleniyor',
  Optional: 'İsteğe bağlı',
  General: 'Genel',
  Manual: 'Manuel',
  Preview: 'Önizleme',
  Play: 'Oynat',
  Pause: 'Duraklat',
  Paused: 'Duraklatıldı',
  Remove: 'Kaldır',
  delete: 'sil',
  Select: 'Seç',
  Deselect: 'Seçimi kaldır',
  SELECTED: 'SEÇİLİ',
  Saved: 'Kaydedildi',
  Tip: 'İpucu',
  Step: 'Adım',
  Setup: 'Kurulum',
  Explain: 'Rehber',
  Check: 'Kontrol et',
  Lookup: 'Ara',
  Log: 'Kaydet',
  LOG: 'KAYDET',
  TOTAL: 'TOPLAM',
  left: 'kaldı',
  complete: 'tamamlandı',
  around: 'yaklaşık',
  evaluated: 'değerlendirildi',
  ex: 'egz.',
  exercise: 'egzersiz',
  exercises: 'egzersiz',
  direct: 'doğrudan',
  indirect: 'dolaylı',
  caf: 'kaf.',

  // Onboarding
  'Your clean slate.': 'Tertemiz başlangıç.',
  'Your nutrition goal.': 'Beslenme hedefin.',
  'No account, no prescribed plans. Your data stays private on your device.':
    'Hesap yok, dayatılan plan yok. Verilerin cihazında gizli kalır.',
  'Calculates your starting budget. You can build your own workout split freely in the Workout tab.':
    'Başlangıç kalorini hesaplar. Workout sekmesinde kendi splitini özgürce oluşturabilirsin.',
  'Your profile': 'Profilin',
  'Quick setup — everything stays 100% local on your device.':
    'Hızlı kurulum — tüm veriler %100 cihazında yerel olarak kalır.',
  'First name (optional)': 'Ad (isteğe bağlı)',
  'e.g. Alex': 'örn. Emre',
  'Current weight in kg': 'Mevcut kilo (kg)',
  'Start weight (kg)': 'Başlangıç kilosu (kg)',
  'Weight (kg)': 'Kilo (kg)',
  'Current (kg)': 'Mevcut (kg)',
  'Height (cm)': 'Boy (cm)',
  Age: 'Yaş',
  Sex: 'Cinsiyet',
  Male: 'Erkek',
  Female: 'Kadın',
  'Your goal': 'Hedefin',
  Goal: 'Hedef',
  Cut: 'Yağ Yakımı',
  Maintain: 'Koruma',
  Maintenance: 'Koruma',
  Bulk: 'Kilo Alımı',
  Gentle: 'Hafif',
  Moderate: 'Orta',
  Faster: 'Hızlı',
  Sedentary: 'Hareketsiz',
  'Very high': 'Çok yüksek',
  '<5k': '<5b',
  '<5k steps': '<5b adım',
  NEAT: 'NEAT',
  'Daily activity (steps)': 'Günlük aktivite (adım)',
  'Daily activity (NEAT)': 'Günlük aktivite (NEAT)',
  'Starting daily target': 'Başlangıç günlük hedefi',
  'Start HYPERTROPHY': 'HYPERTROPHY Başlat',
  'Get Started': 'Başla',
  'Get started': 'Başla',
  'Basic stats': 'Temel bilgiler',
  'Have a backup?': 'Yedeğin var mı?',
  'Restore a JSON backup from another device': 'Başka bir cihazdan JSON yedeği geri yükle',
  'Profile ready': 'Profil hazır',

  // Rates & Plateau
  '+0.25%/wk': '+%0,25/hf',
  '-0.5%/wk': '-%0,5/hf',
  '0%/wk': '%0/hf',
  '0.0%/wk': '%0,0/hf',
  '14-day pause': '14 gün duraklat',
  'Paused (14d)': 'Duraklatıldı (14g)',
  '5% calories · 5% activity': '%5 kalori · %5 aktivite',
  '+5% calories active in budget · reduce NEAT/cardio ~5% to restart lean gain.':
    'Bütçede +%5 kalori aktif · temiz büyümeyi sürdürmek için NEAT/kardiyoyu ~%5 azalt.',
  '−5% calories active in budget · add ~5% daily activity (+1,500–2,000 steps/day).':
    'Bütçede −%5 kalori aktif · günlük ~%5 aktivite ekle (+1.500–2.000 adım/gün).',
  'Plateau on': 'Plato açık',

  // Workout Tab
  'Custom splits & training days': 'Özel splitler ve antrenman günleri',
  'Add day': 'Gün',
  'Active workout': 'Aktif antrenman',
  Resume: 'Devam et',
  'New training day': 'Yeni antrenman günü',
  'e.g. Push, Pull, Legs, Upper…': 'örn. Push, Pull, Bacak, Üst Vücut…',
  'No training days yet': 'Henüz antrenman günü yok',
  'Create your own split manually — or let the AI Coach build a custom plan from your days, focus muscles & PDFs.':
    'Kendi splitini manuel oluştur — ya da AI Koç’un günlerine, odak kaslarına ve PDF’lerine göre plan hazırlamasını iste.',
  'Create first training day': 'İlk antrenman gününü oluştur',
  'Build with AI Coach': 'AI Koç ile oluştur',
  'AI Coach': 'AI Koç',
  'Start workout': 'Antrenmanı başlat',
  'Finish workout': 'Antrenmanı bitir',
  'Add exercise': 'Egzersiz ekle',
  'Add exercises': 'Egzersizler ekle',
  'Add exercise to day': 'Güne egzersiz ekle',
  'Add exercise to workout': 'Antrenmana egzersiz ekle',
  'Add set': 'Set ekle',
  'Remove last set': 'Son seti sil',
  'Remove exercise': 'Egzersizi kaldır',
  Exercise: 'Egzersiz',
  'Exercise name (e.g. Bench Press, Lat Pulldown)':
    'Egzersiz adı (örn. Bench Press, Lat Pulldown)',
  'Search exercise or muscle…': 'Egzersiz veya kas ara…',
  Library: 'Kütüphane',
  Swap: 'Değiştir',
  'Swap exercise': 'Egzersizi değiştir',
  'Back to training days': 'Antrenman günlerine dön',
  'Rename training day': 'Günü yeniden adlandır',
  'Delete day': 'Günü sil',
  'Move up': 'Yukarı taşı',
  'Move down': 'Aşağı taşı',
  'Move exercise up': 'Egzersizi yukarı taşı',
  'Move exercise down': 'Egzersizi aşağı taşı',
  'No exercises in this workout yet.': 'Bu antrenmanda henüz egzersiz yok.',
  'No exercises yet.': 'Henüz egzersiz yok.',
  'Last time': 'Son sefer',
  Last: 'Son',
  'Copy last values': 'Son değerleri kopyala',
  'Rest timer': 'Dinlenme sayacı',
  'Rest complete': 'Dinlenme bitti',
  'Close timer': 'Sayacı kapat',
  'Create custom': 'Özel oluştur',
  Muscle: 'Kas',
  'Muscle group': 'Kas grubu',
  'Target sets': 'Hedef set',
  'Target reps': 'Hedef tekrar',
  'Minimum reps': 'Min. tekrar',
  'Maximum reps': 'Maks. tekrar',
  'Rest (sec)': 'Dinlenme (sn)',
  'Note (optional)': 'Not (isteğe bağlı)',
  'Short note (optional)…': 'Kısa not (isteğe bağlı)…',
  'Workout saved': 'Antrenman kaydedildi',
  'Decrease weight': 'Ağırlığı azalt',
  'Increase weight': 'Ağırlığı artır',
  'Decrease reps': 'Tekrarı azalt',
  'Increase reps': 'Tekrarı artır',
  'Decrease amount': 'Miktarı azalt',
  'Increase amount': 'Miktarı artır',
  'Decrease grams': 'Gramı azalt',
  'Increase grams': 'Gramı artır',
  'Decrease target weight': 'Hedef kiloyu azalt',
  'Increase target weight': 'Hedef kiloyu artır',
  'Decrease weekly gym goal': 'Haftalık antrenman hedefini azalt',
  'Increase weekly gym goal': 'Haftalık antrenman hedefini artır',
  'Decrease weekly food goal': 'Haftalık beslenme hedefini azalt',
  'Increase weekly food goal': 'Haftalık beslenme hedefini artır',
  Training: 'Antrenman',
  'Recent workouts': 'Son antrenmanlar',

  // AI Training Coach
  'AI Training Coach': 'AI Antrenman Koçu',
  'Coach Chat': 'Koç Sohbeti',
  'Knowledge / PDFs': 'Bilgi / PDF',
  'Your Evidence-Based Hypertrophy Coach': 'Bilimsel Hipertrofi AI Koçun',
  'Ask for a custom training plan — I will ask 2–3 quick questions (days/week, focus muscles, equipment) and generate a ready-to-train split you can import into your Workout tab in 1 tap.':
    'Kişisel antrenman planı iste — 2–3 kısa soru (haftalık gün, odak kaslar, ekipman) sorup tek dokunuşla Workout sekmesine aktarabileceğin hazır bir split oluşturayım.',
  'Quick start': 'Hızlı başlangıç',
  'Training days': 'Antrenman günleri',
  'Import plan to Workouts': 'Planı Antrenmanlara aktar',
  'Imported to Workout tab': 'Workout sekmesine aktarıldı',
  'Add days': 'Günleri ekle',
  'Replace split': 'Spliti değiştir',
  'Toggle details': 'Detayları aç/kapat',
  'Coach is thinking…': 'Koç düşünüyor…',
  'Ask the coach or describe your goal…': 'Koça sor veya hedefini yaz…',
  'Upload your own knowledge': 'Kendi kaynaklarını yükle',
  'Upload training PDFs, text guides (.txt/.md), or custom notes. Everything stays 100% local on your device and is used by the AI Coach.':
    'Antrenman PDF’leri, metin rehberleri (.txt/.md) veya özel notlar yükle. Her şey %100 cihazında kalır ve AI Koç tarafından kullanılır.',
  'Upload PDF / TXT': 'PDF / TXT Yükle',
  'Reading PDF…': 'PDF okunuyor…',
  'Add note': 'Not ekle',
  'Title (e.g. My Arm Notes)': 'Başlık (örn. Kol Notlarım)',
  'Paste training rules, favorite exercises, or guide excerpts here…':
    'Antrenman kurallarını, favori egzersizlerini veya rehber notlarını buraya yapıştır…',
  'Save note': 'Notu kaydet',
  'Your local documents': 'Yerel belgelerin',
  'Built-in hypertrophy library (active for everyone)':
    'Yerleşik hipertrofi kütüphanesi (herkes için aktif)',
  'Reset chat': 'Sohbeti sıfırla',
  Send: 'Gönder',
  'Could not read file. Please check that the PDF is not password-protected.':
    'Dosya okunamadı. PDF’in şifre korumalı olmadığını kontrol et.',
  'Connection error with Gemini. Please try again.':
    'Gemini bağlantı hatası. Lütfen tekrar dene.',
  'Your Gemini API key was rejected. Please check it via the key icon above.':
    'Gemini API anahtarın reddedildi. Yukarıdaki anahtar simgesinden kontrol et.',
  'Gemini rate limit reached briefly. Wait 15 seconds and retry.':
    'Gemini istek limitine ulaşıldı. 15 saniye bekleyip tekrar dene.',
  'Get a free key in Google AI Studio': 'Google AI Studio’dan ücretsiz anahtar al',
  'Get free key in Google AI Studio': 'Google AI Studio’dan ücretsiz anahtar al',
  'Uses your free Gemini API key (stored locally on your device — same key as AI Food Assistant).':
    'Ücretsiz Gemini API anahtarını kullanır (cihazında yerel saklanır — AI Food Asistanı ile aynı anahtar).',
  'Enter new key to replace…': 'Değiştirmek için yeni anahtar gir…',
  'Enter new API key (current is active)…': 'Yeni API anahtarı gir (mevcut aktif)…',
  'Change API key': 'API anahtarını değiştir',
  'Save Key & Start': 'Anahtarı Kaydet ve Başla',
  'ONE-TIME SETUP': 'TEK SEFERLİK KURULUM',
  'Personal Gemini API Key': 'Kişisel Gemini API Anahtarı',
  'Gemini API Key (Label OCR)': 'Gemini API Anahtarı (Etiket OCR)',
  'Optional · stored locally for nutrition label photo scan':
    'İsteğe bağlı · besin etiketi taraması için yerel saklanır',
  'Gemini API key invalid or rejected. Tap the key icon above to check it.':
    'Gemini API anahtarı geçersiz veya reddedildi. Kontrol için yukarıdaki anahtar simgesine dokun.',
  'Gemini free-tier quota exceeded or limit 0 (common on new EU/DE projects). Check aistudio.google.com/rate-limit or enable Pay-as-you-go (~€0.0003/request).':
    'Gemini ücretsiz kota doldu veya limit 0. aistudio.google.com/rate-limit adresini kontrol et.',

  // Food Tab, Search, Barcode, AI Food, Supp Stack, Copy Yesterday, Quick Macros
  Diary: 'Günlük',
  Micros: 'Mikrolar',
  Macros: 'Makrolar',
  'TDEE & Trend': 'TDEE ve Trend',
  'Nutrition, micros & trend': 'Beslenme, mikrolar ve trend',
  Calories: 'Kalori',
  Protein: 'Protein',
  Carbs: 'Karbonhidrat',
  Fat: 'Yağ',
  'Fat (g)': 'Yağ (g)',
  'FAT (g)': 'YAĞ (g)',
  Grams: 'Gram',
  'Serving (g)': 'Porsiyon (g)',
  Breakfast: 'Kahvaltı',
  Lunch: 'Öğle',
  Dinner: 'Akşam',
  Snack: 'Ara Öğün',
  Snacks: 'Ara Öğünler',
  Text: 'Metin',
  'Text analysis': 'Metin analizi',
  Photo: 'Fotoğraf',
  'Photo & Search': 'Fotoğraf ve Arama',
  'Photo analysis': 'Fotoğraf analizi',
  'Photo of label / meal': 'Etiket / öğün fotoğrafı',
  'Photo ready (JPEG)': 'Fotoğraf hazır (JPEG)',
  'Attached photo': 'Ekli fotoğraf',
  'Remove photo': 'Fotoğrafı kaldır',
  'Camera upload': 'Fotoğraf yükle',
  'Take / upload meal photo': 'Öğün fotoğrafı çek / yükle',
  'Take or pick photo': 'Fotoğraf çek veya seç',
  'Analyze photo (nutrition label / meal)': 'Fotoğrafı analiz et (etiket / öğün)',
  'Barcode scanner': 'Barkod tarayıcı',
  'Scan barcode': 'Barkod tara',
  'Open camera scanner': 'Kamera tarayıcıyı aç',
  'Barcode scanned': 'Barkod okundu',
  'ALIGN EAN / UPC INSIDE FRAME': 'EAN / UPC BARKODU ÇERÇEVEYE HİZALA',
  'STARTING CAMERA…': 'KAMERA BAŞLATILIYOR…',
  'Loading scanner…': 'Tarayıcı yükleniyor…',
  'Reading barcode…': 'Barkod okunuyor…',
  'Scan photo': 'Fotoğraftan tara',
  Flashlight: 'El feneri',
  'Toggle zoom': 'Yakınlaştır',
  'Or enter EAN / UPC manually…': 'Veya EAN / UPC kodunu elle gir…',
  'Camera is not available in this browser (HTTPS required). Use "Scan photo" or enter the code manually.':
    'Bu tarayıcıda kamera kullanılamıyor (HTTPS gerekli). "Fotoğraftan tara" kullan veya kodu elle gir.',
  'Camera permission was denied. Please allow camera access in your browser settings or use "Scan photo".':
    'Kamera izni reddedildi. Tarayıcı ayarlarından kamera izni ver veya "Fotoğraftan tara" kullan.',
  'Could not start camera. You can scan a barcode from a photo instead.':
    'Kamera başlatılamadı. Bunun yerine fotoğraftan barkod tarayabilirsin.',
  'No barcode detected in image. Try holding straight over the barcode in good light.':
    'Görüntüde barkod algılanmadı. İyi ışıkta barkodun tam üzerine tut.',
  'No valid EAN/UPC barcode found in photo. Please take a closer, sharper picture.':
    'Fotoğrafta geçerli EAN/UPC bulunamadı. Daha yakın ve net bir fotoğraf çek.',
  'AI Food Assistant': 'AI Beslenme Asistanı',
  'AI Ask': 'AI Asistan',
  'AI Log': 'AI Kayıt',
  'Text · Photo · Barcode': 'Metin · Foto · Barkod',
  'TEXT · PHOTO · BARCODE': 'METİN · FOTOĞRAF · BARKOD',
  'QUICK START': 'HIZLI BAŞLANGIÇ',
  'Scan Barcode (no key needed)': 'Barkod Tara (anahtar gerekmez)',
  'Describe your meal, scan a barcode, or snap a nutrition label.':
    'Öğününü yaz, barkod tara veya besin etiketini çek.',
  'Barcode lookup failed. Snap a quick photo of the nutrition label instead.':
    'Barkod sorgusu başarısız. Bunun yerine besin etiketinin fotoğrafını çek.',
  'TEXT · PHOTO · LIVE WEB SEARCH': 'METİN · FOTOĞRAF · CANLI ARAMA',
  'TAP AN EXAMPLE': 'BİR ÖRNEĞE DOKUN',
  'Describe your meal, supplements, or snap a nutrition label.':
    'Öğününü, takviyelerini yaz veya besin etiketini çek.',
  'Follow up anytime, e.g. "make it 50g whey and drop the banana".':
    'İstediğin gibi düzelt, örn. "50g whey yap ve muzu çıkar".',
  'Tweak, e.g. "50g whey" or "+ 1 banana"…': 'Düzelt, örn. "50g whey" veya "+ 1 muz"…',
  'The AI Assistant uses your own free Gemini key directly from your device (with live Google Search for brands & label photos). Saved locally and shared with Profile & Label OCR.':
    'AI Asistanı kendi ücretsiz Gemini anahtarını doğrudan cihazından kullanır (marka ve etiketler için canlı Google Araması ile). Yerel saklanır.',
  'DETECTED ITEMS': 'ALGILANAN ÜRÜNLER',
  'items detected': 'ürün algılandı',
  'item(s) ready to sync': 'ürün kayda hazır',
  'NO ITEMS SELECTED': 'ÜRÜN SEÇİLMEDİ',
  'Log Selected': 'Seçilenleri Kaydet',
  'Copy Yesterday': 'Dünü Kopyala',
  'COPY YESTERDAY': 'DÜNÜ KOPYALA',
  'COPY SELECTED': 'SEÇİLENLERİ KOPYALA',
  'Clone yesterday’s meals': 'Dünkü öğünleri kopyala',
  'entries copied from yesterday': 'kayıt dünden kopyalandı',
  'Quick Macros': 'Hızlı Makro',
  'QUICK MACROS': 'HIZLI MAKRO',
  'Quick Macro Entry': 'Hızlı Makro Girişi',
  'Quick log': 'Hızlı kayıt',
  'Log macros directly': 'Makroları doğrudan kaydet',
  'LABEL (OPTIONAL)': 'ETİKET (İSTEĞE BAĞLI)',
  'KCAL (4P + 4C + 9F)': 'KCAL (4P + 4K + 9Y)',
  'KCAL (OVERRIDE)': 'KCAL (ELLE)',
  'Tap number to override': 'Değiştirmek için sayıya dokun',
  'Reset to auto': 'Otomatiğe sıfırla',
  'Mensa / Restaurant': 'Yemekhane / Restoran',
  'Chicken Bowl': 'Tavuklu Kase',
  'Quark Bowl': 'Yoğurtlu Kase',
  'Salmon Plate': 'Somon Tabağı',
  Quark: 'Lor / Quark',
  'Custom Entry': 'Özel Giriş',
  'Custom entry (0 ms, offline)': 'Özel giriş (0 ms, çevrimdışı)',
  'Custom local (0 ms)': 'Yerel kayıt (0 ms)',
  '1-Tap Supplement Stack': 'Tek Dokunuş Takviye Paketi',
  'Edit Daily Supp Stack': 'Günlük Takviye Paketini Düzenle',
  'Edit Supp Stack': 'Takviyeleri Düzenle',
  'Daily Supp Stack saved': 'Günlük takviye paketi kaydedildi',
  'Daily Supp Stack already logged today · tap gear to edit':
    'Günlük takviyeler bugün kaydedildi · düzenlemek için dişliye dokun',
  'YOUR STACK': 'PAKETİN',
  'Empty — add whey, creatine, omega-3, or custom items below.':
    'Boş — aşağıdan whey, kreatin, omega-3 veya özel ürün ekle.',
  'Search whey, creatine, vitamin D…': 'Whey, kreatin, D vitamini ara…',
  'Remove item': 'Ürünü kaldır',
  'NEW PRODUCT': 'YENİ ÜRÜN',
  'New Product': 'Yeni Ürün',
  'New product entry': 'Yeni ürün girişi',
  'Unknown → New': 'Bilinmiyor → Yeni',
  Product: 'Ürün',
  'Product Name': 'Ürün Adı',
  Brand: 'Marka',
  'Brand (optional)': 'Marka (isteğe bağlı)',
  'Name (e.g. Whey Isolate)': 'Ad (örn. Whey İzolat)',
  'e.g. ESN Designer Whey': 'örn. Whey Protein',
  'NUTRITION PER 100 G': '100 G BAŞINA BESİN DEĞERİ',
  'Scan Nutrition Label (AI)': 'Besin Etiketini Tara (AI)',
  'Scanning label with AI…': 'Etiket AI ile taranıyor…',
  'Nutrition facts extracted via Gemini AI — review & save.':
    'Besin değerleri Gemini AI ile okundu — kontrol et ve kaydet.',
  'AI label scan failed. Check your API key or enter values manually.':
    'AI etiket taraması başarısız. API anahtarını kontrol et veya değerleri elle gir.',
  'Optional: Add your personal Gemini API key in Profile → Settings for automatic label OCR. You can fill the 4 fields below right away.':
    'İsteğe bağlı: Otomatik etiket taraması için Profil → Ayarlar kısmına Gemini API anahtarını ekle. Aşağıdaki 4 alanı hemen doldurabilirsin.',
  '1-TAP SAVE': 'TEK DOKUNUŞ KAYDET',
  'SAVE LOCALLY & LOG': 'YEREL KAYDET VE EKLE',
  'Save & Log': 'Kaydet ve Ekle',
  'Save & log': 'Kaydet',
  'Saved locally — future scans resolve in 0 ms.':
    'Yerel kaydedildi — sonraki taramalar 0 ms içinde açılır.',
  'Fix macros': 'Makroları düzelt',
  'Fix & Save Locally': 'Düzelt ve Kaydet',
  'FIX & SAVE LOCALLY': 'DÜZELT VE YEREL KAYDET',
  'Corrected macros saved locally (0 ms)': 'Düzeltilen makrolar yerel kaydedildi (0 ms)',
  'Check Macros': 'Makroları Kontrol Et',
  'Search / History': 'Arama / Geçmiş',
  'Search (offline seed) or e.g. 250g quark…': 'Ara (çevrimdışı) veya örn. 250g yoğurt…',
  'Search Online': 'Çevrimiçi Ara',
  'SEARCHING…': 'ARANIYOR…',
  'Loading online results…': 'Çevrimiçi sonuçlar yükleniyor…',
  'OFFLINE MATCHES': 'ÇEVRİMDIŞI EŞLEŞMELER',
  'Cache hit': 'Önbellekten',
  'Auto-cached offline (0 ms)': 'Çevrimdışı önbellek (0 ms)',
  'History (0 ms)': 'Geçmiş (0 ms)',
  'History hit (0 ms, offline)': 'Geçmişten (0 ms, çevrimdışı)',
  'DE Seed (Offline)': 'Çevrimdışı Liste',
  'DE Seed hit (0 ms, offline)': 'Çevrimdışı listeden (0 ms)',
  'Open Food Facts (API)': 'Open Food Facts (API)',
  'No local match — use "Custom Entry".': 'Yerel eşleşme yok — "Özel Giriş" kullan.',
  'No offline match — tap "Search Online" or press Enter for Open Food Facts.':
    'Çevrimdışı eşleşme yok — Open Food Facts için "Çevrimiçi Ara"ya dokun veya Enter’a bas.',
  'No online matches found on Open Food Facts.': 'Open Food Facts üzerinde eşleşme bulunamadı.',
  'Components detected — adjust grams before saving.':
    'Bileşenler algılandı — kaydetmeden önce gramları ayarla.',
  'SELECT PREP / SAUCE': 'PİŞİRME / SOS SEÇ',
  'Offline queue': 'Çevrimdışı kuyruk',
  'Voice input': 'Sesli giriş',
  'Voice input unavailable · sample inserted': 'Sesli giriş kullanılamıyor · örnek eklendi',
  'Micronutrients & fiber': 'Mikro besinler ve lif',
  'Tap any nutrient for function & food sources. Amino acids are estimated from logged protein when not explicitly declared.':
    'Görev ve kaynakları görmek için herhangi bir besine dokun. Amino asitler belirtilmediğinde proteinden tahmin edilir.',
  'Fatty acids': 'Yağ asitleri',
  'Omega-6 : Omega-3 ratio': 'Omega-6 : Omega-3 oranı',
  'Target ≤ 5:1': 'Hedef ≤ 5:1',
  'target ≤ 5:1': 'hedef ≤ 5:1',
  'optimal ≤ 5:1': 'ideal ≤ 5:1',
  'Energy today': 'Bugünkü enerji',
  'Daily macros': 'Günlük makrolar',
  'Adaptive TDEE': 'Adaptif TDEE',
  'Adaptive expenditure': 'Adaptif harcama',
  'Avg kcal/day': 'Ort. kcal/gün',
  'days data': 'gün veri',
  Calibrating: 'Kalibre ediliyor',
  'Weekly check-in': 'Haftalık check-in',
  'Run weekly check-in': 'Haftalık check-in çalıştır',
  'Check-in history': 'Check-in geçmişi',
  'Check-in paused (Profile)': 'Check-in duraklatıldı (Profil)',
  'No meals logged today yet.': 'Bugün henüz öğün kaydedilmedi.',
  'No entries today yet — use Text, Barcode, or Photo above.':
    'Bugün kayıt yok — yukarıdan Metin, Barkod veya Fotoğraf kullan.',
  'Search food or brand…': 'Yiyecek veya marka ara…',
  'Ask AI or dictate your meal…': 'AI’a sor veya öğününü yaz…',
  'Checking nutrition & brands…': 'Besin değerleri kontrol ediliyor…',
  'Analyzing meal…': 'Öğün analiz ediliyor…',
  Function: 'Görev',
  Sources: 'Kaynaklar',
  Supplement: 'Takviye',

  // Volume Tab
  'Working Sets per Muscle': 'Kas Başına Çalışma Setleri',
  'Working sets per muscle': 'Kas başına çalışma setleri',
  'Working sets & training days': 'Çalışma setleri ve antrenman günleri',
  Direct: 'Doğrudan',
  Indirect: 'Dolaylı',
  'No volume yet': 'Henüz hacim yok',
  'Create your training days and exercises in the Workout tab — your direct and indirect sets per muscle will appear here automatically.':
    'Workout sekmesinde antrenman günlerini ve egzersizlerini oluştur — kas başına doğrudan ve dolaylı setler burada otomatik görünür.',
  'Planned / wk': 'Plan / hf',
  'Logged (7d)': 'Son 7g',
  'Logged last 7d': 'Son 7 gün',
  'Training calendar': 'Antrenman takvimi',
  'Monthly training calendar': 'Aylık antrenman takvimi',
  'Workout days this month': 'Bu ayki antrenman günleri',
  'No workouts logged this month yet': 'Bu ay henüz antrenman kaydedilmedi',
  'Tap a trained day for details': 'Detaylar için antrenman gününe dokun',
  Trained: 'Antrenman',
  'Previous month': 'Önceki ay',
  'Next month': 'Sonraki ay',
  'No workouts logged yet.': 'Henüz antrenman kaydedilmedi.',
  'Weekly volume': 'Haftalık hacim',
  Planned: 'Planlanan',
  Logged: 'Tamamlanan',

  // Lemurmin / Avatar Tab & Voice Studio
  'Physique status': 'Fizik durumu',
  'Auto-sync (Mon–Sun)': 'Oto-senkron (Pzt–Paz)',
  'Weekly Score': 'Haftalık Skor',
  'Weekly score (Auto-sync)': 'Haftalık skor (Oto)',
  'VOLUME SYNC': 'HACİM SENKRONU',
  'FOOD SYNC': 'BESLENME SENKRONU',
  'pts/workout': 'puan/antr.',
  'pts/hit day': 'puan/gün',
  Hold: 'Koru',
  Up: 'Seviye+',
  BUILDING: 'GELİŞİYOR',
  PROTECTED: 'KORUMALI',
  Protected: 'Korumalı',
  Recovery: 'Toparlanma',
  'Recovery Mode': 'Toparlanma Modu',
  'Recovery mode active · Level & streak protected':
    'Toparlanma modu aktif · Seviye ve seri korunuyor',
  'Max level held · Streak +1': 'Maks. seviye korundu · Seri +1',
  'W Streak': 'Hf Seri',
  'Tap Lemurmin': 'Lemurmin’e dokun',
  'Food Hit = at least 1 meal logged & ≥ 90% protein target. Week rollover & level updates run automatically every Monday.':
    'Beslenme günü = en az 1 öğün kaydı ve ≥ %90 protein hedefi. Haftalık değerlendirme her Pazartesi otomatik yapılır.',
  '4-Week history': '4 Haftalık geçmiş',
  'Share Card (PNG)': 'Kartı Paylaş (PNG)',
  'Generating Share Card…': 'Paylaşım kartı oluşturuluyor…',
  'Share card ready': 'Paylaşım kartı hazır',
  'Share card saved as PNG': 'Kart PNG olarak kaydedildi',
  'Share card cancelled': 'Paylaşım iptal edildi',
  'Lemur Voice Studio': 'Lemurmin Ses Stüdyosu',
  'Lemur Custom Sounds': 'Özel Lemurmin Sesleri',
  'Record custom Lemur sounds': 'Özel Lemurmin sesleri kaydet',
  'Record short voice effects played when tapping Lemurmin. Speech bubble texts stay the same.':
    'Lemurmin’e dokunduğunda çalacak kısa ses efektleri kaydet. Konuşma balonu metinleri aynı kalır.',
  'Record (max 3s)': 'Kaydet (maks. 3sn)',
  'Stop recording': 'Kaydı durdur',
  'Recording …': 'Kaydediliyor…',
  'Recording was too short — try again.': 'Kayıt çok kısaydı — tekrar dene.',
  'Import audio file': 'Ses dosyası yükle',
  'Audio imported': 'Ses yüklendi',
  'Failed to import audio file.': 'Ses dosyası yüklenemedi.',
  'Failed to save sound.': 'Ses kaydedilemedi.',
  'File is too large (max 3 MB).': 'Dosya çok büyük (maks. 3 MB).',
  'Microphone permission denied or unavailable.': 'Mikrofon izni reddedildi veya kullanılamıyor.',
  'Microphone recording is not supported in this browser. Use file upload instead.':
    'Bu tarayıcıda mikrofon kaydı desteklenmiyor. Dosya yüklemeyi kullan.',
  'No custom sound for this mood yet. Currently using the creamy default sound.':
    'Bu ruh hali için özel ses yok. Şu an varsayılan ses kullanılıyor.',
  'Saved sounds': 'Kayıtlı sesler',
  'Lemur sound saved': 'Lemurmin sesi kaydedildi',
  'Random shuffle': 'Rastgele çal',
  'Speech bubbles in this stage': 'Bu aşamadaki replikler',
  'Sound & Haptics': 'Ses ve Titreşim',
  'Toggle Sound & Haptics': 'Ses ve Titreşimi Aç/Kapat',
  'Micro-sounds & haptics on': 'Mikro sesler ve titreşim açık',
  'Mute sound': 'Sesi kapat',
  'Unmute sound': 'Sesi aç',
  Muted: 'Sessiz',
  'Weekly gym goal': 'Haftalık antrenman hedefi',
  'Weekly food goal': 'Haftalık beslenme hedefi',

  // Profile Tab & Tour
  'Energy, Goal & Weight Hub': 'Enerji, Hedef ve Kilo Merkezi',
  'Energy, goal & backup': 'Enerji, hedef ve yedek',
  'Log weight': 'Kilo kaydet',
  'Today weight in kg': 'Bugünkü kilo (kg)',
  Scale: 'Tartı',
  Trend: 'Trend',
  'Scale weight': 'Tartı kilosu',
  'Trend weight': 'Trend kilo',
  'Weight trend': 'Kilo trendi',
  'Weight trend (EWMA)': 'Kilo trendi (EWMA)',
  'EWMA trend line': 'EWMA trend çizgisi',
  'Daily scale (raw)': 'Günlük tartı',
  'Target budget': 'Hedef bütçe',
  'Target range': 'Hedef aralık',
  Target: 'Hedef',
  'Coaching mode': 'Koçluk modu',
  'Auto macros': 'Oto makro',
  'Auto split': 'Oto dağılım',
  'Custom targets': 'Özel hedefler',
  'Custom budget': 'Özel bütçe',
  'Fat floor active': 'Yağ alt sınırı aktif',
  'Fat floor & protein protected, carbs adjusted':
    'Yağ alt sınırı ve protein korundu, karbonhidrat ayarlandı',
  'Fat minimum & protein are automatically protected at low calorie budgets.':
    'Düşük kalori bütçelerinde minimum yağ ve protein otomatik korunur.',
  'Body stats, g/kg & Plateau': 'Vücut verileri, g/kg ve Plato',
  '10% plateau adjustment': '%10 plato ayarı',
  'Weight forecast': 'Kilo tahmini',
  'Weight projection': 'Kilo tahmini',
  'Target weight': 'Hedef kilo',
  'Target weight (kg)': 'Hedef kilo (kg)',
  'Target weight in kg': 'Hedef kilo (kg)',
  'With current': 'Mevcut ile',
  'You are right at your target weight.': 'Tam hedef kilondasın.',
  'Pick a calorie scenario below (or adjust cut/bulk) to project your target date.':
    'Hedef tarihini görmek için aşağıdan bir kalori senaryosu seç.',
  'Check-in pause & Habits Backfill': 'Check-in duraklatma ve geçmiş',
  'Pause check-in': 'Check-in duraklat',
  'Diet Break': 'Diyet Molası',
  'Pause Check-Ins': 'Check-in Duraklat',
  'Vacation / Sick': 'Tatil / Hastalık',
  'Creatine Started': 'Kreatin Başladı',
  'Started creatine': 'Kreatin başladı',
  'Days (14–30)': 'Gün (14–30)',
  'Backfill 14–30 days': '14–30 gün doldur',
  'Apply backfill': 'Geçmişi uygula',
  'App Guide': 'Uygulama Rehberi',
  'App Tour & Guide': 'Uygulama Turu ve Rehber',
  'Interactive walkthrough of all tabs & buttons': 'Tüm sekmeler ve butonlar için interaktif tur',
  'Close tour': 'Turu kapat',
  'Copy summary for Gemini / AI': 'Gemini / AI için özeti kopyala',
  'Copied for Gemini — ready to paste': 'Gemini için kopyalandı — yapıştırmaya hazır',
  'Copy failed': 'Kopyalama başarısız',
  'Backup & data': 'Yedek ve veriler',
  'All data is stored locally on this device. Export or import your JSON backup anytime.':
    'Tüm veriler bu cihazda yerel saklanır. JSON yedeğini istediğin zaman dışa veya içe aktarabilirsin.',
  'Export JSON': 'JSON Dışa Aktar',
  'Import JSON': 'JSON İçe Aktar',
  'Backup exported': 'Yedek dışa aktarıldı',
  'Backup restored': 'Yedek geri yüklendi',
  'Invalid backup file': 'Geçersiz yedek dosyası',
  'Data reset': 'Veriler sıfırlandı',
  'Training day deleted': 'Antrenman günü silindi',
  'Exercise added': 'Egzersiz eklendi',
  'Workout discarded': 'Antrenman iptal edildi',
  'Exercise swapped': 'Egzersiz değiştirildi',
  'Weekly check-in updated': 'Haftalık check-in güncellendi',
  'Target budget updated': 'Hedef bütçe güncellendi',
  'Daily activity updated': 'Günlük aktivite güncellendi',
  'Saved to offline queue': 'Çevrimdışı kuyruğa kaydedildi',
  'Hypertrophy Fundamentals & Execution': 'Hipertrofi Temelleri ve Teknik',
  'Mechanical tension, execution quality, RPE/RIR & progressive overload':
    'Mekanik gerilim, teknik kalitesi, RPE/RIR ve kademeli yükleme',
  'Volume, Frequency & Split Architecture': 'Hacim, Sıklık ve Split Mimarisi',
  '10–20 sets/week, 2× frequency & optimal 2–6 day splits':
    'Haftada 10–20 set, 2× sıklık ve 2–6 günlük splitler',
  'Arm & Forearm Specialization': 'Kol ve Ön Kol Uzmanlaşması',
  'Biceps, triceps & forearm biomechanics including 3-stimulus model':
    'Biceps, triceps ve ön kol biyomekaniği (3 uyaran modeli)',
  'Recovery, Deloads & Deficit Adjustments': 'Toparlanma, Deload ve Definasyon',
  'Deload timing, sleep cycles, LISS cardio & deficit volume management':
    'Deload zamanlaması, uyku döngüleri, LISS kardiyo ve hacim yönetimi',
  'Delete all local data and start fresh?': 'Tüm yerel veriler silinip sıfırdan başlansın mı?',
  'Reset app': 'Uygulamayı sıfırla',
  'Reset all data': 'Tüm verileri sıfırla',
  '14-Day Adaptive TDEE Calibration': '14 Günlük Adaptif TDEE Kalibrasyonu',
  '40 pts max': 'maks. 40 puan',
  '60 pts max': 'maks. 60 puan',
  '> 14d': '> 14g',
  'Backup recommended': 'Yedek önerilir',
  'Custom Lemur voices active': 'Özel Lemurmin sesleri aktif',
  'Edit goals': 'Hedefler',
  'Last backup': 'Son yedek',
  Never: 'Hiç',
  'Open settings': 'Ayarları aç',
  Settings: 'Ayarlar',
  Voice: 'Ses',
  'Weight today': 'Bugünkü kilo',
  'Weight, energy & goal': 'Kilo, enerji ve hedef',
  'Your TDEE is actively calculated from your EWMA weight trend and logged calorie intake.':
    'TDEE değerin, EWMA kilo trendin ve kaydettiğin kalorilerden canlı olarak hesaplanır.',
  'last 7d': 'son 7g',
  '1v1 Buddy Mode': '1v1 Buddy Modu',
  '1v1 Buddy Pairing': '1v1 Buddy Eşleştirme',
  '3+ consecutive Food Hit days — Protein Streak active.':
    'Üst üste 3+ beslenme günü — Protein Serisi aktif.',
  'Active pair code': 'Aktif eşleşme kodu',
  'At least 1 workout logged today — fresh pump active.':
    'Bugün en az 1 antrenman kaydedildi — taze pump aktif.',
  'Buddy unlinked': 'Buddy bağlantısı kesildi',
  Copied: 'Kopyalandı',
  Copy: 'Kopyala',
  'Could not create pair code.': 'Eşleşme kodu oluşturulamadı.',
  'Crunchtime Storm': 'Son Dakika Fırtınası',
  'Dumbbell (Crunchtime)': 'Dambıl (Son Dakika)',
  'Failed to join pair.': 'Eşleşmeye katılınamadı.',
  'Fresh Pump': 'Taze Pump',
  'Generate Pair Code (LEM-XXXX)': 'Kod Oluştur (LEM-XXXX)',
  'Imbalance detected: 2+ workouts in 10d with 0 direct quad/back sets.':
    'Dengesizlik: Son 10 günde 2+ antrenman, 0 doğrudan bacak/sırt seti.',
  'Inspect Buddy Lemurmin': 'Buddy Lemurmin’i incele',
  Join: 'Katıl',
  'Link with a Buddy': 'Bir Buddy ile eşleş',
  'Mock Buddy Preview': 'Mock Buddy Önizleme',
  'Name saved': 'İsim kaydedildi',
  'No Back (10d)': 'Sırt Yok (10g)',
  'No Legs (10d)': 'Bacak Yok (10g)',
  'No Legs Debuff': 'Bacak Yok Debuff',
  'Pair code not found.': 'Eşleşme kodu bulunamadı.',
  'Privacy-first: Only your Lemurmin snapshot (~150 bytes: name, level, score, mood & buffs) is synced — never body weight, calories, macros, or raw logs.':
    'Gizlilik öncelikli: Sadece Lemurmin durumu (~150 bayt: ad, seviye, skor, ruh hali) senkronize edilir — kilo, kalori veya ham kayıtlar asla paylaşılmaz.',
  'Protein Streak': 'Protein Serisi',
  'Pump / Sweat (Trained today)': 'Pump / Ter (Bugün antrenman)',
  'Shaker (3+d Protein)': 'Shaker (3+g Protein)',
  'Steady idle physique state.': 'Sakin fizik durumu.',
  'Tap your Lemurmin': 'Lemurmin’ine dokun',
  'Test the 1v1 shared scene & live states immediately without backend keys':
    'Backend olmadan 1v1 ortak sahneyi ve canlı durumları hemen test et',
  'Unlink Buddy': 'Buddy’yi ayır',
  'Weekend >= 16:00 & under 50 pts — Crunchtime!':
    'Hafta sonu >= 16:00 ve 50 puan altı — Son Dakika!',
  You: 'Sen',
  'Your display name': 'Görünen adın',
  synced: 'senkron',
  'Switch view': 'Görünümü değiştir',
}

/**
 * Translates dynamic / interpolated English strings passed to tr(de, en)
 * into natural Russian or Turkish.
 */
export function translateDynamicEn(lang: 'ru' | 'tr', en: string): string | null {
  let m: RegExpMatchArray | null

  // Save workout (X of Y sets completed)?
  m = en.match(/^Save workout \((\d+) of (\d+) sets completed\)\?$/)
  if (m) {
    return lang === 'ru'
      ? `Сохранить тренировку (выполнено ${m[1]} из ${m[2]} подх.)?`
      : `Antrenman kaydedilsin mi (${m[2]} setten ${m[1]} tamamlandı)?`
  }

  // Plan "X" imported (Y days)
  m = en.match(/^Plan "(.+)" imported \((\d+) days\)$/)
  if (m) {
    return lang === 'ru'
      ? `План «${m[1]}» импортирован (${m[2]} дн.)`
      : `"${m[1]}" planı aktarıldı (${m[2]} gün)`
  }

  // X knowledge sources active
  m = en.match(/^(\d+) knowledge sources active$/)
  if (m) {
    return lang === 'ru' ? `Активно источников знаний: ${m[1]}` : `${m[1]} bilgi kaynağı aktif`
  }

  // In X wk
  m = en.match(/^In (\d+) wk$/)
  if (m) {
    return lang === 'ru' ? `Через ${m[1]} нед.` : `${m[1]} hf içinde`
  }

  // Week-end: Level up → LVL X (Y)
  m = en.match(/^Week-end: Level up → LVL (\d+) \((.+)\)$/)
  if (m) {
    return lang === 'ru'
      ? `Итог недели: Повышение → LVL ${m[1]} (${m[2]})`
      : `Hafta sonu: Seviye atla → LVL ${m[1]} (${m[2]})`
  }

  // Week-end: Hold LVL X · Y pts to level up
  m = en.match(/^Week-end: Hold LVL (\d+) · (\d+) pts to level up$/)
  if (m) {
    return lang === 'ru'
      ? `Итог недели: Удержание LVL ${m[1]} · ещё ${m[2]} очк. до роста`
      : `Hafta sonu: LVL ${m[1]} koru · seviye için ${m[2]} puan`
  }

  // X pts to hold (50) · Y pts to level up
  m = en.match(/^(\d+) pts to hold \(50\) · (\d+) pts to level up$/)
  if (m) {
    return lang === 'ru'
      ? `${m[1]} очк. до удержания (50) · ${m[2]} очк. до роста`
      : `Koruma (50) için ${m[1]} puan · seviye için ${m[2]} puan`
  }

  // Barcode X not found — quick entry opened.
  m = en.match(/^Barcode (.+) not found — quick entry opened\.$/)
  if (m) {
    return lang === 'ru'
      ? `Штрихкод ${m[1]} не найден — открыт быстрый ввод.`
      : `${m[1]} barkodu bulunamadı — hızlı giriş açıldı.`
  }

  // Max X clips per mood reached
  m = en.match(/^Max (\d+) clips per mood reached$/)
  if (m) {
    return lang === 'ru'
      ? `Максимум ${m[1]} клипов на настроение`
      : `Ruh hali başına en fazla ${m[1]} klip`
  }

  // New clip (X/Y)
  m = en.match(/^New clip \((\d+)\/(\d+)\)$/)
  if (m) {
    return lang === 'ru' ? `Новый клип (${m[1]}/${m[2]})` : `Yeni klip (${m[1]}/${m[2]})`
  }

  // Note "X" saved.
  m = en.match(/^Note "(.+)" saved\.$/)
  if (m) {
    return lang === 'ru' ? `Заметка «${m[1]}» сохранена.` : `"${m[1]}" notu kaydedildi.`
  }

  // "X" saved (Yk chars) — the coach now uses it.
  m = en.match(/^"(.+)" saved \((\d+)k chars\) — the coach now uses it\.$/)
  if (m) {
    return lang === 'ru'
      ? `«${m[1]}» сохранён (${m[2]}k симв.) — тренер уже использует его.`
      : `"${m[1]}" kaydedildi (${m[2]}k karakter) — koç artık kullanıyor.`
  }

  // Request failed (X). Please try again.
  m = en.match(/^Request failed \((.+)\)\. Please try again\.$/)
  if (m) {
    return lang === 'ru'
      ? `Ошибка запроса (${m[1]}). Попробуй ещё раз.`
      : `İstek başarısız (${m[1]}). Lütfen tekrar dene.`
  }

  // Training day "X" created
  m = en.match(/^Training day "(.+)" created$/)
  if (m) {
    return lang === 'ru' ? `День «${m[1]}» создан` : `"${m[1]}" günü oluşturuldu`
  }

  // Backfill (X days) applied
  m = en.match(/^Backfill \((\d+) days\) applied$/)
  if (m) {
    return lang === 'ru'
      ? `История за ${m[1]} дн. применена`
      : `${m[1]} günlük geçmiş uygulandı`
  }

  // Saved · +X kcal
  m = en.match(/^Saved · \+(\d+) kcal$/)
  if (m) {
    return lang === 'ru' ? `Сохранено · +${m[1]} ккал` : `Kaydedildi · +${m[1]} kcal`
  }

  // Weight logged · X kg
  m = en.match(/^Weight logged · (.+) kg$/)
  if (m) {
    return lang === 'ru' ? `Вес записан · ${m[1]} кг` : `Kilo kaydedildi · ${m[1]} kg`
  }

  // Swapped to X
  m = en.match(/^Swapped to (.+)$/)
  if (m) {
    return lang === 'ru' ? `Заменено на ${m[1]}` : `${m[1]} ile değiştirildi`
  }

  // X added
  m = en.match(/^(.+) added$/)
  if (m) {
    return lang === 'ru' ? `${m[1]} добавлено` : `${m[1]} eklendi`
  }

  return null
}
