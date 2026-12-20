type Summary = { date:number; count:number; median:number; slow:number; gpu:string; profile:string }
const key='neseed.local.sessions.1'
let current: number[]=[]
let active=false
let identity={gpu:'',profile:''}
export function beginSamples(gpu:string, profile:string){
  current=[]
  identity={gpu,profile}
  active=true
}
export function recordSample(fps:number|null){
  if(!active || fps==null || !Number.isFinite(fps) || fps<=0 || fps>2000)return
  current.push(fps)
  if(current.length>300)current.shift()
}
export function summary():Summary|undefined{
  if(!current.length)return
  const sorted=current.slice().sort((x,y)=>x-y)
  const n=sorted.length
  return {...identity,date:Date.now(),count:n,median:(sorted[(n-1)>>1]+sorted[n>>1])/2,slow:sorted[Math.floor((n-1)*.1)]}
}
export function sessions():Summary[]{
  try{
    const rows:unknown=JSON.parse(localStorage.getItem(key)||'[]')
    if(Array.isArray(rows))return rows.filter(r=>r && typeof r.gpu==='string' && typeof r.profile==='string' &&
      [r.count,r.date,r.median,r.slow].every(x=>Number.isFinite(x)&&x>0)).slice(0,10)
  }catch{}
  return []
}
export function endSamples(){
  if(!active)return
  active=false
  const row=summary()
  current=[]
  if(row)try{localStorage.setItem(key,JSON.stringify([row,...sessions()].slice(0,10)))}catch{}
}
export function clearSessions(){localStorage.removeItem(key)}
export function advice(row:Summary|undefined, target:number, memory:string, limit:number){
  const tips:string[]=[]
  if(memory==='over')tips.push('Расчёт выше бюджета видеопамяти. Снизь качество текстур на одну ступень и повтори поездку.')
  if(memory==='tight')tips.push('Видеопамять близка к пределу. Если появляются рывки, снизь детализацию текстур.')
  if(limit>0 && limit<target)tips.push('Проверь лимит кадров в разделе «Экран». Сейчас он ниже выбранной цели.')
  if(!row || row.count<5)tips.push('Нужно хотя бы пять отчётов FPS. Запусти игру, проедь один маршрут и выйди из игры.')
  else if(row.slow<row.median*.7)tips.push('Между отчётами заметны перепады. Повтори маршрут после подготовки шейдеров и сравни результаты.')
  if(row && row.count>=5 && row.median<target*.95 && !(limit>0&&limit<target))
    tips.push('Медиана ниже цели. Попробуй Boost и сравни тот же маршрут при том же разрешении.')
  if(!tips.length)tips.push('По доступным отчётам цель достигнута. Короткие рывки могут не попасть в журнал.')
  return tips
}
