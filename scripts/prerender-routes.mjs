import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const headerPath = path.join(root, 'src', 'components', 'StudioHeader.jsx');
const distDir = path.join(root, 'dist');
const templatePath = path.join(distDir, 'index.html');
const BASE_URL = 'https://kora-araclar.vercel.app';

if (!fs.existsSync(templatePath)) {
  throw new Error('dist/index.html bulunamadı. Önce vite build çalıştırın.');
}

const headerSrc = fs.readFileSync(headerPath, 'utf8');
const template = fs.readFileSync(templatePath, 'utf8');

const escapeAttr = (str) =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const routes = [
  {
    slug: '/araclar',
    title: 'Tüm Araçlar (15 Ücretsiz Web Aracı) — Kora Araçlar',
    desc: 'Siber Şef, Hash & JWT, URL İnceleyici, EXIF Silici, Steganografi, PDF Aracı, Şifreli Not, Parola Üretici, Dosya Kasası, Döviz & Altın, QR Kod, Görsel Sıkıştırıcı, Renk & Kontrast, Hız Testi ve Kora Drop.',
  },
];

const blockRegex = /\{\s*id:\s*'[^']+',([\s\S]*?)\}/g;
for (const match of headerSrc.matchAll(blockRegex)) {
  const block = match[1];
  const slug = block.match(/slug:\s*'(\/[^']+)'/)?.[1];
  const name = block.match(/name:\s*'([^']+)'/)?.[1];
  const desc = block.match(/desc:\s*'([^']+)'/)?.[1];
  if (slug && name && desc) {
    routes.push({
      slug,
      title: `${name} — Kora Araçlar`,
      desc,
    });
  }
}

for (const route of routes) {
  const url = `${BASE_URL}${route.slug}`;
  const safeTitle = escapeAttr(route.title);
  const safeDesc = escapeAttr(route.desc);

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/s,
    `<meta name="description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${url}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/s,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${url}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/s,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );

  const outDir = path.join(distDir, route.slug.replace(/^\/+/, ''));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
}

console.log(`Prerendered ${routes.length} static route HTML files.`);
