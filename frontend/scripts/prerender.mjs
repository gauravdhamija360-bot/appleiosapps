// Turns the built single-page app into one static HTML file per public page,
// plus sitemap.xml and robots.txt, so search engines see the full content without running JavaScript.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<!--app-head-->')) throw new Error('index.html is missing the <!--app-head--> placeholder');

const { render, allPages: pages, notFoundPage, headTags, SITE_URL } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);

const page = (head, html = '') => template
  .replace('<!--app-head-->', head)
  .replace('<div id="root"></div>', `<div id="root">${html}</div>`);

// Empty shell for the admin console (client-rendered, never indexed).
fs.writeFileSync(path.join(dist, 'app.html'), page('<title>Agent console | Apple iOS Apps</title>\n    <meta name="robots" content="noindex, nofollow" />'));

for (const p of Object.values(pages)) {
  const out = p.path === '/' ? path.join(dist, 'index.html') : path.join(dist, p.path.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, page(headTags(p), render(p.path)));
  console.log(`prerendered ${p.path}`);
}
fs.writeFileSync(path.join(dist, '404.html'), page(headTags(notFoundPage), render('/this-page-does-not-exist')));

const today = new Date().toISOString().slice(0, 10);
const urls = Object.values(pages).map((p) => `  <url>
    <loc>${SITE_URL}${p.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.path === '/' || p.path === '/guides' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${p.path === '/' ? '1.0' : p.kind === 'guide' ? '0.7' : '0.8'}</priority>
  </url>`).join('\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`);

fs.rmSync(ssrDir, { recursive: true, force: true });
console.log('sitemap.xml and robots.txt written');
