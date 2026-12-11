import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appLibraryIcon, categoryLibraryIcon, searchLibrary, ICON_CATALOG } from '../src/lib/iconLibrary.ts';
assert.equal(appLibraryIcon('chrome', 'C:\\Apps\\chrome.exe', undefined, 'ios'), 'logo-chrome');
assert.equal(appLibraryIcon('unknown', 'C:\\Apps\\chromedriver.exe', undefined, 'ios'), null);
assert.equal(appLibraryIcon('chrome', 'chrome.exe', undefined, 'original'), null);
assert.equal(appLibraryIcon('chrome', 'chrome.exe', 'native', 'ios'), null);
assert.equal(appLibraryIcon('unknown', 'unknown.exe', 'game-controller', 'original'), 'game-controller');
assert.equal(appLibraryIcon('unknown', 'unknown.exe', '../evil', 'ios'), null);
assert.equal(categoryLibraryIcon('Jogos e games'), 'game-controller');
assert.equal(categoryLibraryIcon('Música'), 'musical-notes');
assert.equal(categoryLibraryIcon('Trabalho', 'game-controller'), 'game-controller');
assert.equal(categoryLibraryIcon('Desconhecido', '../evil'), 'folder');
assert.ok(searchLibrary('jogos').some(x=>x.id==='game-controller'));
assert.ok(searchLibrary('musica').some(x=>x.id==='musical-notes'));
assert.equal(new Set(ICON_CATALOG.map(x=>x.id)).size, ICON_CATALOG.length);
console.log('offline icon resolution and category suggestions passed');

for (const item of ICON_CATALOG) {
 const variants=['ios','macos','oneui','hyperos'].map(style=>readFileSync(new URL(`../src/assets/icon-library/${style}/${item.id}.svg`,import.meta.url),'utf8'));
 assert.equal(new Set(variants).size,4,`four distinct offline variants: ${item.id}`);
 for(const svg of variants) {
  assert.ok(svg.includes('viewBox="0 0 100 100"'));
  assert.ok(!/<(?:script|image|use|foreignObject)|\bon\w+\s*=|href\s*=|url\((?!#)/i.test(svg),`active/external content in ${item.id}`);
 }
}
console.log('all 172 local SVG variants are present, distinct and inert');
