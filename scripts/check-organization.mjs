import assert from 'node:assert/strict';
import { groupsOf, groupForApp, detachGroup, iconStyleOf } from '../src/lib/organization.ts';
assert.deepEqual(groupsOf([{id:'a',name:' Trabalho '},{id:'a',name:'Duplicado'},{id:'bad id',name:'X'}]),[{id:'a',name:'Trabalho'}]);
assert.equal(groupForApp('app',[{id:'a',name:'Work'}],{app:'a'}),'a');
assert.equal(groupForApp('app',[],{app:'gone'}),null);
const layout=[{instanceId:'folder',widgetId:'collection',collectionId:'a',span:'1x1'},{instanceId:'notes',widgetId:'notes',groupId:'a',span:'2x1'},{instanceId:'cpu',widgetId:'cpu',span:'1x1'}];
const detached=detachGroup(layout,'a');
assert.deepEqual(detached.map(x=>x.instanceId),['notes','cpu']);
assert.equal(detached[0].groupId,undefined);
assert.equal(detached[0].span,'2x1');
assert.equal(iconStyleOf('invalid'),'original');
for(const style of ['ios','hyperos','oneui','macos'])assert.equal(iconStyleOf(style),style);
console.log('organization compatibility checks passed');

assert.equal(groupsOf([{id:'games',name:'Jogos',icon:'game-controller'}])[0].icon,'game-controller');
assert.equal(groupsOf([{id:'games',name:'Jogos',icon:'../unsafe'}])[0].icon,undefined);
