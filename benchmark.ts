// Consume complete, non-overlapping present windows. Never mix in the paired FPS line.
type Result={machine?:string,signature:string,frames:number,us:number,windows:number,min:number,date:number}
const key='neseed.benchmark.1'
const prevKey=key+'.previous'
let run:Result|undefined, last:Result|undefined
let start=0, synced=false, note=''
export function takeTest(signature:string,now=Date.now(),machine=''){
  const prior=benchmark(signature,now,machine)
  if(machine&&last?.machine===machine&&!prior.running){
    try{localStorage.setItem(prevKey,JSON.stringify({machine,fps:last.frames*1e6/last.us}))}catch{}
  }
  start=now; synced=false; note=''; last=undefined; try{localStorage.removeItem(key)}catch{}
  run={machine,signature,frames:0,us:0,windows:0,min:Infinity,date:0}
}
export function stopTest(reason='Замер отменён.'){
  if(run){note=reason;run=undefined}
}
export function ingestTest(text:string,now=Date.now()){
  if(!run)return
  if(now-start>150000){stopTest('Не хватает отчётов игры. Запусти замер заново.');return}
  const hit=text.match(/\btimes between presents over (\d+) frames:.*\btotal interval (\d+) us\b/)
  if(!hit)return
  const frames=Number(hit[1]),us=Number(hit[2])
  if(!Number.isSafeInteger(frames)||!Number.isSafeInteger(us)||frames<=0||us<=0||frames*1e6/us>2000)return
  // Ten seconds to return to the game, then discard the window crossing the boundary.
  if(now-start<10000)return
  if(!synced){synced=true;return}
  if(us>15000000){stopTest('Длинная пауза прервала тест. Повтори заезд без сворачивания.');return}
  run.frames+=frames;run.us+=us;run.windows++
  run.min=Math.min(run.min,frames*1e6/us)
  if(run.us>=60000000 && run.windows>=5){
    last={...run,date:now};run=undefined
    try{localStorage.setItem(key,JSON.stringify(last))}catch{note='Результат доступен до закрытия лаунчера.'}
  }
}
export function benchmark(signature:string,now=Date.now(),machine=''){
  if(run && now-start>150000)stopTest('Тест прерван. Не получено достаточно отчётов кадров.')
  if(!run&&!last)try{
    const v=JSON.parse(localStorage.getItem(key)||'null')
    if(v && typeof v.signature==='string' && [v.frames,v.us,v.min,v.windows,v.date].every(n=>Number.isFinite(n)&&n>0)
      && Number.isSafeInteger(v.frames) && Number.isSafeInteger(v.windows) && v.us>=60000000 && v.us<=150000000 && v.windows>=5 && v.frames*1e6/v.us<=2000 && v.min<=2000)last=v
  }catch{}
  const result=!run&&last?.signature===signature ? last : undefined
  let previous:{fps:number}|undefined
  if(machine&&result&&result.machine===machine)try{
    const p=JSON.parse(localStorage.getItem(prevKey)||'null')
    if(p?.machine===machine&&Number.isFinite(p.fps)&&p.fps>0&&p.fps<=2000)previous={fps:p.fps}
  }catch{}
  return {previous,running:!!run,wait:Math.max(0,Math.ceil((start+10000-now)/1000)),seconds:(run?.us||0)/1e6,
    result,note,other:!!last&&!run&&!result}
}
export function clearTest(){
  run=undefined;last=undefined;start=0;synced=false;note='';localStorage.removeItem(prevKey);localStorage.removeItem(key)
}
export function chooseTune(fps:number,worst:number,goal:number,cap:number){
  if(cap>0 && cap<goal)return 'limited'
  if(fps<goal*.65)return 'low'
  if(fps<goal*.94 || worst<goal*.7)return 'boost'
  return 'keep'
}
