
// ============================================================
// CHANGELOG (История версий приложения)
// ============================================================
// Добавляйте новые записи в начало этого массива.
// Текущая версия = первая запись (CHANGELOG[0].version).
// Формат даты: 'ДД.ММ.ГГГГ'.
// Для каждого изменения указывайте русский и английский варианты.
// ============================================================

const CHANGELOG = [
    {
version: '1.8.0',
date: '18.12.2026',
changes: [
{
ru: 'Блоки отдыха во вкладке «Свои»: кнопка 🛌 открывает меню, где можно добавлять и убирать периоды отдыха — с названием, расписанием, длительностью и выбором блоков плана или всего плана.',
en: 'Rest blocks on the Custom tab: the 🛌 button opens a menu where you can add and remove rest periods — with a name, schedule, duration and a choice of plan blocks or the whole plan.'
},
{
ru: 'В дни отдыха блоки плана подсвечиваются голубым, блокируются и уходят вниз списка, их упражнения помечаются ❄ в истории и календаре; расписание отдыха видно в отдельном календаре, а плановый отдых не сбрасывает серию тренировок.',
en: 'On rest days plan blocks turn blue, are locked and move to the bottom of the list, and their exercises are marked with ❄ in history and the calendar; the rest schedule has its own calendar view, and planned rest does not break your training streak.'
}
]
},
    {
version: '1.7.1',
date: '13.12.2026',
changes: [
{
ru: 'Новое упражнение: «Удары гантелями от себя стоя» — с меткой «Волейбол», нагружает переднюю дельту, грудь, трицепс, зубчатую и мышцы кора.',
en: 'New exercise: Standing Dumbbell Punches — tagged "Volleyball", targeting front delts, chest, triceps, serratus and core.'
},
{
ru: 'Перемешивание упражнений в блоке: кнопка 🔀 меняет порядок на сегодня (вместе с вложенными блоками), ↺ возвращает исходный порядок плана.',
en: 'Shuffle exercises inside a block: the 🔀 button changes today’s order (including nested blocks), ↺ restores the original plan order.'
},
{
ru: 'В настройках блока появился режим «Перемешивать упражнения каждый день»: порядок меняется сам раз в сутки и остаётся стабильным в течение дня, такие блоки помечены 🔀 в плане.',
en: 'Block settings now offer "Shuffle exercises every day": the order changes automatically once per day and stays the same all day; such blocks are marked with 🔀 in the plan.'
},
{
ru: 'У упражнений внутри блоков появилось поле «начиная с»: дата старта теперь учитывается даже при расписании «как у блока» и показывается в списке упражнений.',
en: 'Exercises inside blocks now have a "starting from" field: the start date is respected even with the "as parent" schedule and is shown in the exercise list.'
},
{
ru: 'Упражнение больше нельзя отметить выполненным с пустыми повторениями: появляется подсказка, а поля повторений подсвечиваются красным.',
en: 'An exercise can no longer be marked as done with empty reps: a hint appears and the rep inputs are highlighted in red.'
},
{
ru: 'Рейтинг растёт быстрее на больших объёмах: после 5500 кг награда увеличивается на 1 очко каждые 5000 кг вместо 10000 кг.',
en: 'Rating grows faster at high volumes: above 5500 kg the reward increases by 1 point every 5000 kg instead of 10000 kg.'
},
{
ru: 'Ускорены поиск и пересчёт рекордов: история упражнения и проверка «все подходы одинаковые» кэшируются, а поиск обновляется без лишних перерисовок.',
en: 'Faster search and record recalculation: exercise history and the "all sets identical" check are cached, and search updates without extra re-renders.'
},
{
ru: 'Выполненные и отменённые упражнения больше не мигают при обновлении списка тренировок.',
en: 'Completed and cancelled exercises no longer flicker when the workout list updates.'
}
]
},
{
version: '1.7.0',
date: '12.12.2026',
changes: [
{
ru: 'Исправлен учёт упражнений на время (планка, висы, статика): секунды пересчитываются в повторения, поэтому тоннаж, усталость, рейтинг и рекорды теперь считаются корректно.',
en: 'Fixed timed exercises (plank, hangs, static holds): seconds are converted into reps, so tonnage, fatigue, rating and records are now calculated correctly.'
},
{
ru: 'Усталость мышц видна прямо в тренировке: мышцы в карточках подсвечены цветом, добавлены предупреждения и автоотмена упражнений при перетрене с возможностью вернуть их обратно.',
en: 'Muscle fatigue is now visible during a workout: muscles are colour-coded on exercise cards, with warnings and automatic cancellation of overtrained exercises — you can bring them back.'
},
{
ru: 'В карточке упражнения показывается лучшая прошлая тренировка («Лучший раз»), а расчётный 1ПМ для собственного веса отображается в дополнительном весе.',
en: 'Exercise cards now show your best previous session ("Best"), and the estimated 1RM for bodyweight exercises is displayed as added weight.'
},
{
ru: 'Добавлен поиск по плану во вкладке «Свои»: переход по совпадениям, автоматическое раскрытие вложенных блоков и счётчик найденного внутри каждого блока.',
en: 'Added search inside your plan on the Custom tab: jump between matches, nested blocks expand automatically, and each block shows how many matches it contains.'
},
{
ru: 'Колесо фортуны: фильтр по усталости мышц, поиск по мышцам и разделам тела, а без выбранных фильтров в пул попадают все упражнения.',
en: 'Fortune wheel: filter by muscle fatigue, search by muscles and body parts, and with no filters selected every exercise goes into the pool.'
},
{
ru: 'Уточнены коэффициенты пропорций тела — убраны «ложные лидеры»; подбор упражнений расширен и учитывает статику и упражнения на время.',
en: 'Body proportion coefficients refined — false leaders removed; exercise suggestions expanded and now cover static and timed exercises.'
},
{
ru: 'Исправлено обучение: шаги больше не перескакивают вперёд и корректно работают на английском языке.',
en: 'Fixed the tutorial: steps no longer skip ahead and now work correctly in English.'
},
{
ru: 'Убраны повторяющиеся рекомендации в «Тренере», ускорен пересчёт усталости и очищен неиспользуемый код.',
en: 'Removed duplicate recommendations in Trainer, sped up fatigue recalculation and cleaned up unused code.'
}
]
},

  {
    version: '1.6.0',
    date: '08.12.2026',
    changes: [
      {
        ru: 'Во вкладке «Тренер» появилось сравнение пропорций тела: приложение находит отстающие мышцы и подбирает упражнения с нужным весом, которые можно сразу добавить в тренировку.',
        en: 'The Trainer tab now compares your body proportions: it finds lagging muscles and suggests exercises with the weight you need — ready to add to today’s workout.'
      }
    ]
  },
    {
    version: '1.5.1',
    date: '07.12.2026',
    changes: [
      {
        ru: 'Дельтовидные разделены на передние и средние',
        en: 'The delts are divided into front and side'
      }
    ]
  },
    {
    version: '1.5.0',
    date: '02.12.2026',
    changes: [
      {
        ru: 'Добавлено несколько новых упражнений',
        en: 'Several new exercises have been added'
      },
      {
        ru: 'Добавлены челленджи',
        en: 'Challenges added'
      },
      {
        ru: 'Обновлены графики в статистике',
        en: 'Updated charts in statistics'
      },
      {
        ru: 'Исправлены ошибки, связанные с собственным весом',
        en: 'Fixed bugs related to your own weight'
      },
      {
        ru: 'Добавлена история своего веса',
        en: 'Added weight history'
      },
      {
        ru: 'Небольшие изменения в анимации и переходах',
        en: 'Small changes in animation and transitions'
      }
    ]
  },
    {
    version: '1.4.0',
    date: '26.11.2026',
    changes: [
      {
        ru: 'Добавлен рейтинг',
        en: 'Added rating'
      },
      {
        ru: 'Добавлен турнир',
        en: 'Added a tournament'
      }
    ]
  },
    {
    version: '1.3.0',
    date: '24.11.2026',
    changes: [
      {
        ru: 'Исправлена критическая ошибка при отмене блока в конкретный день',
        en: 'Fixed a critical error when canceling the block on a specific day'
      },
      {
        ru: 'Изменены некоторые формулы, константы и изменена логика расчёта нагрузки мышц',
        en: 'Some formulas, constants have been changed , and the logic for calculating muscle load has been changed'
      },
      {
        ru: 'Исправлены ошибки перевода',
        en: 'Fixed translation issues'
      },
      {
        ru: 'Исправлены отображения шагов в обучении',
        en: 'Fixed the display of steps in training'
      },
      {
        ru: 'Исправлены ошибки интерфейса',
        en: 'Fixed interface issues'
      }
    ]
  },
  {
    version: '1.2.0',
    date: '23.11.2026',
    changes: [
      {
        ru: 'Исправлены мелкие ошибки интерфейса',
        en: 'Fixed minor interface issues'
      },
      {
        ru: 'Добавлено обучение',
        en: 'Added the interactive tutorial'
      },
      {
        ru: 'Исправлены мелкие ошибки в блоках',
        en: 'Fixed minor issues with blocks'
      },
      {
        ru: 'Добавлена поддержка английского языка',
        en: 'Added English-language support'
      }
    ]
  },
  {
    version: '1.1.0',
    date: '21.11.2026',
    changes: [
      {
        ru: 'Исправлена логика вычитания усталости (теперь учитывается, если вчера мышца не тренировалась)',
        en: 'Fixed fatigue reduction logic (muscles that were not trained yesterday are now taken into account)'
      },
      {
        ru: 'Дополнительный вес теперь корректно суммируется с собственным весом в упражнениях',
        en: 'Additional weight is now correctly added to bodyweight in exercises'
      },
      {
        ru: 'Исправлены мелкие баги в расчёте дневного тоннажа и отображении рекордов',
        en: 'Fixed minor bugs in daily tonnage calculations and record display'
      }
    ]
  },
  {
    version: '1.0.2',
    date: '19.11.2026',
    changes: [
      {
        ru: 'Улучшена стабильность работы приложения и исправлены мелкие ошибки интерфейса',
        en: 'Improved app stability and fixed minor interface issues'
      }
    ]
  },
  {
    version: '1.0.1',
    date: '17.11.2026',
    changes: [
      {
        ru: 'Добавлена поддержка новых пользовательских упражнений и меток',
        en: 'Added support for new custom exercises and tags'
      }
    ]
  },
  {
    version: '1.0.0',
    date: '15.11.2026',
    changes: [
      {
        ru: 'Первый релиз приложения',
        en: 'Initial release'
      },
      {
        ru: 'Базовый трекинг тренировок, усталости и прогресса',
        en: 'Basic workout, fatigue, and progress tracking'
      }
    ]
  }
];

// Текущая версия приложения
const APP_VERSION = CHANGELOG[0].version;
