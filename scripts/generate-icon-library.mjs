import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {ICON_CATALOG} from '../src/lib/iconLibrary.ts';
const styles=['ios','macos','oneui','hyperos'];
for(const style of styles){
 const dir=new URL(`../src/assets/icon-library/${style}/`,import.meta.url);mkdirSync(dir,{recursive:true});
 for(const icon of ICON_CATALOG){
  const svg=readFileSync(new URL(`../node_modules/ionicons/dist/svg/${icon.id}.svg`,import.meta.url),'utf8');
  if(!/^<svg\b/.test(svg)||/<(script|image|use|foreignObject)|href=|url\(/i.test(svg))throw Error(`Unsupported asset ${icon.id}`);
  const body=svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');
  const bg=style==='ios'?icon.color:style==='macos'?'#f3f5fa':style==='oneui'?icon.color:'#edf2fa';
  const fg=style==='ios'||style==='oneui'?'#ffffff':icon.color;
  const radius={ios:23,macos:21,oneui:34,hyperos:29}[style];
  const artwork=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient></defs><rect x="2" y="2" width="96" height="96" rx="${radius}" fill="${bg}"/><rect x="2" y="2" width="96" height="96" rx="${radius}" fill="url(#s)"/>${style==='macos'?'<rect x="6" y="6" width="88" height="88" rx="18" fill="#fff" opacity=".5"/>':''}<svg x="18" y="18" width="64" height="64" viewBox="0 0 512 512" fill="${fg}" stroke="${fg}">${body}</svg></svg>\n`;
  writeFileSync(new URL(`${icon.id}.svg`,dir),artwork);
 }
}
mkdirSync(new URL('../public/licenses/',import.meta.url),{recursive:true});
writeFileSync(new URL('../public/licenses/ionicons.txt',import.meta.url),readFileSync(new URL('../node_modules/ionicons/LICENSE',import.meta.url)));
console.log(`${ICON_CATALOG.length} offline glyphs x ${styles.length} variants generated`);
