import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('homepage retains its original ILMU365 navigation and editorial hero content', () => {
  for (const text of ['Utama', 'Teroka buku', 'Kategori', 'Tentang ILMU 365',
    'Ilmu yang membuka', 'lebih banyak kemungkinan.', 'Pelbagai cabang ilmu',
    'Teroka mengikut minat', 'Pengalaman digital']) {
    assert.ok(html.includes(text), `Missing homepage content: ${text}`);
  }
});

test('hero continues to render the latest three catalogue books dynamically', () => {
  assert.match(html, /id="hero-book-stack"/);
  assert.match(app, /\.slice\(0,3\)/);
  assert.match(app, /function renderHeroBooks\(\)/);
  assert.match(app, /data-hero-book/);
});

test('desktop hero refinement keeps a dedicated mobile layout', () => {
  assert.match(css, /\.hero\{min-height:620px;/);
  assert.match(css, /\.hero-art\{height:450px;/);
  assert.match(css, /@media\(max-width:760px\)\{/);
  assert.match(css, /\.hero\{display:block;min-height:0;/);
  assert.match(css, /\.hero-art\{height:305px;/);
});
