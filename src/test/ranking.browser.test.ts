import {test} from 'node:test';
import assert = require('node:assert/strict');
import fs = require('node:fs');
import path = require('node:path');
import vm = require('node:vm');

interface RankScope {
  $apply():void;
  startSig?:()=>void;
  ranking?:{team:{teamCode:string}}[];
  top3?:boolean;
  nowR?:number;
}
type RankController = (scope:RankScope,http:{get(url:string):Promise<{data:unknown}>},sce:{trustAsHtml(value:unknown):unknown},translate:((key:string)=>Promise<string>) & {proposedLanguage():string;use():string;getAvailableLanguageKeys():string[]})=>void;

test('simulation signage pages advance using the ranking received from the API', async () => {
  let controller:RankController|undefined;
  let tick:(()=>void)|undefined;
  let ended=0;
  let cleared=0;
  const socket={connect(){return socket;},on(){return socket;},emit(){return socket;}};
  const context={
    angular:{module(){return {controller(_name:string,dependencies:unknown[]){controller=dependencies[dependencies.length-1] as RankController;}};}},
    window:{location:{origin:'http://localhost'},parent:{iframeEnd(){ended++;}}},
    $(){return {on(){}};},
    io(){return socket;},
    competitionId:'competition',leagueId:'Erebus',
    setInterval(callback:()=>void){tick=callback;return 1;},
    clearInterval(){cleared++;},setTimeout,
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/javascripts/ranking/simulation_2026.js'),'utf8'),context);
  assert.ok(controller);
  const ranking=Array.from({length:12},(_,i)=>({team:{teamCode:String(i)}}));
  const scope:RankScope={$apply(){}};
  controller(scope,{
    async get(url){return {data:url.startsWith('/api/ranking/')?{ranking,runGroups:[],modeDetails:{}}:{leagues:[{league:'Erebus',name:'Simulation'}]}};}
  },{trustAsHtml(value){return value;}},Object.assign(async (key:string)=>key,{proposedLanguage(){return 'en';},use(){return 'en';},getAvailableLanguageKeys(){return ['en','ja'];}}));
  await new Promise<void>(resolve=>setImmediate(resolve));
  assert.ok(scope.startSig);
  scope.startSig();
  assert.ok(tick);
  for(let i=0;i<10;i++)tick();
  assert.equal(scope.top3,false);
  for(let i=0;i<10;i++)tick();
  assert.equal(scope.nowR,10);
  assert.equal(ended,0);
  for(let i=0;i<10;i++)tick();
  assert.equal(ended,1);
  assert.equal(cleared,1);
});

test('public files with no configured document form render an empty list', async () => {
  interface PublicScope {files?:unknown[];languages?:unknown[]}
  type Translate = ((key:string)=>Promise<string>) & {proposedLanguage():string;use():string;getAvailableLanguageKeys():string[]};
  type Controller = (scope:PublicScope,http:{get(url:string):Promise<{data:unknown}>},translate:Translate,sce:{trustAsHtml(value:unknown):unknown})=>void;
  let controller:Controller|undefined;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/javascripts/document/publicFiles.js'),'utf8'),{
    angular:{module(){return {controller(_name:string,dependencies:unknown[]){controller=dependencies[dependencies.length-1] as Controller;}};}},
    Swal:{mixin(){return {}; }},competitionId:'competition',leagueId:'Maze',teamId:'team',token:'token',
  });
  assert.ok(controller);
  const scope:PublicScope={};
  controller(scope,{async get(url){return {data:url.includes('/documents/')?[]:{_id:'team'}};}},
    Object.assign(async(key:string)=>key,{proposedLanguage(){return 'en';},use(){return 'en';},getAvailableLanguageKeys(){return ['en','ja'];}}),
    {trustAsHtml(value){return value;}});
  await new Promise<void>(resolve=>setImmediate(resolve));
  assert.ok(Array.isArray(scope.files));
  assert.equal(scope.files.length,0);
  assert.ok(Array.isArray(scope.languages));
  assert.equal(scope.languages.length,0);
});
