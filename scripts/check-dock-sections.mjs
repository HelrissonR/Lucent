import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {parseHTML} from 'linkedom';
import * as dockApps from '../src/lib/dockApps.ts';
import * as organization from '../src/lib/organization.ts';
const {document,window}=parseHTML('<html><body></body></html>');
const apps=[{id:'a',name:'A',pinnedPath:'a.exe',windows:[]},{id:'b',name:'B',pinnedPath:'b.exe',windows:[]},{id:'c',name:'C',pinnedPath:null,windows:[{}]}];
let settings={appOrder:[],dockGroups:[]},cursor=0;
const slots=[];
const react={Fragment:'fragment',useState(initial){const i=cursor++;if(!(i in slots))slots[i]=i===0?apps:typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(initial){const i=cursor++;return slots[i]??={current:initial};},useEffect(){},useCallback(fn){return fn;}};
const jsx=(type,props)=>({type,props});
const mocks={react,'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},'../lib/dockApps':dockApps,'../lib/organization':organization,'../lib/hooks':{useSettings:()=>settings,usePreview:()=>false,patchSettings:async fn=>settings=fn(settings)},'../engine/DataHub':{useHub:fn=>fn({position:'bottom',fullscreen:false}),getHub:()=>({position:'bottom'})},'../i18n':{useI18n:()=>({t:key=>key})},'../lib/hitRegions':{pushDragCapture:()=>()=>{}},'../lib/rtl':{isRtl:()=>false}};
mocks['react-dom']={createPortal(section,host){mount(section,host);return null;}};
const exports={};
let source=readFileSync(new URL('../src/widgets/PinnedRunningApps.tsx',import.meta.url),'utf8');
if(process.env.CHECK_OLD_SECTION_SELECTOR)source=source.replace(':scope > [data-app-section] > [data-app-id]',':scope > [data-app-id]');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
vm.runInNewContext(code,{exports,require:name=>mocks[name]??{},document,window,console});
let buttons=[];
function mount(node,parent){
 if(!node)return;if(Array.isArray(node)){node.forEach(x=>mount(x,parent));return;}if(typeof node==='string'||typeof node==='number'){parent.append(String(node));return;}
 if(typeof node.type==='function'){
  if(node.type.name==='AppButton'){const el=document.createElement('button');el.dataset.appId=node.props.app.id;const i=buttons.length;el.getBoundingClientRect=()=>({left:i*40,right:i*40+36,width:36,top:0,bottom:40,height:40});el.setPointerCapture=()=>{};el.releasePointerCapture=()=>{};el.hasPointerCapture=()=>false;parent.append(el);buttons.push({el,props:node.props});}return;
 }
 if(node.type==='fragment'){mount(node.props.children,parent);return;}
 const el=document.createElement(node.type);for(const[k,v]of Object.entries(node.props??{}))if(k.startsWith('data-')||k.startsWith('aria-')||k==='role')el.setAttribute(k,String(v));
 parent.append(el);if(node.props?.ref)node.props.ref.current=el;mount(node.props?.children,el);
}
function render(){cursor=0;buttons=[];document.body.innerHTML='';mount(exports.PinnedRunningApps({}),document.body);}
render();assert.ok(!document.body.textContent.includes('organization.pinnedSection') && !document.body.textContent.includes('organization.runningSection'),'section captions removed, accessible names retained');assert.equal(document.querySelectorAll('[data-app-section]').length,2);assert.equal(document.querySelectorAll('[role="separator"]').length,1);assert.equal(buttons.length,3);
let stopped=false;const event={button:0,buttons:1,pointerId:1,clientX:0,clientY:0,currentTarget:buttons[0].el,stopPropagation(){stopped=true;}};
buttons[0].props.drag.onPointerDown(event,'a');buttons[0].props.drag.onPointerMove({...event,clientX:60});render();assert.ok(stopped,'drag starts on a nested app button');assert.ok(buttons[0].props.dragStyle,'nested app participates in reorder');
buttons[0].props.drag.onPointerMove({...event,clientX:60});render();buttons[0].props.drag.onPointerUp();await Promise.resolve();assert.deepEqual(Array.from(settings.appOrder),['b','a','c'],'reorders pins without moving running-only apps');
apps[0].windows=[{},{}];render();
assert.deepEqual(buttons.map(b=>b.el.dataset.appId),['b','a','c']);
assert.equal(buttons[1].el.parentElement.dataset.appSection,'running');
apps[0].windows=[];render();
assert.equal(buttons[1].el.parentElement.dataset.appSection,'pinned');
console.log('dock section DOM and nested app drag checks passed (local DOM, not browser UI)');

function splitDock() {
  cursor=0; buttons=[]; document.body.innerHTML='';
  const runningHost=document.createElement('aside');
  mount(exports.PinnedRunningApps({runningHost}),document.body);
  const ids=root=>Array.from(root.querySelectorAll('[data-app-id]'),el=>el.dataset.appId);
  return [ids(document.body),ids(runningHost)];
}
assert.deepEqual(splitDock(),[['b','a'],['c']]);
apps[0].windows=[{},{}];
assert.deepEqual(splitDock(),[['b','a'],['a','c']],'opening a pin keeps its slot and groups windows');
apps[0].windows=[]; apps.pop();
assert.deepEqual(splitDock(),[['b','a'],[]],'no rail contents after last window closes');
assert.ok(!source.includes('<Pin size='),'no pin badge');
