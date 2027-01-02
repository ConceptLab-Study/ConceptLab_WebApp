// After `vite build`: writes one copy of index.html per page with that page's own title and
// description, so a shared link shows the right name in WhatsApp, Telegram, Google and so on.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) { console.log('meta-pages: no dist/index.html, skipping'); process.exit(0); }
const base = (process.env.SITE_URL ?? 'https://getconceptlab.app').replace(/\/+$/, '');
const html = readFileSync(join(dist, 'index.html'), 'utf8');
if (html.includes('og:site_name')) { console.log('meta-pages: already done'); process.exit(0); }
const modules = readFileSync(join(root, 'src/app/modules.ts'), 'utf8');

const pages = [
  { path: '/about', title: 'About', description: 'Who made ConceptLab and how to get in touch.' },
  { path: '/calculator', title: 'Scientific calculator', description: 'A scientific calculator with fractions, statistics and a history. Runs in your browser.' },
  { path: '/learn', title: 'Lessons', description: 'Short lessons with the rules first, a worked example step by step and a question to try, each linked to a visualizer.' },
  { path: '/compare', title: 'Compare two algorithms', description: 'Run two algorithms side by side on the same input and see which does less work.' },
];
const re = /\{\s*path:\s*'([^']+)',\s*title:\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)"),[^}]*?blurb:\s*(?:'((?:[^'\\]|\\.)*)'|"([^"]*)")\s*[,}]/g;
const unescape = (t) => (t ?? '').replace(/\\'/g, "'");
for (const m of modules.matchAll(re)) {
  pages.push({ path: m[1], title: unescape(m[2] ?? m[3]), description: `${unescape(m[4] ?? m[5])}. Step by step, with the code beside every step.` });
}
const cat = readFileSync(join(root, 'src/modules/lessons/catalog.ts'), 'utf8');
const lre = /\{\s*id:\s*'([^']+)',\s*title:\s*'((?:[^'\\]|\\.)*)',\s*summary:\s*'((?:[^'\\]|\\.)*)'\s*\}/g;
for (const m of cat.matchAll(lre)) pages.push({ path: `/learn/${m[1]}`, title: unescape(m[2]), description: `${unescape(m[3])}. Lesson with the rules, a worked example and a question to try.` });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const swap = (src, title, description, path) => {
  const full = `${title} | ConceptLab`;
  let out = src
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(full)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`);
  const og = [
    `<meta property="og:site_name" content="ConceptLab" />`,
    `<meta property="og:title" content="${esc(full)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:image" content="${base}/og.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="canonical" href="${base}${esc(path)}" />`,
  ].join('\n    ');
  return out.replace('</head>', `    ${og}\n  </head>`);
};
let n = 0;
for (const p of pages) {
  const file = join(dist, p.path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, swap(html, p.title, p.description, p.path));
  n++;
}
// The home page keeps its own title but gains the preview tags.
const home = swap(html, 'Step by step', 'Interactive step-by-step solvers for algorithms, operating systems, statistics and mathematics, with real C++ code. Runs in your browser, no sign-in.', '/')
  .replace(/<title>[\s\S]*?<\/title>/, html.match(/<title>[\s\S]*?<\/title>/)[0]);
writeFileSync(join(dist, 'index.html'), home);
console.log(`meta-pages: wrote ${n} page files`);
