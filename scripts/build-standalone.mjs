#!/usr/bin/env node
/**
 * Rebuild public/standalone.html from index.html + css + js.
 * Keep the single-file version in sync with the modular sources.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');

const index = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const tailwindCss = fs.readFileSync(path.join(root, 'scripts/standalone-tailwind.css'), 'utf8');
const css = fs.readFileSync(path.join(publicDir, 'css/style.css'), 'utf8');
const audio = fs.readFileSync(path.join(publicDir, 'js/audio.js'), 'utf8')
  .replace(/assets\/voices\/[\w-]+\.mp3/g, file =>
    'data:audio/mpeg;base64,' + fs.readFileSync(path.join(publicDir, file)).toString('base64'));
const tutorial = fs.readFileSync(path.join(publicDir, 'js/tutorial.js'), 'utf8');
let game = fs.readFileSync(path.join(publicDir, 'js/game.js'), 'utf8');

function inlineAssetDir(subDir, expectedJpgCount = null) {
  const dir = path.join(publicDir, subDir);
  const files = fs.readdirSync(dir).filter((file) => /\.(jpe?g|png|gif|webp)$/i.test(file));
  if (expectedJpgCount !== null) {
    const jpgCount = files.filter((file) => /\.jpg$/i.test(file)).length;
    if (jpgCount !== expectedJpgCount) {
      throw new Error(`Expected ${expectedJpgCount} .jpg files in public/${subDir}, found ${jpgCount}`);
    }
  }
  for (const file of files) {
    const buf = fs.readFileSync(path.join(dir, file));
    const ext = path.extname(file).slice(1).toLowerCase().replace('jpg', 'jpeg');
    const dataUri = `data:image/${ext};base64,${buf.toString('base64')}`;
    const rel = `${subDir}/${file}`;
    game = game.split(JSON.stringify(rel)).join(JSON.stringify(dataUri));
    game = game.split(`"${rel}"`).join(`"${dataUri}"`);
    game = game.split(`'${rel}'`).join(`'${dataUri}'`);
  }
}

inlineAssetDir('assets/portraits');
inlineAssetDir('assets/cards', 47);

let html = index;

const tailwindScriptRegex = /[ \t]*<script\s+src="https:\/\/cdn\.tailwindcss\.com\/[^"]+"><\/script>\r?\n?/;
if (!tailwindScriptRegex.test(html)) {
  throw new Error('index.html is missing the Tailwind CDN script tag');
}
html = html.replace(tailwindScriptRegex, () => '');
html = html.replace(
  /[ \t]*<link[^>]+href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\r?\n?/g,
  () => ''
);

const tailwindTag = `<style data-tailwind-standalone>\n${tailwindCss.trim()}\n  </style>`;
const styleTag = `<style>\n${css.trim()}\n  </style>`;
const styleRegex = /\s*<link rel="stylesheet" href="css\/style\.css" \/>\s*/;
if (!styleRegex.test(html)) {
  throw new Error('index.html is missing the css/style.css link');
}
html = html.replace(styleRegex, () => `\n  ${tailwindTag}\n  ${styleTag}\n`);

const scriptRegex = /<script src="js\/audio\.js"><\/script>\s*<script src="js\/tutorial\.js"><\/script>\s*<script src="js\/game\.js"><\/script>/;
if (!scriptRegex.test(html)) {
  throw new Error('index.html is missing audio.js / tutorial.js / game.js script tags');
}
html = html.replace(
  scriptRegex,
  () =>
    `<script>\n${audio.trim()}\n  </script>\n  <script>\n${tutorial.trim()}\n  </script>\n  <script>\n${game.trim()}\n  </script>`
);

if (
  html.includes('css/style.css') ||
  html.includes('src="js/') ||
  html.includes('assets/portraits/') ||
  html.includes('assets/cards/') ||
  /<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["']https?:\/\//i.test(html) ||
  /cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html)
) {
  throw new Error('standalone still references external css/js/assets/cdn');
}

const out = path.join(publicDir, 'standalone.html');
fs.writeFileSync(out, html);
const bytes = fs.statSync(out).size;
console.log(`Wrote public/standalone.html (${bytes} bytes)`);
