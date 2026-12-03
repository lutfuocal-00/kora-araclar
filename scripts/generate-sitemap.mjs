import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const headerPath = path.join(root, 'src', 'components', 'StudioHeader.jsx');
const sitemapPath = path.join(root, 'public', 'sitemap.xml');
const BASE_URL = 'https://kora-araclar.vercel.app';

const source = fs.readFileSync(headerPath, 'utf8');
const slugs = Array.from(source.matchAll(/slug:\s*'(\/[^']+)'/g), (m) => m[1]);
const uniqueSlugs = Array.from(new Set(slugs));

const urls = [
  { loc: `${BASE_URL}/`, priority: '1.0' },
  { loc: `${BASE_URL}/araclar`, priority: '0.9' },
  ...uniqueSlugs.map((slug) => ({ loc: `${BASE_URL}${slug}`, priority: '0.9' })),
];

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls
    .map(
      ({ loc, priority }) =>
        `  <url>\n    <loc>${loc}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n  </url>`
    )
    .join('\n') +
  `\n</urlset>\n`;

fs.writeFileSync(sitemapPath, xml, 'utf8');
console.log(`Generated sitemap.xml with ${urls.length} URLs.`);
