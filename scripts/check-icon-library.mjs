import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appLibraryIcon, categoryLibraryIcon, searchLibrary, ICON_CATALOG } from '../src/lib/iconLibrary.ts';
assert.equal(appLibraryIcon('chrome', 'C:\\Apps\\chrome.exe', undefined, 'oneui'), 'logo-chrome');
assert.equal(appLibraryIcon('unknown', 'C:\\Apps\\chromedriver.exe', undefined, 'ios'), null);
assert.equal(appLibraryIcon('chrome', 'chrome.exe', undefined, 'original'), null);
assert.equal(appLibraryIcon('chrome', 'chrome.exe', 'native', 'ios'), null);
assert.equal(appLibraryIcon('unknown', 'unknown.exe', 'logo-youtube', 'original'), 'logo-youtube');
assert.equal(appLibraryIcon('unknown', 'unknown.exe', '../evil', 'ios'), null);
assert.equal(categoryLibraryIcon('Jogos e games'), 'game-controller');
assert.equal(categoryLibraryIcon('Música'), 'musical-notes');
assert.equal(categoryLibraryIcon('Trabalho', 'game-controller'), 'game-controller');
assert.equal(categoryLibraryIcon('Desconhecido', '../evil'), 'folder');
assert.ok(searchLibrary('jogos').some(x=>x.id==='game-controller'));
assert.ok(searchLibrary('musica').some(x=>x.id==='musical-notes'));
assert.equal(new Set(ICON_CATALOG.map(x=>x.id)).size, ICON_CATALOG.length);
console.log('offline icon resolution and category suggestions passed');

// Hashes match independently sourced artwork, not four generated wrappers.
const manifest=JSON.parse(readFileSync(new URL('../src/lib/iconPacks.json',import.meta.url),'utf8'));
const {createHash}=await import('node:crypto');
let count=0;
for(const [id,icon] of Object.entries(manifest.icons)) {
 assert.ok(/^[a-z0-9-]{1,64}$/.test(id),id);
 for(const [style,asset] of Object.entries(icon.packs)) {
  const data=readFileSync(new URL(`../src/assets/real-icon-packs/${asset.file}`,import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'),asset.sha256);
  if(asset.file.endsWith('.svg'))assert.ok(!/<(?:script|foreignObject)|\bon\w+\s*=/i.test(data.toString()));
  else assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  count++;
 }
}
assert.equal(count,229);
for(const id of ['logo-youtube','logo-instagram'])assert.equal(new Set(Object.values(manifest.icons[id].packs).map(a=>a.sha256)).size,4,`${id}: four genuinely independent assets`);
console.log(`${count} original pack assets verified against source hashes`);
