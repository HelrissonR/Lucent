import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {requestGate} from '../src/lib/widgetRequests.ts';
// Execute the real component with deterministic hooks, IPC and timers; no native actions.
const slots=[], effects=[], timers=new Map(), requests=[];
let cursor=0, dirty=false, tree, nextTimer=0;
const equal=(a,b)=>a && b && a.length===b.length && a.every((x,i)=>Object.is(x,b[i]));
const react={
 useState(initial){const i=cursor++; if(!(i in slots)) slots[i]=typeof initial==='function'?initial():initial; return [slots[i],v=>{const n=typeof v==='function'?v(slots[i]):v;if(!Object.is(n,slots[i])){slots[i]=n;dirty=true;}}];},
 useRef(initial){const i=cursor++; return slots[i]??=( {current:initial} );},
 useEffect(fn,deps){const i=cursor++;if(!equal(slots[i]?.deps,deps)){const prev=slots[i];slots[i]={deps,cleanup:prev?.cleanup};effects.push(()=>{slots[i].cleanup?.();slots[i].cleanup=fn();});}}
};
const ipc={searchInstalledApps(q){return new Promise(resolve=>requests.push({q,resolve}));},listApps:async()=>[],getLayout:async()=>[]};
const mocks={
 react, 'react/jsx-runtime':{jsx:(type,props)=>({type,props}),jsxs:(type,props)=>({type,props}),Fragment:'fragment'},
 '../lib/widgetRequests':{requestGate}, '../lib/hooks':{useSettings:()=>null},
 '../lib/ipc':{ipc,subscribe:()=>()=>{},isExtraDock:false,errorMessage:String,acquireWinKey:()=>()=>{}},
 '../engine/DataHub':{getHub:()=>({settings:{},position:'bottom'})}, '../i18n':{useI18n:()=>({t:k=>k})},
 '../lib/calc':{evaluate:()=>null}, '../lib/smartSearch':{fold:s=>s.toLowerCase()},
 '@tauri-apps/api/window':{getCurrentWindow:()=>({label:'dock'})},
};
const exports={};
const code=ts.transpileModule(readFileSync(new URL('../src/widgets/SearchWidget.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInNewContext(code,{exports,require:name=>mocks[name]??new Proxy({},{get:(_,key)=>String(key)}),window:{setTimeout:fn=>{timers.set(++nextTimer,fn);return nextTimer;},clearTimeout:id=>timers.delete(id)},requestAnimationFrame:()=>{},console});
function render(){let n=0;do{assert.ok(n++<20,'render loop');dirty=false;cursor=0;tree=exports.SearchWidget({span:'2x1',preview:false,instance:{instanceId:'test'}});while(effects.length)effects.shift()();}while(dirty);return tree;}
function find(node,predicate){if(!node)return null;if(Array.isArray(node)){for(const v of node){const r=find(v,predicate);if(r)return r;}return null;}if(typeof node!=='object')return null;if(predicate(node))return node;return find(node.props?.children,predicate);}
const input=()=>find(tree,n=>n.props?.['data-testid']==='search-input');
const hit=()=>find(tree,n=>n.props?.['data-testid']==='search-hit');
function change(q){input().props.onChange({target:{value:q}});render();}
function tick(){const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());}
async function settle(){for(let i=0;i<8;i++)await Promise.resolve();render();}
const result=[{path:'C:/app.exe',name:'Test App'}];
render();change('test');tick();assert.equal(requests.length,1);
requests[0].resolve(result);await settle();assert.ok(hit());
change('test ');tick();
assert.equal(requests.length,2,'whitespace edits must not permanently invalidate results');
requests[1].resolve(result);await settle();assert.ok(hit());
change('old');tick();const old=requests.at(-1);change('new');tick();const newest=requests.at(-1);
newest.resolve(result);await settle();old.resolve([{path:'old.exe',name:'Old'}]);await settle();assert.ok(JSON.stringify(hit()).includes('Test App'));
change('pending');tick();const pending=requests.at(-1);change('');pending.resolve(result);await settle();assert.equal(hit(),null);
change('closing');tick();const closing=requests.at(-1);find(tree,n=>n.type==='Popover').props.onClose();render();closing.resolve(result);await settle();assert.equal(hit(),null);
change('unmount');tick();for(const s of slots)s?.cleanup?.();requests.at(-1).resolve(result);await settle();assert.equal(hit(),null);
console.log('search component lifecycle checks passed');
