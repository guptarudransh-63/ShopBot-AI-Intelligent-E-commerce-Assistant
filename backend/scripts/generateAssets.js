const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, '..', '..', 'frontend', 'public', 'products');

const PALETTES = {
  audio: ['#0f172a', '#4f46e5', '#818cf8', '#e0e7ff'],
  laptops: ['#0f172a', '#334155', '#38bdf8', '#e0f2fe'],
  smartphones: ['#18181b', '#6366f1', '#c084fc', '#f3e8ff'],
  wearables: ['#0c4a6e', '#0284c7', '#2dd4bf', '#ccfbf1'],
  gaming: ['#1e1b4b', '#7c3aed', '#f43f5e', '#ffe4e6'],
  'home-office': ['#1e293b', '#0f766e', '#5eead4', '#f0fdfa'],
  accessories: ['#1f2937', '#d97706', '#fbbf24', '#fef3c7'],
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderIcon(category, accent, light) {
  switch (category) {
    case 'audio':
      return `
        <path d="M210 240 C210 155, 390 155, 390 240" fill="none" stroke="${light}" stroke-width="18" stroke-linecap="round"/>
        <rect x="184" y="232" width="44" height="86" rx="22" fill="${accent}" stroke="${light}" stroke-width="4"/>
        <rect x="372" y="232" width="44" height="86" rx="22" fill="${accent}" stroke="${light}" stroke-width="4"/>
        <rect x="200" y="248" width="16" height="54" rx="8" fill="#ffffff" opacity="0.22"/>
        <rect x="384" y="248" width="16" height="54" rx="8" fill="#ffffff" opacity="0.22"/>
        <circle cx="300" cy="285" r="24" fill="${accent}" opacity="0.22"/>
        <circle cx="300" cy="285" r="42" fill="none" stroke="${accent}" stroke-width="2" opacity="0.3" stroke-dasharray="6 8"/>
      `;
    case 'laptops':
      return `
        <rect x="172" y="160" width="256" height="162" rx="14" fill="#0f172a" stroke="${light}" stroke-width="5"/>
        <rect x="186" y="174" width="228" height="134" rx="6" fill="url(#screenGrad)"/>
        <rect x="204" y="196" width="90" height="10" rx="5" fill="#ffffff" opacity="0.7"/>
        <rect x="204" y="218" width="140" height="7" rx="3.5" fill="${accent}" opacity="0.8"/>
        <rect x="204" y="234" width="112" height="7" rx="3.5" fill="#ffffff" opacity="0.35"/>
        <rect x="204" y="250" width="156" height="7" rx="3.5" fill="#ffffff" opacity="0.25"/>
        <path d="M138 324 H462 L442 346 H158 Z" fill="${light}" opacity="0.92"/>
        <rect x="268" y="324" width="64" height="6" rx="3" fill="#0f172a" opacity="0.35"/>
      `;
    case 'smartphones':
      return `
        <rect x="234" y="128" width="132" height="244" rx="26" fill="#09090b" stroke="${light}" stroke-width="5"/>
        <rect x="246" y="142" width="108" height="216" rx="18" fill="url(#screenGrad)"/>
        <rect x="278" y="150" width="44" height="10" rx="5" fill="#09090b"/>
        <circle cx="300" cy="234" r="34" fill="${accent}" opacity="0.35"/>
        <circle cx="300" cy="234" r="20" fill="#ffffff" opacity="0.28"/>
        <rect x="268" y="294" width="64" height="8" rx="4" fill="#ffffff" opacity="0.65"/>
        <rect x="276" y="310" width="48" height="6" rx="3" fill="#ffffff" opacity="0.35"/>
      `;
    case 'wearables':
      return `
        <rect x="270" y="114" width="60" height="72" rx="12" fill="${accent}" opacity="0.85"/>
        <rect x="270" y="314" width="60" height="72" rx="12" fill="${accent}" opacity="0.85"/>
        <rect x="234" y="172" width="132" height="156" rx="36" fill="#0f172a" stroke="${light}" stroke-width="6"/>
        <rect x="248" y="186" width="104" height="128" rx="26" fill="url(#screenGrad)"/>
        <circle cx="300" cy="250" r="38" fill="none" stroke="#ffffff" stroke-width="6" opacity="0.25"/>
        <path d="M300 212 A38 38 0 0 1 335 266" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round"/>
        <rect x="366" y="226" width="10" height="28" rx="5" fill="${light}"/>
      `;
    case 'gaming':
      return `
        <path d="M210 212 H390 C425 212 446 250 434 294 C424 328 394 342 368 320 L344 296 H256 L232 320 C206 342 176 328 166 294 C154 250 175 212 210 212 Z" fill="#0f172a" stroke="${light}" stroke-width="5"/>
        <rect x="220" y="246" width="44" height="12" rx="6" fill="${light}" opacity="0.9"/>
        <rect x="236" y="230" width="12" height="44" rx="6" fill="${light}" opacity="0.9"/>
        <circle cx="358" cy="242" r="9" fill="${accent}"/>
        <circle cx="380" cy="260" r="9" fill="#38bdf8"/>
        <circle cx="336" cy="260" r="9" fill="#fbbf24"/>
        <circle cx="358" cy="278" r="9" fill="#34d399"/>
      `;
    case 'home-office':
      return `
        <rect x="166" y="156" width="268" height="162" rx="16" fill="#0f172a" stroke="${light}" stroke-width="5"/>
        <rect x="180" y="170" width="240" height="134" rx="8" fill="url(#screenGrad)"/>
        <rect x="200" y="196" width="84" height="84" rx="10" fill="#ffffff" opacity="0.18"/>
        <rect x="300" y="196" width="98" height="36" rx="8" fill="${accent}" opacity="0.55"/>
        <rect x="300" y="244" width="98" height="36" rx="8" fill="#ffffff" opacity="0.22"/>
        <rect x="284" y="318" width="32" height="30" fill="${light}" opacity="0.8"/>
        <rect x="234" y="346" width="132" height="12" rx="6" fill="${light}" opacity="0.95"/>
      `;
    default:
      return `
        <rect x="218" y="168" width="164" height="174" rx="28" fill="#0f172a" stroke="${light}" stroke-width="5"/>
        <rect x="238" y="188" width="124" height="134" rx="18" fill="url(#screenGrad)"/>
        <path d="M292 222 L274 260 H304 L294 294 L326 248 H296 Z" fill="${light}"/>
        <circle cx="300" cy="255" r="46" fill="none" stroke="${light}" stroke-width="2" opacity="0.3"/>
      `;
  }
}

function generateProductSvg({ slug, title, brand, categorySlug, badge }) {
  const [dark, mid, accent, light] = PALETTES[categorySlug] || PALETTES.accessories;
  const shortTitle = title.length > 34 ? `${title.slice(0, 32)}…` : title;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 480" width="600" height="480" role="img" aria-label="${esc(title)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${light}" stop-opacity="0.72"/>
      <stop offset="55%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="${light}" stop-opacity="0.45"/>
    </linearGradient>
    <linearGradient id="screenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${dark}"/>
      <stop offset="55%" stop-color="${mid}"/>
      <stop offset="100%" stop-color="${accent}"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="46%" r="36%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <filter id="softShadow" x="-15%" y="-15%" width="130%" height="140%">
      <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="${dark}" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect width="600" height="480" fill="url(#bgGrad)"/>
  <circle cx="300" cy="240" r="190" fill="url(#halo)"/>
  <circle cx="515" cy="72" r="90" fill="${accent}" opacity="0.08"/>
  <circle cx="70" cy="400" r="110" fill="${mid}" opacity="0.06"/>
  <ellipse cx="300" cy="382" rx="135" ry="14" fill="${dark}" opacity="0.10"/>
  <g filter="url(#softShadow)">
    ${renderIcon(categorySlug, mid, accent)}
  </g>
  ${badge ? `<rect x="28" y="28" width="118" height="30" rx="15" fill="${dark}" opacity="0.88"/>
  <text x="87" y="48" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="0.06em">${esc(badge.toUpperCase())}</text>` : ''}
  <text x="300" y="426" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="700" fill="${mid}" text-anchor="middle" letter-spacing="0.12em">${esc(brand.toUpperCase())}</text>
  <text x="300" y="452" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="600" fill="${dark}" text-anchor="middle">${esc(shortTitle)}</text>
</svg>`;
}

function writeProductSvgs(products, categorySlugById) {
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  let count = 0;
  for (const p of products) {
    const catSlug = p.categorySlug || categorySlugById?.get(String(p.category)) || 'accessories';
    const svg = generateProductSvg({
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      categorySlug: catSlug,
      badge: p.isTrending ? 'Trending' : p.isFeatured ? 'Featured' : p.compareAtPrice > p.price ? 'Deal' : '',
    });
    fs.writeFileSync(path.join(outDir, `${p.slug}.svg`), svg, 'utf8');
    count += 1;
  }
  return count;
}

module.exports = { generateProductSvg, writeProductSvgs };
