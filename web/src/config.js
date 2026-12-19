export const ISLAND_RADIUS = 380;
export const RING_ROAD_RADIUS = 255;

export const PLACES = {
  home: { name: 'بيت لوسيا', x: 78, z: -215, radius: 13 },
  boutique: { name: 'بوتيك ملابس لوسيا', x: 190, z: -130, radius: 13 },
  dealer: { name: 'معرض سيارات فيرونا', x: -165, z: -165, radius: 16 },
  harbor: { name: 'ميناء ليونيدا', x: 255, z: 110, radius: 18 },
  industrial: { name: 'المخزن الساحلي', x: -240, z: 120, radius: 18 },
  lighthouse: { name: 'منارة الجزيرة', x: 0, z: 265, radius: 18 },
  hilltop: { name: 'قمة جبل فيردي', x: 0, z: 0, radius: 22 }
};

export const PAINT_COLORS = [
  '#8c96a0', '#e11d48', '#0284c7', '#f59e0b',
  '#10b981', '#7c3aed', '#111827', '#f8fafc'
];

export const CARS_CATALOG = [
  {
    id: 'verona6s',
    name: 'Verona 6S',
    type: 'coupe',
    desc: 'رياضية متوازنة • انطلاقة سلسة',
    price: 0,
    topSpeed: 195,
    accel: 30,
    handling: 2.35,
    defaultColor: '#7a8490',
    spoiler: true
  },
  {
    id: 'coastal_classic',
    name: 'Vice Cruiser',
    type: 'classic',
    desc: 'كلاسيك مكشوفة • جو فايس سيتي',
    price: 1200,
    topSpeed: 185,
    accel: 27,
    handling: 2.5,
    defaultColor: '#ec4899',
    spoiler: false
  },
  {
    id: 'veloce_suv',
    name: 'Veloce 4x4',
    type: 'suv',
    desc: 'دفع رباعي قوية • جبال وشوارع',
    price: 2200,
    topSpeed: 175,
    accel: 28,
    handling: 2.1,
    defaultColor: '#1e293b',
    spoiler: false
  },
  {
    id: 'leonida_gt',
    name: 'Leonida GT',
    type: 'muscle',
    desc: 'عضلات أمريكية • عزم تفحيط عالي',
    price: 3500,
    topSpeed: 225,
    accel: 36,
    handling: 2.25,
    defaultColor: '#f59e0b',
    spoiler: true
  },
  {
    id: 'banshee_turbo',
    name: 'Banshee Turbo',
    type: 'super',
    desc: 'سوبركار خفيفة • ثبات ممتاز',
    price: 5500,
    topSpeed: 255,
    accel: 42,
    handling: 2.6,
    defaultColor: '#0284c7',
    spoiler: true
  },
  {
    id: 'interceptor_v8',
    name: 'Interceptor V8',
    type: 'hyper',
    desc: 'هايبركار أسطورية • أسرع سيارة بالجزيرة',
    price: 9000,
    topSpeed: 295,
    accel: 50,
    handling: 2.75,
    defaultColor: '#dc2626',
    spoiler: true
  }
];

export const OUTFITS_CATALOG = [
  {
    id: 'lucia_street',
    name: 'ستايل لوسيا الأساسي',
    desc: 'تيشيرت وردي نيون وجينز عصري',
    price: 0,
    topColor: 0xe11d48,
    bottomColor: 0x1d4ed8,
    shoeColor: 0xf8fafc,
    hairColor: 0x261710
  },
  {
    id: 'vice_beach',
    name: 'طقم الشاطئ',
    desc: 'صيفي خفيف بألوان بحرية',
    price: 450,
    topColor: 0x06b6d4,
    bottomColor: 0xfde047,
    shoeColor: 0xffffff,
    hairColor: 0x261710
  },
  {
    id: 'night_neon',
    name: 'طقم الليل النيون',
    desc: 'بنفسجي ووردي لمهام الليل',
    price: 900,
    topColor: 0x9333ea,
    bottomColor: 0x0f172a,
    shoeColor: 0xf472b6,
    hairColor: 0x181014
  },
  {
    id: 'tactical_heist',
    name: 'بدلة المهمات الخاصة',
    desc: 'أسود تكتيكي لمهام المطاردة',
    price: 1500,
    topColor: 0x1e293b,
    bottomColor: 0x111827,
    shoeColor: 0x334155,
    hairColor: 0x261710
  },
  {
    id: 'gold_vip',
    name: 'طقم VIP الذهبي',
    desc: 'أبيض وذهبي فاخر',
    price: 2400,
    topColor: 0xf8fafc,
    bottomColor: 0xf59e0b,
    shoeColor: 0xfbbf24,
    hairColor: 0x3d2314
  },
  {
    id: 'racer_pro',
    name: 'بدلة سباقات الشوارع',
    desc: 'أحمر وأسود لسباق الجزيرة',
    price: 1800,
    topColor: 0xdc2626,
    bottomColor: 0x09090b,
    shoeColor: 0xef4444,
    hairColor: 0x1f1410
  }
];

export const MISSIONS = [
  {
    id: 'm1_clothes',
    title: '1. بداية جديدة في ليونيدا',
    desc: 'اركب سيارتك وتوجه لبوتيك ملابس لوسيا لتجهيز نفسك',
    reward: 1200,
    type: 'goto',
    target: { x: PLACES.boutique.x, z: PLACES.boutique.z },
    openModalOnComplete: 'wardrobe'
  },
  {
    id: 'm2_harbor_delivery',
    title: '2. توصيل سريع للميناء',
    desc: 'انطلق بسرعة إلى ميناء ليونيدا قبل انتهاء الوقت (75 ثانية)',
    reward: 1800,
    type: 'timed_goto',
    timeLimit: 75,
    target: { x: PLACES.harbor.x, z: PLACES.harbor.z }
  },
  {
    id: 'm3_island_race',
    title: '3. سباق الطريق الساحلي',
    desc: 'مرّ بجميع نقاط التفتيش الـ 6 حول الجزيرة',
    reward: 2800,
    type: 'race',
    timeLimit: 120,
    checkpoints: [
      { x: 255, z: 0 },
      { x: 180, z: 180 },
      { x: 0, z: 255 },
      { x: -180, z: 180 },
      { x: -255, z: 0 },
      { x: 0, z: -255 }
    ]
  },
  {
    id: 'm4_heist_escape',
    title: '4. عملية المخزن والهروب من الشرطة',
    desc: 'اسحب الحقيبة من المخزن الساحلي وارجع لبيت لوسيا بسرعة!',
    reward: 4000,
    type: 'heist',
    pickup: { x: PLACES.industrial.x, z: PLACES.industrial.z },
    dropoff: { x: PLACES.home.x, z: PLACES.home.z }
  },
  {
    id: 'm5_dealer_vip',
    title: '5. ملكة الجزيرة',
    desc: 'توجّه لمعرض سيارات فيرونا لاختيار سيارة رياضية جديدة',
    reward: 2500,
    type: 'goto',
    target: { x: PLACES.dealer.x, z: PLACES.dealer.z },
    openModalOnComplete: 'dealer'
  },
  {
    id: 'side_delivery',
    title: 'مهمة حرة: توصيل طرد عشوائي',
    desc: 'اكسب $1,000 إضافية في كل مرة توصل فيها طرداً حول الجزيرة',
    reward: 1000,
    type: 'repeatable_delivery'
  }
];
