import { state } from './state'
import { settingValue,profileEditBlocked } from './render'
import { applyWithUndo,presetHistory,undoGraphicsPreset,type GraphicsPreset } from './graphics-presets'
import { currentFit,clearTrimUndo } from './vram-fit'
import { evaluateConfigFit,trimEdits } from './budget'
import { esc } from './ui'
import { benchmark,chooseTune,stopTest,takeTest } from './benchmark'

function signature(){
  const keys=['frame_rate','frame_generation','frame_generator','upscaler','upscaler_mode','texture_detail','draw_scale','traffic_density','crowd_density','ray_reconstruction','neural_rendering','motion_blur','depth_of_field']
  const l=state.config.launch
  return JSON.stringify([state.hardware?.gpu,state.hardware?.cpu,state.config.activeProfile,state.config.paths?.dataDir,l.smartFps,l.console,l.resolution,l.vsync,...keys.map(k=>settingValue(k))])
}
const labels:Record<string,string>={frame_rate:'Лимит FPS',upscaler:'Масштабирование',upscaler_mode:'Режим',frame_generation:'Генерация кадров',draw_scale:'Дальность',crowd_density:'Пешеходы',traffic_density:'Транспорт',texture_detail:'Текстуры',motion_blur:'Размытие',depth_of_field:'Глубина резкости',lod_scale:'Детализация',ray_reconstruction:'Реконструкция лучей',neural_rendering:'Нейрорендеринг',frame_warp:'Frame Warp',dlssPreset:'Модель DLSS',dlssInt8:'DLSS INT8',console:'Консоль'}
const words:Record<string,string>={off:'Выкл.',performance:'Производительность',balanced:'Баланс',default:'Авто','1 level down':'−1 уровень','2 levels down':'−2 уровня','series-s':'Series S'}
export function optimization(area:HTMLElement,boost:(low:boolean)=>GraphicsPreset,close:()=>void){
  const btn=(id:string)=>area.querySelector<HTMLButtonElement>('#opt-'+id)!
  let mode='auto',goal=30
  area.innerHTML=`<h2>Оптимизация</h2>
   <div class="ne-row"><b>Benchmark</b><button id="opt-test"></button></div>
   <div class="ne-card" id="opt-data" aria-live="polite"></div>
   <label>Режим<select id="opt-mode"><option value="auto">AutoTune</option><option value="potato">Potato Mode</option><option value="low">Ultra Low</option><option value="memory">VRAM Guard</option><option value="laptop">Ноутбук</option></select></label>
   <label id="opt-goalrow">Цель FPS<select id="opt-goal"><option>30</option><option>40</option><option>60</option><option>120</option></select></label>
   <div id="opt-plan"></div><footer><button id="opt-back">Отменить последнее</button><button id="opt-apply">Применить</button></footer>`
  let edit:GraphicsPreset|undefined, fingerprint=''
  function draw(){
    const sig=signature(), b=benchmark(sig), r=b.result
    const playing=state.process?.kind==='play' && state.process.active
    const loaded=state.settingsLoaded && !state.hardwarePending && !state.firstRunPending
    const canEdit=loaded&&!profileEditBlocked()&&!b.running
    const fit=loaded && state.hardware?.vramBytes?currentFit():null
    const fps=r?r.frames*1e6/r.us:0
    btn('test').disabled=!b.running&&(!playing||!loaded)
    btn('test').textContent=b.running?'Остановить':'Начать тест'
    const status=b.running?(b.wait?'Вернись в игру · '+b.wait+' с':'Идёт замер · '+Math.floor(b.seconds)+' / 60 с. Не сворачивай игру.') :
       r?`<b>${fps.toFixed(1)} FPS</b> · ${(r.us/r.frames/1000).toFixed(1)} мс · ${(r.us/1e6).toFixed(1)} с<br>Худший интервал · ${r.min.toFixed(1)} FPS<br><small>${new Date(r.date).toLocaleString('ru-RU')} · ${r.frames} кадров</small>`:
       b.other?'Изменились профиль, оборудование или настройки. Повтори тест.':'Начни поездку, перейди в лаунчер через Alt+Tab и нажми «Начать тест». За 10 секунд вернись в игру и продолжай ехать около минуты.'
    btn('data').innerHTML=status+(b.note?'<p>'+b.note+'</p>':'')+(playing&&!b.running?'<p>Для применения настроек закрой игру.</p>':'')
    btn('goalrow').hidden=mode!=='auto'
    const values={...state.values,...state.pendingSettingWrites}
    const pins=state.config.linux?.pins
    const cap=Number(settingValue('frame_rate'))||0
    let message=''
    edit=undefined
    if(mode==='potato'){
      message="Минимум деталей вдали, без фоновых пешеходов и машин. Влияет на игровой мир."
      if(state.hardware?.gpu){edit=boost(true);Object.assign(edit.settings,{draw_scale:"20%",traffic_density:"0%",crowd_density:"0%"})}
    }else if(mode==='low'){
      message='Для слабых ПК. Меньше людей, машин и деталей вдали. Разрешение сохраняется.'
      if(state.hardware?.gpu)edit=boost(true)
      else message='Дождись определения видеокарты.'
    }else if(mode==='laptop'){
      message='Снижение нагрузки на ноутбуке. Лимит до 30 FPS, без генерации кадров. Настройки питания Windows сохраняются.'
      edit={launch:{},settings:{}}
      if(!pins?.frame_rate)edit.settings.frame_rate=String(cap>0?Math.min(30,cap):30)
      if(!pins?.frame_generation)edit.settings.frame_generation='off'
      for(const [key,max] of [['draw_scale',60],['traffic_density',40],['crowd_density',40]] as const){
        if(!(parseFloat(settingValue(key))<=max))edit.settings[key]=max+'%'
      }
      if(pins?.frame_rate||pins?.frame_generation)message+=' Закреплённые параметры пропущены.'
    }else if(mode==='memory'){
      message=fit?'Поиск настроек, которые уменьшат расход VRAM.':'Нет данных о видеопамяти.'
      if(fit)edit=trimEdits(state.config,values,fit.trim_actions).apply
    }else if(!r)message='AutoTune станет доступен после завершённого замера на этом профиле.'
    else{
      const tier=chooseTune(fps,r.min,goal,cap)
      if(tier==='limited')message='Лимит кадров ниже цели. Измени его в разделе «Экран» и повтори тест.'
      else if(tier==='keep')message='Цель достигнута. Можно оставить текущую графику.'
      else{
        edit=boost(tier==='low')
        message='По замеру выбран '+(tier==='low'?'Ultra Low':'Boost')+'. После применения повтори маршрут для сравнения.'
      }
      if(fit?.verdict==='over' && tier!=='limited'){
        const memory=trimEdits(state.config,values,fit.trim_actions).apply
        if(fit.trim_actions.length){
          edit={launch:{...memory.launch,...edit?.launch},settings:{...memory.settings,...edit?.settings}}
          if(memory.settings.texture_detail==='2 levels down')edit.settings.texture_detail='2 levels down'
          message=(tier==='keep'?'Цель FPS достигнута.':message)+' Добавлена коррекция расхода VRAM.'
        }
      }
    }
    const lines:string[]=[]
    if(edit){
      for(const [k,v] of Object.entries(edit.settings))if(settingValue(k)===v)delete edit.settings[k]
      for(const [k,v] of Object.entries({...edit.launch,...edit.settings})){
        lines.push('<div class="ne-row">'+esc(labels[k]||k)+'<b>'+esc(words[String(v)]||v)+'</b></div>')
      }
      if(!lines.length)message+=' Изменения не требуются.'
    }
    let estimate=''
    if(fit){
      const after=edit?evaluateConfigFit(state.hardware,{...state.config,launch:{...state.config.launch,...edit.launch}},{...values,...edit.settings},state.vramObserved):fit
      estimate='<p>VRAM Guard · оценка '+fit.estimated_gb.toFixed(2)+' → '+after.estimated_gb.toFixed(2)+' ГБ<br>Бюджет · '+fit.budget_gb.toFixed(2)+' ГБ</p>'
      if(mode==='memory'&&after.estimated_gb>=fit.estimated_gb){edit=undefined;lines.length=0;message='Дополнительной экономии по расчёту нет.'}
      if(after.verdict==='over')estimate+='<small>Оценка выше бюджета. Попробуй меньшее разрешение.</small>'
    }
    const html='<p>'+message+'</p>'+estimate+(lines.length?'<div class="ne-card">'+lines.join('')+'</div>':'')
    if(btn('plan').innerHTML!==html)btn('plan').innerHTML=html
    fingerprint=JSON.stringify([sig,mode,goal,edit])
    btn('apply').disabled=!canEdit||!edit||!lines.length
    btn('back').hidden=!presetHistory()?.undo
    btn('back').disabled=!canEdit
  }
  btn('test').onclick=()=>{
    if(benchmark(signature()).running)stopTest()
    else if(state.process?.active&&state.process.kind==='play')takeTest(signature())
    draw()
  }
  btn('mode').onchange=()=>{mode=btn('mode').value;draw()}
  btn('goal').onchange=()=>{goal=Number(btn('goal').value);draw()}
  btn('apply').onclick=()=>{
    const seen=fingerprint
    draw()
    if(!edit||btn('apply').disabled||seen!==fingerprint)return
    clearTrimUndo()
    applyWithUndo(edit,'Neseed · '+btn('mode').querySelector('option:checked')?.textContent)
    close()
  }
  btn('back').onclick=()=>{draw();if(!btn('back').disabled){undoGraphicsPreset();close()}}
  draw()
  return window.setInterval(draw,1000)
}
