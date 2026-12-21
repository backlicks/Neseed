import test from 'node:test'
import assert from 'node:assert/strict'
import { beginSamples, endSamples, recordSample, sessions, clearSessions, summary, advice } from '../src/smart.ts'
const data=new Map()
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
test('Smart ignores bogus values, computes the median and keeps ten local sessions',()=>{
  recordSample(45)
  assert.equal(summary(),undefined)
  beginSamples('GTX','one')
  for(const n of [null,NaN,Infinity,-5,0,45,24,36,32]) recordSample(n)
  assert.equal(summary().count,4)
  assert.equal(summary().median,34)
  endSamples()
  endSamples()
  assert.equal(sessions().length,1)
  for(let i=0;i<12;i++){
    beginSamples('RTX','two')
    for(let n=0;n<310;n++)recordSample(30+i)
    endSamples()
  }
  assert.equal(sessions().length,10)
  assert.equal(sessions()[0].median,41)
  assert.equal(sessions()[0].count,300)
  clearSessions()
  assert.deepEqual(sessions(),[])
})
test('Smart separates cap, memory, unstable reports and insufficient evidence',()=>{
  assert.match(advice(undefined,30,'fits',0).join(),/пять/)
  const row={count:20,median:30,slow:12}
  const text=advice(row,60,'over',30).join()
  assert.match(text,/лимит/)
  assert.match(text,/текстур/)
  assert.match(text,/перепады/)
  assert.doesNotMatch(text,/Boost/)
  assert.match(advice(row,60,'fits',0).join(),/Boost/)
})

import { benchmark, takeTest, ingestTest, stopTest, chooseTune, clearTest } from '../src/benchmark.ts'
const report=(frames,us=5000000)=>'times between presents over '+frames+' frames: shortest 10 ms; total interval '+us+' us'
test('Benchmark measures full windows, discards warm-up, rejects unrelated settings and paired lines',()=>{
  takeTest('A',0)
  ingestTest(report(900),3000)
  ingestTest(report(999),10000)
  ingestTest('90 fps, 11 ms/frame',12000)
  ingestTest(report(0),14000)
  for(let i=1;i<=11;i++)ingestTest(report(150),10000+5000*i)
  assert.equal(benchmark('A',65000).seconds,55)
  ingestTest(report(60),70000)
  const r=benchmark('A',70000).result
  assert.equal(r.frames,1710)
  assert.equal(r.min,12)
  assert.equal(r.frames*1e6/r.us,28.5)
  assert.equal(benchmark('B').result,undefined)
  takeTest('A',71000)
  stopTest()
  assert.equal(benchmark('A').result,undefined)
})
test('Pauses and missing reports never produce fake data',()=>{
  takeTest('B',0)
  ingestTest(report(150),10000)
  ingestTest(report(150,16000000),26000)
  assert.equal(benchmark('B',26000).running,false)
  takeTest('B',0)
  assert.equal(benchmark('B',151000).running,false)
  assert.equal(benchmark('B').result,undefined)
  clearTest()
})
test('AutoTune respects caps, low throughput, dips and passing results',()=>{
  assert.equal(chooseTune(30,28,60,30),'limited')
  assert.equal(chooseTune(15,9,30,0),'low')
  assert.equal(chooseTune(43,15,40,60),'boost')
  assert.equal(chooseTune(61,56,60,60),'keep')
})

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
test('daily snapshot skips empty and unchanged saves and respects the one-day limit',async()=>{
  const text=readFileSync(new URL('../src/safety.ts',import.meta.url),'utf8')
  const js=ts.transpile(text.replace(/^import .*$/gm,'').replace(/^export /gm,''),{module:ts.ModuleKind.None,target:ts.ScriptTarget.ES2022})
  const backups=[]
  const context={localStorage:{getItem:()=> 'yes'}, currentSaves:async()=>({slots:1,newest:50}),listSaveBackups:async()=>backups,backupSaves:async(dir)=>backups.push({dir,created:Date.now()/1000}),
    state:{config:{paths:{dataDir:'my-saves'}},setupChecks:[],packages:[]},sessions:()=>[],elapsed:()=>0,comparison:()=>'',crashHint:()=>'',esc:String}
  runInNewContext(js,context)
  assert.match(context.safetyPanel(),/data-action="saves-backup" data-destination="my-saves"/)
  assert.equal(context.due(0,null,[],100),false)
  assert.equal(context.due(1,100,[{created:101}],100000),false)
  assert.equal(context.due(1,500,[{created:100}],1600),false)
  assert.equal(context.due(1,500,[{created:100}],86500),true)
  await context.protectProgress('my-saves')
  await context.protectProgress('my-saves')
  assert.equal(backups.length,1)
  assert.equal(backups[0].dir,'my-saves')
})
import {encodeProfile,decodeProfile} from '../src/share.ts'
const catalog=new Map([['draw_scale',{choices:['30%','70%']}],['motion_blur',{choices:['off','on']}],['path',{choices:['private']}]])
test('NS1 sends only graphics, preserves default and explicit values',()=>{
  const code=encodeProfile(catalog,k=>k==='draw_scale'?'70%':k==='path'?'private':'default')
  assert.ok(!atob(code.slice(4)).includes('private'))
  assert.deepEqual(decodeProfile(code,catalog),{draw_scale:'70%',motion_blur:'default'})
})
test('NS1 rejects unrecognized, oversized and incompatible settings',()=>{
  for(const code of ['NS1-abc','NS2-AA==','NS1-'+ 'A'.repeat(2000),encodeProfile(catalog,()=>'<script>'),encodeProfile(new Map(),()=>null)])
    assert.throws(()=>decodeProfile(code,catalog))
})
import {classify,observeLog,crashHint,elapsed,comparison} from '../src/smart.ts'
test('failed sessions retain advice only, immediately cleared after success',()=>{
  beginSamples('GTX','one')
  observeLog('private directory DXGI_ERROR_DEVICE_REMOVED')
  endSamples(true)
  assert.match(crashHint(),/драйвер/)
  assert.doesNotMatch(crashHint(),/private/)
  beginSamples('GTX','one');endSamples()
  assert.equal(crashHint(),'')
  assert.ok(elapsed()>=0)
  assert.match(classify('OUT OF VIDEO MEMORY'),/VRAM/)
})
test('Stats compares sessions on matching GPUs only',()=>{
  const row={count:5,gpu:'GTX',median:50}
  assert.equal(comparison([row,{...row,gpu:'RTX'}]),'')
  assert.match(comparison([row,{...row,median:41}]),/\+9.0/)
})
test('clearing history cancels in-progress benchmark and removes elapsed and crash data',()=>{
  data.set('ns.minutes','120');data.set('ns.crash','error')
  takeTest('A',1)
  clearSessions();clearTest()
  assert.equal(benchmark('A',100).running,false)
  assert.equal(elapsed(),0)
  assert.equal(crashHint(),'')
})
test('unusable stored metrics cannot feed AutoTune',()=>{
  data.set('ns.minutes','Infinity')
  assert.equal(elapsed(),0)
  data.set('neseed.benchmark.1',JSON.stringify({signature:'A',frames:1e19,windows:5,min:30,us:60000000,date:1}))
  assert.equal(benchmark('A',50).result,undefined)
  clearTest()
})
import {qualityPlan,shadowPlan,shadowKeys} from '../src/nvidia.ts'
const nvCatalog=new Map([...shadowKeys.map(k=>[k,{choices:['low','medium','high','ultra']}]),['frame_rate',{choices:['30','60','120']}]])
test('NVIDIA plan keeps all visual settings and does not lower an existing cap',()=>{
  const base={lazyPipelines:true,prepareMode:'fast',gpuCrashDiagnostics:true,autoMinimize:false,asyncCompute:false,subrenderWorkers:8,smartFps:60,resolution:'4K',rt:'on'}
  const edit=qualityPlan(base,'120','60',nvCatalog,false)
  assert.deepEqual(edit.settings,{})
  assert.deepEqual(edit.launch,{lazyPipelines:false,prepareMode:'full',gpuCrashDiagnostics:false,autoMinimize:true,asyncCompute:true,subrenderWorkers:0,smartFps:0})
  assert.deepEqual(qualityPlan({...base,...edit.launch},'30','',nvCatalog,false),{launch:{},settings:{}})
  assert.deepEqual(qualityPlan(base,'30','120',nvCatalog,false).settings,{frame_rate:'120'})
  assert.deepEqual(qualityPlan(base,'30','120',nvCatalog,true).settings,{})
})
test('shadows only edit supported non-maximal choices without enabling RT',()=>{
  assert.deepEqual(shadowPlan(nvCatalog,()=> 'medium').settings,{directional_shadow_quality:'ultra',local_shadow_quality:'ultra',shadow_soft_shadows:'ultra'})
  assert.deepEqual(shadowPlan(nvCatalog,()=> 'ultra').settings,{})
  assert.deepEqual(shadowPlan(new Map(),()=> 'medium').settings,{})
})
test('paired benchmark retains a real baseline across settings, excludes different hardware',()=>{
  clearTest()
  for(const [sig,frames] of [['one',150],['two',200],['three',100]]){
    const machine=sig==='three'?'GTX':'RTX'
    takeTest(sig,0,machine)
    for(let i=0;i<=12;i++)ingestTest(report(frames),10000+i*5000)
    const b=benchmark(sig,71000,machine)
    assert.equal(b.result.frames,frames*12)
    assert.equal(b.previous?.fps,sig==='two'?30:undefined)
  }
  clearTest()
})
