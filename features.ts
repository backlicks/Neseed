import { nextTools } from './tools-next'
import { state } from './state'
import { esc } from './ui'
import { profileEditBlocked, settingValue } from './render'
import { applyWithUndo, graphicsPresets, presetOverrides, presetHistory, undoGraphicsPreset, type GraphicsPreset } from './graphics-presets'
import { currentFit, clearTrimUndo } from './vram-fit'
import { summary, sessions, clearSessions, advice } from './smart'
import { optimization } from './optimize'
import { clearTest } from './benchmark'
import './features.css'
import { looks } from './looks'

const scales=['75%','100%','125%','150%','200%']
const alerts=['auto','always','off']
function ready(){
  return !state.hardwarePending && state.settingsLoaded && !state.firstRunPending && !profileEditBlocked()
}
export function boost(low:boolean):GraphicsPreset{
  const base=graphicsPresets().find(p=>p.id==='max-fps')!
  const settings={...base.settings}
  const pins=presetOverrides()
  if(!pins.includes('frame_generation')){
    settings.frame_generation='off'
    delete settings.frame_generator
  }
  if(low){
    Object.assign(settings,{draw_scale:'30%',crowd_density:'10%',traffic_density:'10%',texture_detail:'2 levels down',motion_blur:'off',depth_of_field:'off'})
  }
  // An existing manual reduction should never become more expensive.
  for(const key of ['draw_scale','traffic_density','crowd_density']){
    const saved=settingValue(key)
    if(parseFloat(saved)<parseFloat(settings[key]))settings[key]=saved
  }
  if(settingValue('texture_detail')==='2 levels down')settings.texture_detail='2 levels down'
  return {launch:{},settings}
}
export function openFeatures(){
  if(document.querySelector('#ne-tools'))return
  const box=document.createElement('dialog')
  box.id='ne-tools'
  box.setAttribute('aria-label','Neseed Performance')
  document.body.append(box)
  box.innerHTML=`<header><img src="/brand/neseed.png" width="30" height="30" alt="">Neseed <small>PERFORMANCE</small><button aria-label="Закрыть" id="ne-close">×</button></header>
   <nav>${['Smart','Boost','Studio','Оптимизация','Темы','Boost+ · Profiles · Replay'].map(n=>'<button>'+n+'</button>').join('')}</nav>
   <article></article><p role="status"></p><footer><button id="ne-undo">Отменить последнее изменение</button><button id="ne-save">Применить</button></footer>`
  const get=(id:string)=>box.querySelector<HTMLButtonElement>('#ne-'+id)!
  const area=box.querySelector('article')!
  const msg=box.querySelector<HTMLElement>('[role=status]')!
  let position=state.config.launch.panelAnchor || ''
  const initial=/^(\d{1,3}),(\d{1,3})$/.exec(position)
  let x=initial?Math.min(100,Number(initial[1])):0
  let y=initial?Math.min(100,Number(initial[2])):0
  if(!initial) position=''
  const metrics=[['graph','График'],['lows','1% low'],['gpu','GPU'],['cpu','CPU'],['ram','RAM'],['vram','VRAM'],['resolution','Разрешение'],['extras','Дополнительно']]
  const hidden=new Set((state.config.launch.panelHidden||'').split(',').filter(Boolean))
  let opacity=state.config.launch.panelAlpha || 0
  let page=3, target=30, low=false
  let timer:number|undefined
  let scale=settingValue('panel_scale'), alert=settingValue('perf_alerts')
  let enabled=state.config.launch.perfOverlay, hide=state.config.launch.hidePipelineBanner
  if(!scales.includes(scale))scale='100%'
  if(!alerts.includes(alert))alert='auto'
  const tabs=Array.from(box.querySelectorAll<HTMLButtonElement>('nav button'))
  const profile=state.config.activeProfile
  const originalDir=state.config.paths.dataDir
  const valid=()=>ready() && profile===state.config.activeProfile && originalDir===state.config.paths.dataDir
  function buttons(){
    get('save').hidden=page===0
    get('save').disabled=!valid() || (page===1 && !state.hardware?.gpu)
    get('undo').hidden=page===0 || !presetHistory()?.undo
    get('undo').disabled=!valid()
    if(page && !valid())msg.textContent='Для изменений заверши подготовку, закрой игру и заново открой панель.'
  }
  function show(){
    window.clearInterval(timer)
    msg.textContent=''
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===page)))
    buttons()
    box.querySelector<HTMLElement>(':scope > footer')!.hidden=page>=3
    if(page===5){nextTools(area,valid,()=>box.close());return}
    if(page===4){msg.textContent='';looks(area);return}
    if(page===3){msg.textContent='';timer=optimization(area,boost,()=>box.close());return}
    if(page===0){
      area.innerHTML='<h2>Плавность игры</h2><label>Цель <select id="ne-target">'+[30,40,60,120].map(v=>'<option '+(target===v?'selected':'')+' value="'+v+'">'+v+' FPS</option>').join('')+'</select></label><div id="ne-stats"></div><button id="ne-clear">Очистить историю</button>'
      const update=()=>{
        const rows=sessions().filter(r=>r.gpu===state.hardware?.gpu && r.profile===state.config.activeProfile)
        const live=state.process?.active && state.process.kind==='play'
        const row=live?summary():rows[0]
        const fit=state.hardware?.vramBytes && state.settingsLoaded?currentFit():null
        const tips=advice(row,target,fit?.verdict||'',Number(settingValue('frame_rate')))
        get('stats').innerHTML=`<div class="ne-card"><small>${live?'Текущая игра':'Последняя сессия'} · ${esc(state.hardware?.gpu || 'GPU не определён')}</small>
          <h3>${row?row.median.toFixed(1)+' FPS · '+row.count+' отч.':'Пока нет данных'}</h3>
          ${fit?'Оценка VRAM · '+fit.estimated_gb.toFixed(1)+' из '+fit.budget_gb.toFixed(1)+' ГБ':''}</div>
          ${tips.map(t=>'<p>'+t+'</p>').join('')}
          <small>Медиана последних 300 отчётов игры. Сравнивай одинаковые сцены и режимы генерации кадров.</small>
          <h3>История профиля</h3>${rows.map(r=>'<div class="ne-row">'+new Date(r.date).toLocaleString('ru-RU')+'<b>'+r.median.toFixed(1)+' FPS</b></div>').join('')||'Сохранённых сессий нет.'}`
        get('clear').hidden=!sessions().length
      }
      get('target').onchange=()=>{target=Number(get('target').value);update()}
      get('clear').onclick=()=>{
        if(get('clear').textContent!=='Удалить историю всех профилей?'){get('clear').textContent='Удалить историю всех профилей?';return}
        try{clearSessions();clearTest();update()}catch{msg.textContent='Не удалось очистить историю.'}
      }
      update()
      timer=window.setInterval(update,2000)
    }else if(page===1){
      const s=boost(low).settings
      area.innerHTML=`<h2>Снизить нагрузку</h2><label>Режим <select id="ne-level"><option>Boost</option><option ${low?'selected':''}>Ultra Low</option></select></label>
       <div class="ne-card">${[['Масштабирование',s.upscaler?.toUpperCase()||'Закреплено'],['Режим',s.upscaler_mode?'Производительность':'Закреплён'],['Дальность',s.draw_scale],['Пешеходы',s.crowd_density],['Транспорт',s.traffic_density],['Текстуры',s.texture_detail==='2 levels down'?'−2 уровня':'−1 уровень'],['Генерация кадров',s.frame_generation?'Выкл.':'Закреплена']].map(([k,v])=>'<div class="ne-row">'+k+'<b>'+esc(v)+'</b></div>').join('')}</div>
       <p>${low?'Также отключаются размытие в движении и глубина резкости. ':''}Изображение станет мягче. Разрешение и лимит кадров сохранятся.</p>`
      get('level').onchange=()=>{low=get('level').value==='Ultra Low';show()}
    }else{
      area.innerHTML=`<h2>Панель F9</h2><div id="ne-map" aria-label="Расположение панели на экране">
       <button id="ne-marker" type="button" aria-label="Панель FPS. Перетаскивай мышью или двигай стрелками">60 FPS</button></div>
       <div id="ne-positions"></div><div class="ne-row"><span id="ne-coords"></span><button id="ne-reset" type="button">Вернуть F10</button></div>
       <small>Перетащи счётчик или выбери точку. Стрелки сдвигают на 1%, Shift со стрелками на 10%. Своя позиция заменяет угол F10 со следующего запуска.</small>
       <div class="ne-card" id="ne-preview"></div>
       <label>Показывать при запуске<input id="ne-enabled" type="checkbox" ${enabled?'checked':''}></label>
       <label>Расширенная панель<select id="ne-order"><option>График сверху</option><option ${hidden.has('resources_first')?'selected':''}>График под нагрузкой ПК</option></select></label>
       <div class="ne-metrics">${metrics.map(([id,label])=>`<label><input type="checkbox" data-metric="${id}" ${hidden.has(id)?'':'checked'}>${label}</label>`).join('')}</div>
       <label>Непрозрачность <output id="ne-percent"></output><input id="ne-opacity" type="range" min="40" max="100" step="5" value="${opacity||80}"></label>
       <button id="ne-default" type="button">Непрозрачность из F10 и все показатели</button>
       <label>Размер<select id="ne-scale">${scales.map(v=>'<option '+(scale===v?'selected':'')+'>'+v+'</option>').join('')}</select></label>
       <label>Предупреждения<select id="ne-alert">${alerts.map((v,i)=>'<option value="'+v+'" '+(alert===v?'selected':'')+'>'+['Авто','Всегда','Выкл.'][i]+'</option>').join('')}</select></label>
       <label>Скрыть индикатор шейдеров<input id="ne-hide" type="checkbox" ${hide?'checked':''}></label>
       <small>Пример размера. F9 переключает компактный вид, подробный график и скрытие.</small>`
      const map=get('map'), marker=get('marker')
      const corners=['Слева вверху','Справа вверху','Слева внизу','Справа внизу'].map((title,i)=>{
        const b=document.createElement('button')
        b.type='button'; b.title=title; b.setAttribute('aria-label',title)
        b.textContent=['↖','↗','↙','↘'][i]
        b.onclick=()=>move((i%2)*100,i<2?0:100)
        get('positions').append(b)
        return b
      })
      function place(){
        corners.forEach((b,i)=>b.setAttribute('aria-pressed',String(!!position && x===(i%2)*100 && y===(i<2?0:100))))
        marker.style.left=x+'%'
        marker.style.top=y+'%'
        marker.style.transform='translate(-'+x+'%, -'+y+'%)'
        get('coords').textContent=position?'X '+x+'%   ·   Y '+y+'%':'Угол из F10'
        get('reset').disabled=!position
      }
      function move(nx:number,ny:number){
        x=Math.max(0,Math.min(100,Math.round(nx)))
        y=Math.max(0,Math.min(100,Math.round(ny)))
        position=x+','+y
        place()
      }
      let pointer=-1, dx=0, dy=0
      const drag=(event:PointerEvent)=>{
        if(pointer!==event.pointerId)return
        const rect=map.getBoundingClientRect(), tag=marker.getBoundingClientRect()
        move((event.clientX-rect.left-dx)*100/Math.max(1,rect.width-tag.width),
             (event.clientY-rect.top-dy)*100/Math.max(1,rect.height-tag.height))
      }
      map.onpointerdown=e=>{
        if(e.button!==0 || !e.isPrimary || pointer!==-1)return
        e.preventDefault()
        marker.focus({preventScroll:true})
        const r=marker.getBoundingClientRect()
        dx=e.target===marker?e.clientX-r.left:r.width/2
        dy=e.target===marker?e.clientY-r.top:r.height/2
        pointer=e.pointerId
        map.setPointerCapture(pointer)
        drag(e)
      }
      map.onpointermove=drag
      map.onpointerup=e=>{if(pointer===e.pointerId){drag(e);pointer=-1}}
      map.onpointercancel=map.onlostpointercapture=()=>{pointer=-1}
      marker.onkeydown=e=>{
        const dir:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
        const d=dir[e.key]
        if(!d)return
        e.preventDefault()
        const step=e.shiftKey?10:1
        move(x+step*d[0],y+step*d[1])
      }
      get('reset').onclick=()=>{position='';x=y=0;place()}
      const preview=()=>{
        enabled=box.querySelector<HTMLInputElement>('#ne-enabled')!.checked
        hide=box.querySelector<HTMLInputElement>('#ne-hide')!.checked
        scale=get('scale').value;alert=get('alert').value
        marker.style.fontSize=Math.max(10,parseInt(scale)*.12)+'px'
        marker.style.opacity=enabled?'1':'.55'
        place()
        get('percent').textContent=opacity?opacity+'%':'Из F10'
        get('preview').style.opacity=enabled?String((opacity||80)/100):'1'
        get('preview').innerHTML=enabled?'<div style="font-size:'+parseInt(scale)*.16+'px"><b>NESEED</b>　60 FPS　16,7 мс</div><small>Демонстрационные данные</small>':'Панель выключена'
        const tags=metrics.filter(([k])=>!hidden.has(k)).map(([,name])=>name)
        if(enabled && tags.length){
          const line=document.createElement('p');line.textContent=tags.join(' · ');get('preview').append(line)
        }
      }
      const order=area.querySelector<HTMLSelectElement>('#ne-order')!
      order.onchange=()=>{if(order.selectedIndex)hidden.add('resources_first');else hidden.delete('resources_first')}
      const checks=Array.from(area.querySelectorAll<HTMLInputElement>('[data-metric]'))
      for(const c of checks)c.onchange=()=>{
        if(c.checked)hidden.delete(c.dataset.metric!)
        else hidden.add(c.dataset.metric!)
        preview()
      }
      get('opacity').oninput=()=>{opacity=Number(get('opacity').value);preview()}
      get('default').onclick=()=>{
        hidden.clear();order.selectedIndex=0;opacity=0;get('opacity').value='80'
        checks.forEach(c=>c.checked=true);preview()
      }
      for(const id of ['enabled','hide','scale','alert'])get(id).onchange=preview
      preview()
    }
  }
  tabs.forEach((b,i)=>b.onclick=()=>{page=i;show()})
  get('save').onclick=()=>{
    if(page>=3 || !valid() || !page || (page===1&&!state.hardware?.gpu))return
    const edit:GraphicsPreset=page===1?boost(low):{launch:{panelAnchor:position,panelAlpha:opacity,panelHidden:Array.from(hidden).join(','),perfOverlay:enabled,hidePipelineBanner:hide},settings:{panel_scale:scale,perf_alerts:alert}}
    clearTrimUndo()
    applyWithUndo(edit,page===1?'Neseed Boost':'Neseed Studio')
    box.close()
  }
  get('undo').onclick=()=>{if(valid()){undoGraphicsPreset();box.close()}}
  get('close').onclick=()=>box.close()
  box.onclose=()=>{window.clearInterval(timer);box.remove()}
  show()
  box.showModal()
}
