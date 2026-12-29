const { connectDB, disconnectDB } = require('../config/db');
const { User, Category, Product, Coupon, Order, Review, Conversation, Message, SupportTicket } = require('../models');
const { slugify } = require('../utils/helpers');
const { writeProductSvgs } = require('./generateAssets');

const DEMO_USERS = [
  {
    name: 'Aarav Sharma',
    email: 'customer@shopbot.ai',
    password: 'Password@123',
    role: 'customer',
    phone: '+91 98765 43210',
    preferences: { categories: ['audio', 'laptops', 'accessories'], brands: ['SonyX', 'AeroBook'], budgetMax: 85000 },
    savedAddresses: [
      {
        label: 'Home',
        fullName: 'Aarav Sharma',
        phone: '+91 98765 43210',
        line1: '42 Indiranagar 100 Feet Road',
        line2: 'Apt 4B, Horizon Residency',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Priya Nair',
    email: 'agent@shopbot.ai',
    password: 'Password@123',
    role: 'agent',
    phone: '+91 98111 22334',
    isOnline: true,
  },
  {
    name: 'Vikram Patel',
    email: 'admin@shopbot.ai',
    password: 'Password@123',
    role: 'admin',
    phone: '+91 99000 11223',
    isOnline: true,
  },
  {
    name: 'Meera Kapoor',
    email: 'meera@shopbot.ai',
    password: 'Password@123',
    role: 'customer',
    phone: '+91 97654 32109',
    preferences: { categories: ['smartphones', 'wearables'], budgetMax: 60000 },
    savedAddresses: [
      {
        label: 'Office',
        fullName: 'Meera Kapoor',
        phone: '+91 97654 32109',
        line1: '18 Cyber Hub Tower B',
        city: 'Gurugram',
        state: 'Haryana',
        postalCode: '122002',
        country: 'India',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Rohan Verma',
    email: 'rohan@shopbot.ai',
    password: 'Password@123',
    role: 'customer',
    phone: '+91 98222 33445',
    preferences: { categories: ['gaming', 'home-office'], budgetMax: 45000 },
  },
];

const CATEGORIES = [
  { name: 'Audio', slug: 'audio', description: 'Wireless headphones, studio earbuds, and immersive speakers.', icon: 'Headphones', displayOrder: 1 },
  { name: 'Laptops', slug: 'laptops', description: 'Ultrabooks and developer workstations built for speed.', icon: 'Laptop', displayOrder: 2 },
  { name: 'Smartphones', slug: 'smartphones', description: 'Flagship 5G smartphones with pro-grade cameras.', icon: 'Smartphone', displayOrder: 3 },
  { name: 'Wearables', slug: 'wearables', description: 'Smartwatches and precision fitness trackers.', icon: 'Watch', displayOrder: 4 },
  { name: 'Gaming', slug: 'gaming', description: 'Pro mechanical keyboards, mice, headsets, and controllers.', icon: 'Gamepad2', displayOrder: 5 },
  { name: 'Home Office', slug: 'home-office', description: '4K monitors, ergonomic gear, webcams, and desk lighting.', icon: 'Monitor', displayOrder: 6 },
  { name: 'Accessories', slug: 'accessories', description: 'Fast GaN chargers, power banks, hubs, and carry sleeves.', icon: 'Zap', displayOrder: 7 },
];

const PRODUCTS = [
  // AUDIO (6)
  {
    title: 'Pulse ANC Wireless Headphones',
    sku: 'AUD-PLS-101',
    brand: 'SonicCore',
    categorySlug: 'audio',
    price: 2799,
    compareAtPrice: 4499,
    stock: 42,
    soldCount: 318,
    isFeatured: true,
    isTrending: true,
    shortDescription: 'Active noise cancelling wireless over-ear headphones with 45-hour battery.',
    description: 'Engineered for commuters and deep focus, Pulse ANC delivers balanced 40mm drivers, hybrid noise cancellation up to 38dB, Bluetooth 5.4 multipoint pairing, and plush memory foam earcups with USB-C fast charging.',
    specs: { driver: '40mm Neodymium', battery: '45 hrs', anc: 'Hybrid 38dB', connectivity: 'Bluetooth 5.4 + 3.5mm', weight: '245g' },
    tags: ['wireless', 'headphones', 'anc', 'budget', 'bluetooth'],
  },
  {
    title: 'EchoLite Wireless Over-Ear Headphones',
    sku: 'AUD-ECH-102',
    brand: 'WaveLab',
    categorySlug: 'audio',
    price: 1899,
    compareAtPrice: 2999,
    stock: 65,
    soldCount: 412,
    isTrending: true,
    shortDescription: 'Lightweight foldable wireless headphones under ₹2,000 with punchy bass.',
    description: 'Everyday comfort meets crisp wireless audio. EchoLite features dual EQ modes, low-latency call mics, foldable travel hinges, and up to 36 hours of playback on a single charge.',
    specs: { driver: '38mm Dynamic', battery: '36 hrs', anc: 'Passive Isolation', connectivity: 'Bluetooth 5.3', weight: '198g' },
    tags: ['wireless', 'headphones', 'under-3000', 'bass', 'travel'],
  },
  {
    title: 'AeroBuds Pro TWS Earbuds',
    sku: 'AUD-ARB-103',
    brand: 'SonicCore',
    categorySlug: 'audio',
    price: 2499,
    compareAtPrice: 3999,
    stock: 54,
    soldCount: 289,
    isFeatured: true,
    shortDescription: 'IPX5 wireless earbuds with ENC calls and 30h charging case.',
    description: 'Compact true wireless earbuds featuring environmental noise cancellation for clear calls, transparent awareness mode, Qi wireless charging case, and sweat resistance for workouts.',
    specs: { driver: '11mm Titanium', battery: '30 hrs (with case)', waterResistance: 'IPX5', connectivity: 'Bluetooth 5.4', weight: '4.6g/bud' },
    tags: ['earbuds', 'wireless', 'tws', 'headphones', 'gym'],
  },
  {
    title: 'StudioMax Reference ANC Headphones',
    sku: 'AUD-STM-104',
    brand: 'Acoustiq',
    categorySlug: 'audio',
    price: 18999,
    compareAtPrice: 22999,
    stock: 14,
    soldCount: 94,
    isFeatured: true,
    shortDescription: 'Audiophile LDAC wireless ANC headphones with spatial audio.',
    description: 'Precision-tuned studio headphones supporting Hi-Res LDAC audio, adaptive 48dB active noise cancellation, titanium-coated drivers, and anodized aluminum hinges built for long listening sessions.',
    specs: { driver: '45mm Titanium', battery: '52 hrs', anc: 'Adaptive 48dB', codec: 'LDAC / aptX HD', weight: '268g' },
    tags: ['wireless', 'headphones', 'audiophile', 'anc', 'premium'],
  },
  {
    title: 'BoomCube 360 Portable Speaker',
    sku: 'AUD-BMC-105',
    brand: 'WaveLab',
    categorySlug: 'audio',
    price: 2999,
    compareAtPrice: 3999,
    stock: 30,
    soldCount: 165,
    shortDescription: 'Waterproof 24W Bluetooth speaker with room-filling 360° sound.',
    description: 'Take crisp stereo sound outdoors with IP67 dust and water protection, dual passive bass radiators, TWS stereo pairing, and 18 hours of uninterrupted playback.',
    specs: { output: '24W RMS', battery: '18 hrs', waterResistance: 'IP67', connectivity: 'Bluetooth 5.3', weight: '610g' },
    tags: ['speaker', 'wireless', 'portable', 'waterproof'],
  },
  {
    title: 'ClearCast USB Podcast Microphone',
    sku: 'AUD-CLC-106',
    brand: 'Acoustiq',
    categorySlug: 'audio',
    price: 4999,
    compareAtPrice: 6499,
    stock: 3,
    lowStockThreshold: 5,
    soldCount: 78,
    shortDescription: 'Cardioid condenser mic for streaming, coding videos, and podcasts.',
    description: 'Plug-and-play 24-bit/96kHz studio condenser microphone with zero-latency headphone monitoring, tap-to-mute capacitive button, and solid desk shock mount.',
    specs: { pattern: 'Cardioid', sampleRate: '24-bit / 96kHz', connection: 'USB-C', monitoring: '3.5mm Zero-Latency' },
    tags: ['microphone', 'streaming', 'podcast', 'creator'],
  },

  // LAPTOPS (5)
  {
    title: 'AeroBook Pro 14 Developer Laptop',
    sku: 'LAP-ABP-201',
    brand: 'AeroTech',
    categorySlug: 'laptops',
    price: 78990,
    compareAtPrice: 89990,
    stock: 16,
    soldCount: 142,
    isFeatured: true,
    isTrending: true,
    shortDescription: '14" 2.8K OLED laptop with 16GB RAM, 1TB NVMe SSD — built for programming.',
    description: 'A dream machine for software engineers. AeroBook Pro 14 pairs a 14-core mobile processor, 16GB LPDDR5X RAM, rapid 1TB PCIe 4.0 SSD, Linux-friendly hardware, dual Thunderbolt 4 ports, and 15 hours of battery life in a 1.28kg aluminum chassis.',
    specs: { cpu: '14-Core Ultra 7', ram: '16GB LPDDR5X', storage: '1TB NVMe Gen4', display: '14" 2.8K OLED 120Hz', battery: '15 hrs', weight: '1.28kg' },
    tags: ['laptop', 'programming', 'coding', 'developer', 'ultrabook'],
  },
  {
    title: 'CodeCraft X16 Workstation Laptop',
    sku: 'LAP-CCX-202',
    brand: 'AeroTech',
    categorySlug: 'laptops',
    price: 124990,
    compareAtPrice: 139990,
    stock: 8,
    soldCount: 64,
    isFeatured: true,
    shortDescription: '16" powerhouse with 32GB RAM, RTX-class graphics for AI/ML & Docker.',
    description: 'Compile huge codebases, run local containers, and train ML models effortlessly. Features 32GB DDR5 RAM, 1TB SSD, vapor-chamber cooling, 16" QHD+ matte anti-glare screen, and a crisp mechanical-feel backlit keyboard.',
    specs: { cpu: '16-Core Ryzen 9', ram: '32GB DDR5', storage: '1TB NVMe Gen4', gpu: '8GB Dedicated GPU', display: '16" QHD+ 165Hz', weight: '1.85kg' },
    tags: ['laptop', 'programming', 'ai', 'workstation', 'developer'],
  },
  {
    title: 'LiteMate Air 13 Student Laptop',
    sku: 'LAP-LMA-203',
    brand: 'CloudBook',
    categorySlug: 'laptops',
    price: 44990,
    compareAtPrice: 52990,
    stock: 22,
    soldCount: 205,
    shortDescription: 'Slim 13.3" IPS laptop with 16GB RAM ideal for coding & study.',
    description: 'Balanced performance and value for students and everyday developers. Quiet fanless design, all-day battery, full-size keyboard, and fast Wi-Fi 6E connectivity.',
    specs: { cpu: '10-Core i5', ram: '16GB DDR5', storage: '512GB NVMe SSD', display: '13.3" FHD IPS', battery: '13 hrs', weight: '1.19kg' },
    tags: ['laptop', 'student', 'programming', 'budget', 'portable'],
  },
  {
    title: 'ZenFrame 15 OLED Creator Laptop',
    sku: 'LAP-ZNF-204',
    brand: 'CloudBook',
    categorySlug: 'laptops',
    price: 94990,
    compareAtPrice: 109990,
    stock: 4,
    lowStockThreshold: 5,
    soldCount: 51,
    shortDescription: 'Color-accurate 100% DCI-P3 OLED display for designers and video editors.',
    description: 'Pantone-validated OLED display paired with a high-efficiency processor, SD Express card slot, dual SSD bays, and studio quad speakers.',
    specs: { cpu: '14-Core Core Ultra 7', ram: '16GB LPDDR5X', storage: '1TB SSD', display: '15.6" 3K OLED', weight: '1.55kg' },
    tags: ['laptop', 'creator', 'design', 'oled'],
  },
  {
    title: 'ApexBook Gaming 15 Laptop',
    sku: 'LAP-APG-205',
    brand: 'VortexGear',
    categorySlug: 'laptops',
    price: 108990,
    compareAtPrice: 124990,
    stock: 11,
    soldCount: 83,
    isTrending: true,
    shortDescription: '240Hz esports display, RGB keyboard, and high-TGP graphics.',
    description: 'Built for smooth high-FPS gaming and GPU-accelerated workflows, featuring dual-fan liquid-metal cooling, MUX switch, Ethernet 2.5G, and upgradable DDR5 memory.',
    specs: { cpu: '16-Core i7 HX', ram: '16GB DDR5', storage: '1TB NVMe SSD', display: '15.6" QHD 240Hz', gpu: '8GB RTX 4060' },
    tags: ['laptop', 'gaming', 'esports', 'rtx'],
  },

  // SMARTPHONES (5)
  {
    title: 'Nova X Pro 5G Smartphone',
    sku: 'PHN-NXP-301',
    brand: 'NovaMobile',
    categorySlug: 'smartphones',
    price: 49999,
    compareAtPrice: 56999,
    stock: 28,
    soldCount: 234,
    isFeatured: true,
    isTrending: true,
    shortDescription: '6.7" 120Hz LTPO AMOLED, 50MP OIS triple camera, 5200mAh 100W charge.',
    description: 'Flagship power without compromise. Nova X Pro 5G packs a Snapdragon 8-series chipset, 12GB RAM, 256GB UFS 4.0 storage, 4K60 cinematic video, IP68 protection, and 0–100% charging in 28 minutes.',
    specs: { display: '6.7" LTPO AMOLED 120Hz', chipset: 'Snapdragon 8 Gen 3', ram: '12GB', storage: '256GB UFS 4.0', camera: '50MP OIS + 50MP Tele + 12MP UW', battery: '5200mAh / 100W' },
    tags: ['smartphone', '5g', 'flagship', 'camera', 'amoled'],
  },
  {
    title: 'PixelEdge Ultra 5G',
    sku: 'PHN-PXU-302',
    brand: 'Helios',
    categorySlug: 'smartphones',
    price: 58999,
    compareAtPrice: 64999,
    stock: 19,
    soldCount: 176,
    isFeatured: true,
    shortDescription: 'Computational AI photography flagship with 7 years of OS updates.',
    description: 'Capture razor-sharp night shots and studio portraits with Helios computational imaging. Clean bloat-free OS, 6.5" bright OLED screen, satellite SOS ready, and titanium frame.',
    specs: { display: '6.5" Super OLED 120Hz', chipset: 'Helios Tensor X4', ram: '12GB', storage: '256GB', camera: '50MP Pro + 48MP Periscope + 48MP UW', battery: '5000mAh / 65W' },
    tags: ['smartphone', '5g', 'camera', 'ai', 'flagship'],
  },
  {
    title: 'TerraLite 5G Smartphone',
    sku: 'PHN-TRL-303',
    brand: 'NovaMobile',
    categorySlug: 'smartphones',
    price: 19999,
    compareAtPrice: 24999,
    stock: 58,
    soldCount: 390,
    isTrending: true,
    shortDescription: 'Best-value 5G smartphone with 120Hz AMOLED and 6000mAh battery.',
    description: 'Built for endurance and smooth daily multitasking. Features 8GB RAM, stereo Dolby speakers, side fingerprint sensor, and clean software experience.',
    specs: { display: '6.67" AMOLED 120Hz', chipset: 'Dimensity 7200', ram: '8GB', storage: '128GB', camera: '64MP OIS Dual', battery: '6000mAh / 45W' },
    tags: ['smartphone', '5g', 'budget', 'battery'],
  },
  {
    title: 'Apex Fold Z 5G',
    sku: 'PHN-AFZ-304',
    brand: 'Helios',
    categorySlug: 'smartphones',
    price: 149990,
    compareAtPrice: 159990,
    stock: 5,
    soldCount: 24,
    shortDescription: 'Ultra-thin foldable phone opening into a 7.9" productivity canvas.',
    description: 'Seamless multitasking across split-screen apps with a zero-gap titanium hinge rated for 400,000 folds, stylus support, and flagship triple cameras.',
    specs: { display: '7.9" Inner / 6.4" Cover OLED', chipset: 'Snapdragon 8 Gen 3', ram: '16GB', storage: '512GB', battery: '4800mAh' },
    tags: ['smartphone', 'foldable', 'premium', '5g'],
  },
  {
    title: 'SwiftOne SE 5G',
    sku: 'PHN-SWO-305',
    brand: 'NovaMobile',
    categorySlug: 'smartphones',
    price: 14999,
    compareAtPrice: 17999,
    stock: 40,
    soldCount: 260,
    shortDescription: 'Compact 5G starter phone with crisp FHD+ screen and NFC.',
    description: 'Pocket-friendly design with fast 5G bands, splash resistance, NFC tap-to-pay, and clean 2-day battery life.',
    specs: { display: '6.2" FHD+ 90Hz', chipset: 'Snapdragon 6 Gen 1', ram: '6GB', storage: '128GB', battery: '5000mAh' },
    tags: ['smartphone', 'budget', 'compact', '5g'],
  },

  // WEARABLES (4)
  {
    title: 'ChronoFit Pro Smartwatch',
    sku: 'WRB-CFP-401',
    brand: 'PulseFit',
    categorySlug: 'wearables',
    price: 6999,
    compareAtPrice: 9999,
    stock: 36,
    soldCount: 188,
    isFeatured: true,
    shortDescription: 'AMOLED GPS smartwatch with SpO2, ECG alerts, and 10-day battery.',
    description: 'Track runs with dual-band GPS, monitor sleep stages, answer Bluetooth calls right from your wrist, and swim safely with 5ATM water resistance.',
    specs: { display: '1.43" AMOLED AOD', gps: 'Dual-Band GPS', battery: '10 days', waterResistance: '5ATM' },
    tags: ['smartwatch', 'fitness', 'gps', 'wearable'],
  },
  {
    title: 'StrideBand 7 Fitness Tracker',
    sku: 'WRB-STB-402',
    brand: 'PulseFit',
    categorySlug: 'wearables',
    price: 2299,
    compareAtPrice: 3499,
    stock: 72,
    soldCount: 340,
    isTrending: true,
    shortDescription: 'Featherweight 14-day fitness band with continuous heart-rate tracking.',
    description: 'Stay active with 110+ workout modes, automatic sleep insights, menstrual cycle tracking, and quick magnetic charging.',
    specs: { display: '1.62" AMOLED', battery: '14 days', waterResistance: '5ATM', weight: '16g' },
    tags: ['fitness', 'band', 'wearable', 'budget'],
  },
  {
    title: 'Summit Titanium GPS Watch',
    sku: 'WRB-SMT-403',
    brand: 'Aether',
    categorySlug: 'wearables',
    price: 24999,
    compareAtPrice: 29999,
    stock: 9,
    soldCount: 47,
    shortDescription: 'Sapphire glass expedition watch with offline topo maps & 21-day battery.',
    description: 'Forged in Grade 5 titanium for serious hikers and marathoners. Built-in barometer, altimeter, compass, flashlight, and multi-satellite navigation.',
    specs: { body: 'Grade 5 Titanium', glass: 'Sapphire', battery: '21 days', waterResistance: '10ATM' },
    tags: ['smartwatch', 'outdoor', 'titanium', 'gps'],
  },
  {
    title: 'AuraRing Smart Health Ring',
    sku: 'WRB-AUR-404',
    brand: 'Aether',
    categorySlug: 'wearables',
    price: 11999,
    compareAtPrice: 14999,
    stock: 3,
    lowStockThreshold: 5,
    soldCount: 62,
    shortDescription: 'Screen-free sleep, recovery, and HRV ring in matte obsidian.',
    description: 'Minimalist health tracking with clinical-grade skin temperature, HRV, resting heart rate, and recovery scoring housed in a lightweight ceramic-lined ring.',
    specs: { sensors: 'PPG / Temp / 3D Accel', battery: '7 days', waterResistance: '100m', weight: '3.2g' },
    tags: ['ring', 'sleep', 'health', 'wearable'],
  },

  // GAMING (4)
  {
    title: 'KeyStrike 75 Mechanical Keyboard',
    sku: 'GAM-KS7-501',
    brand: 'VortexGear',
    categorySlug: 'gaming',
    price: 5499,
    compareAtPrice: 7499,
    stock: 29,
    soldCount: 215,
    isFeatured: true,
    isTrending: true,
    shortDescription: 'Hot-swappable 75% gasket mechanical keyboard with tri-mode wireless.',
    description: 'Pre-lubed linear switches, acoustic silicone dampening, PBT double-shot keycaps, rotary aluminum volume knob, and seamless switching across Mac and Windows.',
    specs: { layout: '75% (82 Keys)', switches: 'Hot-Swap Linear', connectivity: '2.4GHz / BT 5.3 / USB-C', battery: '4000mAh' },
    tags: ['keyboard', 'mechanical', 'gaming', 'programming', 'wireless'],
  },
  {
    title: 'GhostGlide Ultra-Light Gaming Mouse',
    sku: 'GAM-GGL-502',
    brand: 'VortexGear',
    categorySlug: 'gaming',
    price: 3499,
    compareAtPrice: 4999,
    stock: 44,
    soldCount: 184,
    shortDescription: '52g wireless esports mouse with 26,000 DPI optical sensor.',
    description: 'Zero-drag PTFE skates, crisp optical microswitches rated to 90M clicks, 80-hour battery life, and ultra-stable 2.4GHz dongle.',
    specs: { weight: '52g', sensor: '26,000 DPI Optical', battery: '80 hrs', polling: '1000Hz Wireless' },
    tags: ['mouse', 'gaming', 'wireless', 'esports'],
  },
  {
    title: 'PadPro Hall-Effect Wireless Controller',
    sku: 'GAM-PPR-503',
    brand: 'VortexGear',
    categorySlug: 'gaming',
    price: 3999,
    compareAtPrice: 5499,
    stock: 25,
    soldCount: 129,
    shortDescription: 'Zero-drift Hall-effect joysticks for PC, Android, and Switch.',
    description: 'Engineered to eliminate stick drift forever, featuring mechanical face buttons, dual back paddles, analog triggers, and adjustable rumble.',
    specs: { sticks: 'Hall-Effect', compatibility: 'PC / Switch / Mobile', battery: '22 hrs' },
    tags: ['controller', 'gaming', 'wireless'],
  },
  {
    title: 'HyperSound 7.1 Gaming Headset',
    sku: 'GAM-HPS-504',
    brand: 'SonicCore',
    categorySlug: 'gaming',
    price: 2899,
    compareAtPrice: 4299,
    stock: 33,
    soldCount: 158,
    shortDescription: 'Low-latency wireless gaming headset with detachable boom mic.',
    description: 'Pinpoint enemy footsteps with 50mm directional drivers, cooling-gel ear cushions, and instant 2.4GHz wireless audio under ₹3,000.',
    specs: { driver: '50mm', latency: '<18ms', battery: '32 hrs', mic: 'Detachable Noise-Cancel' },
    tags: ['headset', 'wireless', 'headphones', 'gaming', 'under-3000'],
  },

  // HOME OFFICE (4)
  {
    title: 'ViewSharp 27" 4K IPS Monitor',
    sku: 'OFC-VWS-601',
    brand: 'Lumia',
    categorySlug: 'home-office',
    price: 26999,
    compareAtPrice: 32999,
    stock: 15,
    soldCount: 112,
    isFeatured: true,
    shortDescription: '27" UHD 4K IPS monitor with 65W USB-C single-cable laptop charging.',
    description: 'Razor-sharp text clarity for coding and design. Covers 99% sRGB, includes height/pivot ergonomic stand, built-in USB hub, and flicker-free low blue light mode.',
    specs: { size: '27" IPS', resolution: '3840 × 2160 (4K)', color: '99% sRGB', powerDelivery: '65W USB-C' },
    tags: ['monitor', '4k', 'programming', 'home-office'],
  },
  {
    title: 'ErgoLift Mesh Office Chair',
    sku: 'OFC-ERL-602',
    brand: 'DeskCraft',
    categorySlug: 'home-office',
    price: 15999,
    compareAtPrice: 21999,
    stock: 12,
    soldCount: 89,
    shortDescription: 'Breathable lumbar-support ergonomic chair with 4D armrests.',
    description: 'Work comfortably through long sessions with adaptive dynamic lumbar support, breathable Korean mesh, synchronous tilt lock, and smooth silent casters.',
    specs: { material: 'Breathable Mesh', armrests: '4D Adjustable', maxLoad: '130kg', warranty: '3 Years' },
    tags: ['chair', 'ergonomic', 'home-office', 'desk'],
  },
  {
    title: 'StreamEye 4K Autofocus Webcam',
    sku: 'OFC-STE-603',
    brand: 'Lumia',
    categorySlug: 'home-office',
    price: 6499,
    compareAtPrice: 8499,
    stock: 21,
    soldCount: 95,
    shortDescription: 'HDR 4K webcam with AI framing, dual mics, and privacy shutter.',
    description: 'Look crisp on every video standup with a Sony Starvis sensor, fast phase-detect autofocus, and built-in sliding privacy cover.',
    specs: { resolution: '4K 30fps / 1080p 60fps', fov: '90° Wide', shutter: 'Magnetic Privacy' },
    tags: ['webcam', '4k', 'home-office', 'streaming'],
  },
  {
    title: 'HaloBar Monitor Light Lamp',
    sku: 'OFC-HLB-604',
    brand: 'DeskCraft',
    categorySlug: 'home-office',
    price: 2499,
    compareAtPrice: 3499,
    stock: 0,
    lowStockThreshold: 5,
    soldCount: 147,
    shortDescription: 'Asymmetric glare-free desk light bar with wireless dial puck.',
    description: 'Illuminates your keyboard without reflecting off your monitor. Stepless color temperature from warm 2700K to crisp 6500K.',
    specs: { brightness: '500 Lumens', colorTemp: '2700K–6500K', cri: 'Ra95+' },
    tags: ['lamp', 'monitor', 'desk', 'home-office'],
  },

  // ACCESSORIES (4)
  {
    title: 'VoltMax 100W GaN Fast Charger',
    sku: 'ACC-VMX-701',
    brand: 'ChargeFlow',
    categorySlug: 'accessories',
    price: 2799,
    compareAtPrice: 3999,
    stock: 60,
    soldCount: 274,
    isTrending: true,
    shortDescription: 'Compact 4-port GaN wall charger powering laptop + phone together.',
    description: 'Pocket-sized Gallium Nitride power brick featuring 3 USB-C PD 3.0 ports and 1 USB-A QC port with intelligent thermal protection.',
    specs: { power: '100W Total', ports: '3× USB-C + 1× USB-A', protocol: 'PD 3.0 / PPS / QC 4+' },
    tags: ['charger', 'gan', 'usb-c', 'laptop', 'travel'],
  },
  {
    title: 'PowerVault 20000mAh 65W Bank',
    sku: 'ACC-PVT-702',
    brand: 'ChargeFlow',
    categorySlug: 'accessories',
    price: 3299,
    compareAtPrice: 4499,
    stock: 38,
    soldCount: 192,
    shortDescription: 'Airline-safe high-capacity power bank capable of charging laptops.',
    description: 'Digital wattage display, dual-direction 65W PD charging, pass-through mode, and rugged matte finish for reliable travel backup.',
    specs: { capacity: '20,000mAh (74Wh)', output: '65W PD USB-C', ports: '2× USB-C + 1× USB-A' },
    tags: ['power-bank', 'charger', 'travel', 'laptop'],
  },
  {
    title: 'DockFlex 8-in-1 USB-C Hub',
    sku: 'ACC-DFX-703',
    brand: 'AeroTech',
    categorySlug: 'accessories',
    price: 2199,
    compareAtPrice: 3299,
    stock: 48,
    soldCount: 221,
    shortDescription: 'Aluminum hub with 4K60 HDMI, Gigabit Ethernet, SD, and 100W PD.',
    description: 'Expand a single USB-C port into a complete workstation dock with zero driver installation on macOS, Windows, and Linux.',
    specs: { hdmi: '4K 60Hz', ethernet: '1Gbps', usb: '2× USB 3.2', pd: '100W Pass-through' },
    tags: ['hub', 'usb-c', 'dock', 'laptop', 'accessories'],
  },
  {
    title: 'NomadShield 14" Laptop Sleeve',
    sku: 'ACC-NMS-704',
    brand: 'DeskCraft',
    categorySlug: 'accessories',
    price: 1299,
    compareAtPrice: 1999,
    stock: 55,
    soldCount: 138,
    shortDescription: 'Weather-resistant recycled canvas sleeve with corner shock armor.',
    description: 'Microfiber-lined laptop case with magnetic accessory pocket, YKK aqua-guard zipper, and reinforced bumper corners.',
    specs: { fits: '13" to 14.2" Laptops', material: 'Recycled 900D Canvas', waterResistance: 'Splash-proof' },
    tags: ['sleeve', 'bag', 'laptop', 'travel'],
  },
];

const COUPONS = [
  {
    code: 'WELCOME10',
    description: '10% off your first order (up to ₹2,000)',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 999,
    maxDiscountAmount: 2000,
    isActive: true,
  },
  {
    code: 'SAVE500',
    description: 'Flat ₹500 off orders above ₹4,999',
    discountType: 'fixed',
    discountValue: 500,
    minOrderAmount: 4999,
    isActive: true,
  },
  {
    code: 'FESTIVE15',
    description: '15% festival discount (max ₹5,000)',
    discountType: 'percent',
    discountValue: 15,
    minOrderAmount: 10000,
    maxDiscountAmount: 5000,
    isActive: true,
  },
];

async function seed() {
  await connectDB();
  console.log('🌱 Seeding ShopBot AI database (idempotent)...');

  // 1. Users
  const userMap = new Map();
  for (const u of DEMO_USERS) {
    let existing = await User.findOne({ email: u.email });
    if (!existing) {
      const passwordHash = await User.hashPassword(u.password);
      existing = await User.create({
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        phone: u.phone,
        preferences: u.preferences || {},
        savedAddresses: u.savedAddresses || [],
        isOnline: Boolean(u.isOnline),
      });
    }
    userMap.set(u.email, existing);
  }
  console.log(`   ✔ Users ready (${DEMO_USERS.length})`);

  // 2. Categories
  const categoryMap = new Map();
  for (const c of CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: c.slug },
      { $set: c },
      { upsert: true, new: true }
    );
    categoryMap.set(c.slug, doc);
  }
  console.log(`   ✔ Categories ready (${CATEGORIES.length})`);

  // 3. Generate Studio SVG Artwork
  const productsWithSlugs = PRODUCTS.map((p) => ({
    ...p,
    slug: slugify(p.title),
  }));
  const svgCount = writeProductSvgs(productsWithSlugs);
  console.log(`   ✔ Generated ${svgCount} studio SVG product images`);

  // 4. Products (idempotent by SKU)
  const productDocs = [];
  for (const p of productsWithSlugs) {
    const cat = categoryMap.get(p.categorySlug);
    const { categorySlug, ...rest } = p;
    const doc = await Product.findOneAndUpdate(
      { sku: p.sku },
      {
        $setOnInsert: {
          ...rest,
          category: cat._id,
          images: [`/products/${p.slug}.svg`],
          ratingAvg: 4.3 + ((p.soldCount % 7) * 0.1),
          ratingCount: Math.max(8, Math.floor(p.soldCount / 5)),
        },
      },
      { upsert: true, new: true }
    );
    productDocs.push(doc);
  }
  console.log(`   ✔ Products ready (${productDocs.length})`);

  // 5. Coupons
  for (const cp of COUPONS) {
    await Coupon.findOneAndUpdate({ code: cp.code }, { $set: cp }, { upsert: true, new: true });
  }
  console.log(`   ✔ Coupons ready (${COUPONS.length})`);

  // 6. Sample Orders (for Analytics Trends & Order History)
  const aarav = userMap.get('customer@shopbot.ai');
  const meera = userMap.get('meera@shopbot.ai');
  const rohan = userMap.get('rohan@shopbot.ai');
  const bySku = new Map(productDocs.map((p) => [p.sku, p]));

  const sampleOrders = [
    { orderNumber: 'ORD-DEMO-1001', user: aarav, sku: 'AUD-PLS-101', qty: 1, status: 'delivered', daysAgo: 21 },
    { orderNumber: 'ORD-DEMO-1002', user: meera, sku: 'PHN-NXP-301', qty: 1, status: 'delivered', daysAgo: 17 },
    { orderNumber: 'ORD-DEMO-1003', user: rohan, sku: 'GAM-KS7-501', qty: 1, status: 'delivered', daysAgo: 14 },
    { orderNumber: 'ORD-DEMO-1004', user: aarav, sku: 'LAP-ABP-201', qty: 1, status: 'shipped', daysAgo: 6, tracking: 'DELHIVERY-883421' },
    { orderNumber: 'ORD-DEMO-1005', user: meera, sku: 'WRB-CFP-401', qty: 2, status: 'processing', daysAgo: 3 },
    { orderNumber: 'ORD-DEMO-1006', user: rohan, sku: 'OFC-VWS-601', qty: 1, status: 'confirmed', daysAgo: 1 },
  ];

  for (const s of sampleOrders) {
    const existing = await Order.findOne({ orderNumber: s.orderNumber });
    if (existing) continue;
    const prod = bySku.get(s.sku);
    const createdAt = new Date(Date.now() - s.daysAgo * 24 * 60 * 60 * 1000);
    const subtotal = prod.price * s.qty;
    const taxAmount = Math.round(subtotal * 0.18 * 100) / 100;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
    await Order.create({
      orderNumber: s.orderNumber,
      idempotencyKey: `seed-${s.orderNumber}`,
      user: s.user._id,
      items: [{
        product: prod._id,
        title: prod.title,
        sku: prod.sku,
        image: prod.images[0],
        quantity: s.qty,
        unitPrice: prod.price,
        lineTotal: subtotal,
      }],
      subtotal,
      discountAmount: 0,
      taxAmount,
      shippingAmount: 0,
      totalAmount,
      customerInfo: { name: s.user.name, email: s.user.email, phone: s.user.phone || '+91 90000 00000' },
      shippingAddress: {
        fullName: s.user.name,
        phone: s.user.phone || '+91 90000 00000',
        line1: '42 Indiranagar 100 Feet Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India',
      },
      payment: {
        method: 'mock_card',
        provider: 'mock_demo_provider',
        isMock: true,
        status: 'paid_mock',
        transactionRef: `MOCKPAY-${s.orderNumber}`,
        paidAt: createdAt,
      },
      status: s.status,
      trackingNumber: s.tracking || '',
      carrier: s.tracking ? 'Delhivery Express' : '',
      timeline: [{ status: s.status, note: `Demo order seeded in "${s.status}" state (mock payment record).`, actorRole: 'system', timestamp: createdAt }],
      createdAt,
      updatedAt: createdAt,
    });
  }
  console.log(`   ✔ Sample orders ready (${sampleOrders.length})`);

  // 7. Sample Reviews
  const sampleReviews = [
    { sku: 'AUD-PLS-101', user: aarav, rating: 5, title: 'Incredible ANC under ₹3,000', comment: 'Battery genuinely lasts all week on my commute and the bass feels clean without muddying vocals.' },
    { sku: 'LAP-ABP-201', user: aarav, rating: 5, title: 'Effortless Docker & VS Code machine', comment: 'Zero throttling during heavy builds and the 2.8K OLED panel is super easy on the eyes.' },
    { sku: 'PHN-NXP-301', user: meera, rating: 5, title: 'Fastest charging flagship I have owned', comment: '100W charge gets me out the door fast and the 50MP OIS night photos look sharp.' },
    { sku: 'GAM-KS7-501', user: rohan, rating: 4, title: 'Great thocky typing feel', comment: 'Love the gasket mount and volume knob. Wireless switching between laptop and PC is instant.' },
    { sku: 'WRB-CFP-401', user: meera, rating: 5, title: 'Accurate GPS & long battery', comment: 'Comfortable enough to wear while sleeping and locks onto GPS in seconds.' },
  ];
  for (const r of sampleReviews) {
    const prod = bySku.get(r.sku);
    await Review.findOneAndUpdate(
      { product: prod._id, user: r.user._id },
      { $setOnInsert: { product: prod._id, user: r.user._id, rating: r.rating, title: r.title, comment: r.comment, isVerifiedPurchase: true } },
      { upsert: true, new: true }
    );
  }
  console.log(`   ✔ Sample reviews ready (${sampleReviews.length})`);

  // 8. Sample Support Conversations & Ticket
  const agent = userMap.get('agent@shopbot.ai');
  const existingConv = await Conversation.findOne({ customer: meera._id, title: 'Order ETA & Warranty Inquiry' });
  if (!existingConv) {
    const conv = await Conversation.create({
      customer: meera._id,
      title: 'Order ETA & Warranty Inquiry',
      mode: 'human_requested',
      status: 'waiting_for_agent',
      priority: 'normal',
      handoffReason: 'Customer wants expedited delivery verification for ORD-DEMO-1005.',
      handoffAt: new Date(Date.now() - 12 * 60 * 1000),
      lastMessagePreview: 'Could a human agent confirm if ORD-DEMO-1005 will arrive by Friday?',
      unreadByAgent: 1,
    });
    await Message.insertMany([
      {
        conversation: conv._id,
        sender: meera._id,
        senderRole: 'customer',
        senderName: meera.name,
        content: 'Could a human agent confirm if ORD-DEMO-1005 will arrive by Friday?',
      },
      {
        conversation: conv._id,
        senderRole: 'system',
        senderName: 'System',
        content: 'Conversation transferred to human support queue. AI assistant has stepped back.',
      },
    ]);
  }

  const existingTicket = await SupportTicket.findOne({ ticketNumber: 'TKT-DEMO-2001' });
  if (!existingTicket) {
    await SupportTicket.create({
      ticketNumber: 'TKT-DEMO-2001',
      user: rohan._id,
      subject: 'Invoice copy needed for KeyStrike 75',
      description: 'Hi team, please share the GST invoice PDF for my recent keyboard order ORD-DEMO-1003.',
      category: 'order_issue',
      priority: 'low',
      status: 'in_progress',
      assignedAgent: agent._id,
    });
  }
  console.log('   ✔ Sample support queue & ticket ready');

  console.log('\n✅ Seed complete! Demo accounts:');
  console.log('   Customer: customer@shopbot.ai / Password@123');
  console.log('   Agent:    agent@shopbot.ai    / Password@123');
  console.log('   Admin:    admin@shopbot.ai    / Password@123\n');

  await disconnectDB();
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seed, DEMO_USERS, CATEGORIES, PRODUCTS, COUPONS };
