import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {DOMParser as XmlParser} from '@xmldom/xmldom';
import * as news from '../src/lib/news.ts';
import {requestGate} from '../src/lib/widgetRequests.ts';
globalThis.DOMParser=class extends XmlParser{constructor(){super({onError:(_level,msg)=>{throw new Error(msg);}});}};
const slots=[],effects=[],requests=[],articles=[],opened=[];
let cursor=0,dirty=false,tree,preview=false;
const equal=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const react={
 useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>{const n=typeof v==='function'?v(slots[i]):v;if(!Object.is(n,slots[i])){slots[i]=n;dirty=true;}}];},
 useRef(initial){const i=cursor++;return slots[i]??={current:initial};},
 useEffect(fn,deps){const i=cursor++;if(!equal(slots[i]?.deps,deps)){const prev=slots[i];slots[i]={deps,cleanup:prev?.cleanup};effects.push(()=>{slots[i].cleanup?.();slots[i].cleanup=fn();});}}
};
const ipc={newsPanelLayout:async()=>{},closeWindow:async()=>{},newsArticle(source,url){return new Promise((resolve,reject)=>articles.push({source,url,resolve,reject}));},openWindow:async(...args)=>opened.push(args),newsFeed(source){return new Promise((resolve,reject)=>requests.push({source,resolve,reject}));},openTarget:async()=>{}};
const mocks={react,'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props}),Fragment:'fragment'},
 '../lib/news':news,'../lib/widgetRequests':{requestGate},'../lib/hooks':{useLocalState:(_key,initial)=>react.useState(initial),useSettings:()=>null,patchSettings:async()=>null},
 '../lib/ipc':{ipc,subscribe:()=>()=>{},broadcast:async()=>{}},'../lib/remoteWidgets':{loadRemote:async()=>[]},'../i18n':{useI18n:()=>({t:key=>key,locale:'pt-BR'})}};
const exports={};
const code=ts.transpileModule(readFileSync(new URL('../src/widgets/NewsWidget.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInNewContext(code,{exports,require:name=>mocks[name]??new Proxy({},{get:(_,key)=>String(key)}),window:{setTimeout:()=>1,clearTimeout:()=>{},addEventListener:()=>{},removeEventListener:()=>{}},AbortController,Date,console});
function render(){let n=0;do{assert.ok(n++<20);dirty=false;cursor=0;tree=exports.NewsPanelContent({span:'2x1',preview,instance:{instanceId:'test'}});while(effects.length)effects.shift()();}while(dirty);}
function find(node,predicate){if(!node)return null;if(Array.isArray(node)){for(const item of node){const result=find(item,predicate);if(result)return result;}return null;}if(typeof node!=='object')return null;return predicate(node)?node:find(node.props?.children,predicate);}
function update(){find(tree,n=>n.type==='button'&&n.props.children==='widget.refresh').props.onClick();render();}
function select(value){find(tree,n=>n.type==='select').props.onChange({target:{value}});render();}
async function settle(){for(let i=0;i<12;i++)await Promise.resolve();render();}
const xml=id=>`<rss><channel><item><title>${id}</title><link>https://example.com/${id}</link></item></channel></rss>`;
render();assert.equal(requests.length,0,'mount never polls');update();assert.equal(requests.length,6,'manual all-topic refresh');
select('cars');for(const req of requests)req.resolve(xml(req.source));await settle();assert.equal(find(tree,n=>n.type==='li'),null,'topic edit discards old headlines');
update();assert.equal(requests.at(-1).source,'cars');requests.at(-1).reject(new Error('offline'));await settle();assert.ok(JSON.stringify(tree).includes('news.failed'));
update();requests.at(-1).resolve(xml('cars'));await settle();assert.ok(find(tree,n=>n.type==='li'));
select('all');const before=requests.length;update();const batch=requests.slice(before);batch[0].reject(new Error('unavailable'));for(const req of batch.slice(1))req.resolve(xml(req.source));await settle();assert.ok(JSON.stringify(tree).includes('news.partial'));assert.ok(find(tree,n=>n.type==='li'));
// Selecting another story or changing topic invalidates an older article request.
const story=()=>find(tree,n=>n.props?.['data-testid']==='news-story');
story().props.onClick();render();const oldArticle=articles.at(-1);
assert.ok(find(tree,n=>n.props?.['data-testid']==='news-reader'),'story opens the internal reader');
const longArticle=label=>`<article><h1>Title</h1><p>${label} ${'public article text '.repeat(24)}</p></article>`;
select('ai');oldArticle.resolve(longArticle('STALE_ARTICLE'));await settle();
assert.equal(find(tree,n=>n.props?.['data-testid']==='news-reader'),null,'topic switch closes reader and ignores late article');
update();requests.at(-1).resolve(xml('ai'));await settle();story().props.onClick();render();
articles.at(-1).resolve(longArticle('CURRENT_ARTICLE'));await settle();assert.ok(JSON.stringify(tree).includes('CURRENT_ARTICLE'));
story().props.onClick();render();const backArticle=articles.at(-1);
find(tree,n=>n.type==='button'&&n.props['aria-label']==='news.backToHeadlines').props.onClick();render();
backArticle.resolve(longArticle('LATE_AFTER_BACK'));await settle();assert.equal(find(tree,n=>n.props?.['data-testid']==='news-reader'),null);
select('ai');update();const closing=requests.at(-1);find(tree,n=>n.type==='button'&&n.props['aria-label']==='common.close').props.onClick();render();closing.resolve(xml('stale'));await settle();assert.equal(find(tree,n=>n.type==='li'),null,'close discards pending answer');
preview=true;render();update();assert.equal(requests.at(-1),closing,'preview cannot fetch');
for(const slot of slots)slot?.cleanup?.();slots.length=0;effects.length=0;cursor=0;preview=false;
const tile=exports.NewsWidget({span:'2x1',instance:{instanceId:'tile-test'}});tile.props.onClick();await Promise.resolve();assert.deepEqual(opened,[['news','tile-test']],'dock tile opens the matching native news panel');
console.log('news component lifecycle checks passed (deterministic hooks, no browser)');
