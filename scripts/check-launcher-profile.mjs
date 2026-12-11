import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename} from 'node:path';
import {spawnSync} from 'node:child_process';
const batch=readFileSync(new URL('./test-package/Iniciar-Teste.cmd',import.meta.url),'utf8');
const validate=batch.match(/powershell\.exe -NoProfile -NonInteractive -Command "([^\r\n]+)"/)[1];
assert.ok(batch.indexOf('if errorlevel 1 goto failure')<batch.indexOf(':profile_ready'));
assert.ok(batch.includes('if not exist "%LUCENT_TEST_PROFILE%\\Roaming\\lucent\\lucent.db" copy /Y'));
if(process.platform==='win32'){
 const temp=mkdtempSync(join(tmpdir(),'lucent-profile-'));
 try{
  mkdirSync(join(temp,'Roaming/lucent'),{recursive:true});const db=join(temp,'Roaming/lucent/lucent.db');writeFileSync(db,'existing data stays');
  const run=value=>spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',validate],{env:{...process.env,LUCENT_TEST_PROFILE:value},encoding:'utf8'});
  assert.equal(run(temp).status,0,'existing absolute profile accepted');
  for(const value of ['', 'relative-profile',join(temp,'missing'),temp+'" & echo injected'])assert.equal(run(value).status,1,'invalid pointer refused');
  assert.equal(readFileSync(db,'utf8'),'existing data stays','validation never overwrites data');
 }finally{assert.equal(dirname(resolve(temp)),resolve(tmpdir()));assert.ok(basename(temp).startsWith('lucent-profile-'));rmSync(temp,{recursive:true,force:true});}
}
console.log('existing profile pointer validation and seed-overwrite guard checks passed');
