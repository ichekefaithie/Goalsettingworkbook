import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const source=fs.readFileSync('public/sync.js','utf8');
const blank=()=>({version:1,year:2027,years:{2027:{reflection:[],goals:[],domains:Array.from({length:7},()=>({})),baseline:[],weekly:[],resets:[],completed:[]}}});
const notes=value=>{const s=blank();s.years[2027].reflection=[value];return s};
async function scenario(local,remote,revision,meta){
 const calls=[],saved=new Map(meta?[['test-account',JSON.stringify(meta)]]:[]),status={innerHTML:'',classList:{toggle(){}},setAttribute(){}},main={insertAdjacentHTML(){}},dialogElement={open:false};
 const context={console,URL,clearTimeout,setTimeout,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},window:{addEventListener(){}},document:{addEventListener(){}},fetch:async(url,opts={})=>{if(opts.method==='PUT'){calls.push(JSON.parse(opts.body));return Response.json({revision:revision+1})}return Response.json({content:remote,revision})},Response};
 const ctx=vm.createContext({...context,status,dialogElement,main});vm.runInContext(`let state=${JSON.stringify(local)};const KEY='test';let storageError=false;const CHAPTERS=Array.from({length:11},()=>({}));const draft=(i,w)=>i===0&&w.reflection.some(Boolean);const fresh=()=>(${JSON.stringify(blank().years[2027])});let save=()=>{};let showSave=()=>{};const render=()=>{};const toast=()=>{};const closeDrawer=()=>{};const icon=()=>'';const esc=s=>s;const validStore=()=>true;const dialog=()=>{};const $=s=>s==='#saved'?status:s==='#dialog'?dialogElement:s==='#main'?main:null;`,ctx);vm.runInContext(source,ctx);await new Promise(r=>setTimeout(r,10));return {ctx,calls,state:vm.runInContext('JSON.parse(JSON.stringify(state))',ctx),cloud:vm.runInContext('JSON.parse(JSON.stringify(cloud))',ctx)};
}
let result=await scenario(notes('Device notes'),null,0);assert.equal(result.calls.length,1);assert.equal(result.calls[0].content.years[2027].reflection[0],'Device notes');assert.equal(result.cloud.revision,1);
result=await scenario(blank(),notes('Account notes'),2);assert.equal(result.calls.length,0);assert.equal(result.state.years[2027].reflection[0],'Account notes');
const sig=vm.runInContext('signature(state)',result.ctx);
result=await scenario(notes('Account notes'),notes('New account notes'),3,{revision:2,signature:sig});assert.equal(result.state.years[2027].reflection[0],'New account notes');assert.equal(result.calls.length,0);
result=await scenario(notes('Offline device edits'),notes('Account notes'),2,{revision:2,signature:sig});assert.equal(result.calls.length,1);assert.equal(result.calls[0].content.years[2027].reflection[0],'Offline device edits');
result=await scenario(notes('Device edits'),notes('New account notes'),3,{revision:2,signature:sig});assert.ok(result.cloud.conflict);assert.equal(result.calls.length,0);assert.equal(result.state.years[2027].reflection[0],'Device edits');
console.log('PASS: first account save, loading on a new device, receiving remote edits, retaining offline edits, and conflict protection.');
