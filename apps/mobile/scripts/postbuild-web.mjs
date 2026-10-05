// Runs after `expo export --platform web`: share-preview tags, SPA fallbacks for static hosts, robots.txt.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const title = 'PlantDex: a pixel nature game';
const description = 'Explore your real neighbourhood, find real plants, befriend them in a story RPG, and help science. Free. No account.';
const site = (process.env.SITE_URL ?? '').replace(/\/$/, '');
const tags = [
  `<title>${title}</title>`,
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="PlantDex"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  `<meta name="description" content="${description}">`,
  '<meta name="theme-color" content="#1F3A2B">',
  `<meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}">`,
  site ? `<meta property="og:url" content="${site}/"><link rel="canonical" href="${site}/">` : '',
  `<meta name="twitter:card" content="summary"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}">`,
].join('\n');

let html = readFileSync('dist/index.html', 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, '').replace(/<meta name="(description|theme-color|viewport)"[^>]*>\n?/g, '').replace('</head>', `${tags}\n</head>`);
writeFileSync('dist/index.html', html);
// Static hosts that cannot rewrite: serve the app for any path (GitHub Pages) or rewrite (Netlify/Cloudflare Pages)
copyFileSync('dist/index.html', 'dist/404.html');
writeFileSync('dist/_redirects', '/*  /index.html  200\n');
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n${site ? `Sitemap: ${site}/sitemap.xml\n` : ''}`);
if (site) writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc></url><url><loc>${site}/play</loc></url></urlset>\n`);
console.log('postbuild-web: meta tags, 404.html, _redirects, robots.txt' + (site ? ', sitemap.xml' : ''));
