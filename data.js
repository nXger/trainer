const MUSCLES = [
  {id:'legs',name:'Ноги и таз',groups:[
    {id:'quads',name:'Квадрицепсы',sub:['Прямая','Латеральная','Медиальная','Промежуточная']},
    {id:'hamstrings',name:'Бицепс бедра',sub:['Длинная головка','Короткая головка']},
    {id:'glutes',name:'Ягодицы',sub:['Большая','Средняя','Малая']},
    {id:'adductors',name:'Приводящие мышцы',sub:['Внутренняя поверхность бедра']},
    {id:'abductors',name:'Отводящие мышцы',sub:['Средняя ягодичная','Малая ягодичная']},
    {id:'calves',name:'Икры',sub:['Икроножная','Камбаловидная']},
    {id:'foot',name:'Сгибатели/разгибатели стопы и пальцев',sub:[]},
  ]},
  {id:'arms',name:'Руки',groups:[
    {id:'biceps',name:'Бицепс плеча',sub:['Длинная головка','Короткая головка']},
    {id:'triceps',name:'Трицепс плеча',sub:['Длинная','Латеральная','Медиальная']},
    {id:'brachialis',name:'Плечевая мышца (brachialis)',sub:[]},
    {id:'coracobrachialis',name:'Клювовидно-плечевая мышца',sub:[]},
    {id:'brachioradialis',name:'Плечелучевая мышца',sub:[]},
    {id:'supinator',name:'Супинатор',sub:[]},
    {id:'pronators',name:'Пронаторы',sub:[]},
    {id:'fcr',name:'Лучевой сгибатель запястья',sub:[]},
    {id:'fcu',name:'Локтевой сгибатель запястья',sub:[]},
    {id:'fds',name:'Поверхностный сгибатель пальцев',sub:[]},
    {id:'fdp',name:'Глубокий сгибатель пальцев',sub:[]},
    {id:'fpl',name:'Длинный сгибатель большого пальца кисти',sub:[]},
    {id:'ecrl',name:'Длинный лучевой разгибатель запястья',sub:[]},
    {id:'ecrb',name:'Короткий лучевой разгибатель запястья',sub:[]},
    {id:'ecu',name:'Локтевой разгибатель запястья',sub:[]},
    {id:'finger_extensors',name:'Разгибатели пальцев',sub:[]},
    {id:'ei',name:'Разгибатель указательного пальца',sub:[]},
    {id:'edm',name:'Разгибатель мизинца',sub:[]},
    {id:'apl',name:'Длинная мышца, отводящая большой палец кисти',sub:[]},
    {id:'thumb_extensors',name:'Разгибатели большого пальца (короткий и длинный)',sub:[]},
    {id:'fpb',name:'Короткий сгибатель большого пальца кисти',sub:[]},
    {id:'apb',name:'Короткая мышца, отводящая большой палец кисти',sub:[]},
    {id:'opponens_pollicis',name:'Противопоставляющая большой палец',sub:[]},
    {id:'adductor_pollicis',name:'Приводящая большой палец',sub:[]},
    {id:'adm',name:'Мышца, отводящая мизинец',sub:[]},
    {id:'fdm',name:'Короткий сгибатель мизинца',sub:[]},
    {id:'opponens_digiti_minimi',name:'Противопоставляющая мизинец',sub:[]},
    {id:'lumbricals',name:'Червеобразные мышцы',sub:[]},
    {id:'interossei',name:'Межкостные мышцы (ладонные и тыльные)',sub:[]},
  ]},
  {id:'chest',name:'Грудь',groups:[
    {id:'pectoralis_major',name:'Большая грудная',sub:['Ключичная/верхняя','Грудинная/средняя','Брюшная/нижняя']},
    {id:'pectoralis_minor',name:'Малая грудная',sub:[]},
    {id:'serratus',name:'Передняя зубчатая',sub:[]},
    {id:'intercostals',name:'Межреберные',sub:[]},
  ]},
  {id:'back',name:'Спина',groups:[
    {id:'lats',name:'Широчайшая мышца спины',sub:[]},
    {id:'traps',name:'Трапециевидная мышца',sub:['Верхняя','Средняя','Нижняя']},
    {id:'rhomboids',name:'Ромбовидные мышцы',sub:['Большая','Малая']},
    {id:'levator_scapulae',name:'Мышца, поднимающая лопатку',sub:[]},
    {id:'erectors',name:'Разгибатели спины',sub:[]},
    {id:'ql',name:'Квадратная мышца поясницы',sub:[]},
    {id:'rear_delts',name:'Задние дельты',sub:[]},
  ]},
  {id:'shoulders',name:'Плечи',groups:[
  {id:'front_delts',name:'Передняя дельта',sub:[]},
  {id:'side_delts',name:'Средняя дельта',sub:[]},
  {id:'rotator_cuff',name:'Вращательная манжета',sub:['Надостная','Подостная','Малая круглая','Подлопаточная']},
  {id:'teres',name:'Большая и малая круглые',sub:[]},
]},
  {id:'core',name:'Пресс и кор',groups:[
    {id:'rectus_abdominis',name:'Прямая мышца живота',sub:['Верхняя','Нижняя']},
    {id:'obliques',name:'Косые мышцы',sub:['Внешние','Внутренние']},
    {id:'transverse',name:'Поперечная мышца живота',sub:[]},
    {id:'iliopsoas',name:'Подвздошно-поясничная',sub:[]},
    {id:'pelvic_floor',name:'Мышцы тазового дна',sub:[]},
  ]},
  {id:'neck',name:'Шея',groups:[
    {id:'scm',name:'Грудино-ключично-сосцевидная',sub:[]},
    {id:'scalenes',name:'Лестничные',sub:[]},
    {id:'neck_extensors',name:'Подзатылочные / разгибатели шеи',sub:[]},
  ]},
];
const MUSCLE_BY_ID={};
MUSCLES.forEach(cat=>cat.groups.forEach(g=>{MUSCLE_BY_ID[g.id]=g}));
MUSCLE_BY_ID['forearm']={id:'forearm',name:'Предплечья (устаревшее)',sub:[]};
const MUSCLE_SECTION = {};
MUSCLES.forEach(cat => {
  cat.groups.forEach(g => { MUSCLE_SECTION[g.id] = { id: cat.id, name: cat.name }; });
});

const MUSCLE_COEF = {
  // Ноги и таз
  quads:{recovery_rate:0.78,daily_subtraction:0.020},
  hamstrings:{recovery_rate:0.77,daily_subtraction:0.020},
  glutes:{recovery_rate:0.78,daily_subtraction:0.020},
  adductors:{recovery_rate:0.75,daily_subtraction:0.025},
  abductors:{recovery_rate:0.76,daily_subtraction:0.020},
  calves:{recovery_rate:0.72,daily_subtraction:0.030},
  foot:{recovery_rate:0.70,daily_subtraction:0.030},

  // Руки
  biceps:{recovery_rate:0.72,daily_subtraction:0.030},
  triceps:{recovery_rate:0.72,daily_subtraction:0.030},
  brachialis:{recovery_rate:0.73,daily_subtraction:0.030},
  coracobrachialis:{recovery_rate:0.75,daily_subtraction:0.020},
  brachioradialis:{recovery_rate:0.68,daily_subtraction:0.030},
  supinator:{recovery_rate:0.67,daily_subtraction:0.030},
  pronators:{recovery_rate:0.68,daily_subtraction:0.030},
  fcr:{recovery_rate:0.68,daily_subtraction:0.030},
  fcu:{recovery_rate:0.68,daily_subtraction:0.030},
  fds:{recovery_rate:0.66,daily_subtraction:0.035},
  fdp:{recovery_rate:0.66,daily_subtraction:0.035},
  fpl:{recovery_rate:0.66,daily_subtraction:0.035},
  ecrl:{recovery_rate:0.68,daily_subtraction:0.030},
  ecrb:{recovery_rate:0.68,daily_subtraction:0.030},
  ecu:{recovery_rate:0.68,daily_subtraction:0.030},
  finger_extensors:{recovery_rate:0.68,daily_subtraction:0.030},
  ei:{recovery_rate:0.69,daily_subtraction:0.030},
  edm:{recovery_rate:0.69,daily_subtraction:0.030},
  apl:{recovery_rate:0.67,daily_subtraction:0.030},
  thumb_extensors:{recovery_rate:0.67,daily_subtraction:0.030},
  fpb:{recovery_rate:0.66,daily_subtraction:0.035},
  apb:{recovery_rate:0.66,daily_subtraction:0.035},
  opponens_pollicis:{recovery_rate:0.66,daily_subtraction:0.035},
  adductor_pollicis:{recovery_rate:0.66,daily_subtraction:0.035},
  adm:{recovery_rate:0.68,daily_subtraction:0.030},
  fdm:{recovery_rate:0.68,daily_subtraction:0.030},
  opponens_digiti_minimi:{recovery_rate:0.68,daily_subtraction:0.030},
  lumbricals:{recovery_rate:0.70,daily_subtraction:0.025},
  interossei:{recovery_rate:0.68,daily_subtraction:0.030},

  // Грудь
  pectoralis_major:{recovery_rate:0.72,daily_subtraction:0.030},
  pectoralis_minor:{recovery_rate:0.74,daily_subtraction:0.025},
  serratus:{recovery_rate:0.76,daily_subtraction:0.020},
  intercostals:{recovery_rate:0.78,daily_subtraction:0.020},

  // Спина
  lats:{recovery_rate:0.77,daily_subtraction:0.020},
  traps:{recovery_rate:0.75,daily_subtraction:0.025},
  rhomboids:{recovery_rate:0.75,daily_subtraction:0.025},
  levator_scapulae:{recovery_rate:0.74,daily_subtraction:0.025},
  erectors:{recovery_rate:0.78,daily_subtraction:0.020},
  ql:{recovery_rate:0.77,daily_subtraction:0.020},
  rear_delts:{recovery_rate:0.72,daily_subtraction:0.030},

  // Плечи
  front_delts:{recovery_rate:0.72,daily_subtraction:0.030},
side_delts:{recovery_rate:0.71,daily_subtraction:0.030},
  rotator_cuff:{recovery_rate:0.70,daily_subtraction:0.030},
  teres:{recovery_rate:0.73,daily_subtraction:0.025},

  // Пресс и кор
  rectus_abdominis:{recovery_rate:0.78,daily_subtraction:0.020},
  obliques:{recovery_rate:0.77,daily_subtraction:0.020},
  transverse:{recovery_rate:0.80,daily_subtraction:0.015},
  iliopsoas:{recovery_rate:0.74,daily_subtraction:0.025},
  pelvic_floor:{recovery_rate:0.82,daily_subtraction:0.010},

  // Шея
  scm:{recovery_rate:0.74,daily_subtraction:0.025},
  scalenes:{recovery_rate:0.72,daily_subtraction:0.030},
  neck_extensors:{recovery_rate:0.70,daily_subtraction:0.030},
};

const LOAD_FACTOR    = 0.25;
const LOAD_THRESHOLD = 0.30;
const LOAD_GREEN     = 0.40;
const LOAD_YELLOW    = 0.65;
const LOAD_ORANGE    = 0.85;

const FOREARM_IDS=['brachioradialis','supinator','pronators','fcr','fcu','fds','fdp','fpl','ecrl','ecrb','ecu','finger_extensors','ei','edm','apl','thumb_extensors','fpb','apb','opponens_pollicis','adductor_pollicis','adm','fdm','opponens_digiti_minimi','lumbricals','interossei'];
const DAYS=['вс','пн','вт','ср','чт','пт','сб'];
const WEEK_ORDER=[1,2,3,4,5,6,0];
const MONTH_NAMES=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MUSCLE_NAMES_I18N = {
  // Категории
  legs:      { ru: 'Ноги и таз', en: 'Legs & Hips' },
  arms:      { ru: 'Руки',        en: 'Arms' },
  chest:     { ru: 'Грудь',       en: 'Chest' },
  back:      { ru: 'Спина',       en: 'Back' },
  shoulders: { ru: 'Плечи',       en: 'Shoulders' },
  core:      { ru: 'Пресс и кор', en: 'Core' },
  neck:      { ru: 'Шея',         en: 'Neck' },
  forearm:   { ru: 'Предплечья',  en: 'Forearms' },

  // Ноги
  quads:      { ru: 'Квадрицепсы',              en: 'Quadriceps' },
  hamstrings: { ru: 'Бицепс бедра',             en: 'Hamstrings' },
  glutes:     { ru: 'Ягодицы',                   en: 'Glutes' },
  adductors:  { ru: 'Приводящие мышцы',          en: 'Adductors' },
  abductors:  { ru: 'Отводящие мышцы',           en: 'Abductors' },
  calves:     { ru: 'Икры',                      en: 'Calves' },
  foot:       { ru: 'Мышцы стопы',               en: 'Foot muscles' },

  // Руки
  biceps:            { ru: 'Бицепс плеча',                  en: 'Biceps' },
  triceps:           { ru: 'Трицепс плеча',                 en: 'Triceps' },
  brachialis:        { ru: 'Плечевая мышца',                en: 'Brachialis' },
  coracobrachialis:  { ru: 'Клювовидно-плечевая мышца',     en: 'Coracobrachialis' },
  brachioradialis:   { ru: 'Плечелучевая мышца',            en: 'Brachioradialis' },
  supinator:         { ru: 'Супинатор',                     en: 'Supinator' },
  pronators:         { ru: 'Пронаторы',                     en: 'Pronators' },
  fcr:               { ru: 'Лучевой сгибатель запястья',    en: 'Flexor carpi radialis' },
  fcu:               { ru: 'Локтевой сгибатель запястья',   en: 'Flexor carpi ulnaris' },
  fds:               { ru: 'Поверхностный сгибатель пальцев', en: 'Flexor digitorum superficialis' },
  fdp:               { ru: 'Глубокий сгибатель пальцев',    en: 'Flexor digitorum profundus' },
  fpl:               { ru: 'Сгибатель большого пальца',     en: 'Flexor pollicis longus' },
  ecrl:              { ru: 'Длинный лучевой разгибатель',   en: 'Extensor carpi radialis longus' },
  ecrb:              { ru: 'Короткий лучевой разгибатель',  en: 'Extensor carpi radialis brevis' },
  ecu:               { ru: 'Локтевой разгибатель запястья', en: 'Extensor carpi ulnaris' },
  finger_extensors:  { ru: 'Разгибатели пальцев',           en: 'Finger extensors' },
  ei:                { ru: 'Разгибатель указательного пальца', en: 'Extensor indicis' },
  edm:               { ru: 'Разгибатель мизинца',           en: 'Extensor digiti minimi' },
  apl:               { ru: 'Длинная отводящая большого пальца', en: 'Abductor pollicis longus' },
  thumb_extensors:   { ru: 'Разгибатели большого пальца',   en: 'Thumb extensors' },
  fpb:               { ru: 'Короткий сгибатель большого пальца', en: 'Flexor pollicis brevis' },
  apb:               { ru: 'Короткая отводящая большого пальца', en: 'Abductor pollicis brevis' },
  opponens_pollicis: { ru: 'Противопоставляющая большой палец', en: 'Opponens pollicis' },
  adductor_pollicis: { ru: 'Приводящая большой палец',      en: 'Adductor pollicis' },
  adm:               { ru: 'Отводящая мизинец',             en: 'Abductor digiti minimi' },
  fdm:               { ru: 'Короткий сгибатель мизинца',    en: 'Flexor digiti minimi' },
  opponens_digiti_minimi: { ru: 'Противопоставляющая мизинец', en: 'Opponens digiti minimi' },
  lumbricals:        { ru: 'Червеобразные мышцы',           en: 'Lumbricals' },
  interossei:        { ru: 'Межкостные мышцы',              en: 'Interossei' },

  // Грудь
  pectoralis_major:  { ru: 'Большая грудная',               en: 'Pectoralis major' },
  pectoralis_minor:  { ru: 'Малая грудная',                 en: 'Pectoralis minor' },
  serratus:          { ru: 'Передняя зубчатая',             en: 'Serratus anterior' },
  intercostals:      { ru: 'Межрёберные',                   en: 'Intercostals' },

  // Спина
  lats:              { ru: 'Широчайшая мышца спины',        en: 'Latissimus dorsi' },
  traps:             { ru: 'Трапециевидная мышца',          en: 'Trapezius' },
  rhomboids:         { ru: 'Ромбовидные мышцы',             en: 'Rhomboids' },
  levator_scapulae:  { ru: 'Мышца, поднимающая лопатку',    en: 'Levator scapulae' },
  erectors:          { ru: 'Разгибатели спины',             en: 'Spinal erectors' },
  ql:                { ru: 'Квадратная мышца поясницы',     en: 'Quadratus lumborum' },
  rear_delts:        { ru: 'Задние дельты',                 en: 'Rear deltoids' },

  // Плечи
  front_delts: { ru: 'Передняя дельта', en: 'Anterior deltoid' },
side_delts:  { ru: 'Средняя дельта',  en: 'Lateral deltoid'  },
  rotator_cuff:      { ru: 'Вращательная манжета',          en: 'Rotator cuff' },
  teres:             { ru: 'Большая и малая круглые',       en: 'Teres major/minor' },

  // Кор
  rectus_abdominis:  { ru: 'Прямая мышца живота',           en: 'Rectus abdominis' },
  obliques:          { ru: 'Косые мышцы',                   en: 'Obliques' },
  transverse:        { ru: 'Поперечная мышца живота',       en: 'Transverse abdominis' },
  iliopsoas:         { ru: 'Подвздошно-поясничная',         en: 'Iliopsoas' },
  pelvic_floor:      { ru: 'Мышцы тазового дна',            en: 'Pelvic floor' },

  // Шея
  scm:               { ru: 'Грудино-ключично-сосцевидная',  en: 'Sternocleidomastoid' },
  scalenes:          { ru: 'Лестничные',                    en: 'Scalenes' },
  neck_extensors:    { ru: 'Разгибатели шеи',               en: 'Neck extensors' },
};
