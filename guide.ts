import { state } from './state'
import { settingCopy } from './pages/settings/copy'
import { settingsSections } from './pages/settings/sections'
import { graphicsPresets, applyGraphicsPreset } from './graphics-presets'
import { profileEditBlocked } from './render'
import { clearTrimUndo } from './vram-fit'
import { esc } from './ui'
import ru from './locales/ru'
import './guide.css'

const values:Record<string,string> = {performance:'производительность',balanced:'баланс',quality:'качество',full:'полные','2 levels down':'−2 уровня','1 level down':'−1 уровень',off:'выкл.'}
const tr = (s:string) => values[s] || (ru as Record<string,string>)[s] || s
const notes:Record<string,string> = {
 motion_blur:'Размывает движущиеся объекты. Выключи для более чёткой картинки в движении.',
 resolution:'Размер выходного изображения. Меньшее разрешение снижает нагрузку на видеокарту.',
 perfOverlay:'Включает панель производительности. F9 меняет её вид. Сравнивай реальный FPS и время кадра на одном маршруте.',
 panel_scale:'Меняет размер панели F9, сохраняя разрешение игры.',
 perf_alerts:'Показывает предупреждения о причинах падения частоты кадров.',
 aimSensitivity:'Определяет, насколько быстро движется прицел при перемещении мыши.',
 invertY:'Меняет местами движение камеры вверх и вниз.',
 wheelWeaponSwitch:'Позволяет листать оружие колёсиком мыши.',
 keybinds:'Открой список действий и выбери действие, чтобы назначить ему клавишу.',
 nativeActions:'Добавляет отдельные клавиши для действий на ПК.',
 dsTriggerStrength:'Регулирует сопротивление адаптивных курков совместимого геймпада.',
 gameLanguage:'Выбирает язык игры из доступных в установленной версии.',
 skipIntro:'Пропускает вступительные ролики при запуске.',
 first_person_fov:'Чем больше угол, тем больше видно по краям при виде от первого лица.',
 language:'Меняет язык меню Neseed. Язык игры выбирается отдельно.',
 uiScale:'Увеличивает или уменьшает текст и кнопки лаунчера.',
 theme:'Выбирает готовое сочетание цветов интерфейса.',
 palette:'Позволяет настроить цвета интерфейса вручную.',
 autoRuntimes:'Автоматически устанавливает необходимые компоненты для запуска.',
 rememberWindowState:'Восстанавливает размер окна лаунчера после перезапуска.',
 larpExe:'Путь к исполняемому файлу игрового ядра. Оставь комплектную версию, если не тестируешь другую сборку.',
 dataDir:'Здесь хранятся сохранения и настройки. Перед сменой папки сделай резервную копию.',
 motion_blur_scale:'Задаёт силу размытия в движении.',
 motion_blur_limit:'Ограничивает максимальное размытие во время резких поворотов.',
 directional_shadow_quality:'Детализация теней от солнца. Снижение облегчает обработку открытых сцен.',
 global_illumination_quality:'Управляет качеством непрямого освещения поверхностей.',
 water_quality:'Детализация воды. Снизь при просадках у побережья.',
 reflection_quality:'Детализация отражений на блестящих поверхностях.',
 mirror_quality:'Качество изображения в зеркалах.',
 particle_quality:'Детализация дыма, искр и других частиц.',
 tree_quality:'Детализация деревьев и листвы.',
 grass_lod:'Определяет, как далеко видна детализированная трава.',
 lod_scale:'Определяет расстояние перехода объектов на упрощённые модели.',
 tex_lod_scale_global:'Меняет дистанцию перехода к менее детальным текстурам.',
 texture_quality:'Повышение детализации поверхностей требует больше видеопамяти.',
 local_shadow_quality:'Детализация теней от локальных источников света, например фонарей.',
 volumetrics_quality:'Качество объёмного света и тумана.',
 mfgUnlocker:'Указывает компонент для дополнительных режимов генерации кадров. Оставь по умолчанию, если он не требуется.',
 shaderReplace:'Использует заменённые шейдеры. При ошибках изображения верни стандартные.',
}
const labels:Record<string,string> = {dsTriggerStrength:'Сила курков',palette:'Редактор палитры',autoRuntimes:'Автоустановка компонентов',motion_blur_limit:'Предел размытия'}
const topics = [
 ['Первый запуск','Выбери папку игры и проверь компоненты в разделе «Система». После подготовки нажми «Играть». Первое построение шейдеров может занять время.'],
 ['Профили и настройки','Выбери профиль, затем режим графики. Изменения сохраняются автоматически. После выбора режима можно нажать «Отменить» в графике.'],
 ['Сохранения','Здесь можно выбрать сохранение и управлять копиями. Перед восстановлением сохрани текущий прогресс отдельно.'],
 ['Моды','Здесь управляют дополнениями. Проверяй их по одному, чтобы найти источник сбоя.'],
 ['Система','Проверь пути, компоненты и сообщения диагностики, если игра не запускается.'],
 ['Играть и обновляться','«Играть» запускает игру с текущим профилем. Перед установкой обновления закрой игру.'],
 ['F9 и F10','F9 меняет вид счётчика. F10 открывает настройки в игре. Если время кадра скачет, попробуй снизить дальность и качество текстур.'],
]
export function catalogue(){
 const rows = topics.map(([title,body])=>({section:'Начало',title,body,key:''}))
 const seen = new Set<string>()
 for(const s of settingsSections(state.definitions.values())){
  for(const key of s.keys){
   if(seen.has(key)) continue
   seen.add(key)
   const c=settingCopy[key], d=state.definitions.get(key)
   const title=labels[key] || tr(c?.label || d?.label || key)
   const body=notes[key] || tr(c?.description || d?.description || '')
   if(body) rows.push({section:tr(s.label),title,body,key})
  }
 }
 for(const d of state.definitions.values()) if(!seen.has(d.key) && d.description)
   rows.push({section:'Другие',title:tr(d.label),body:tr(d.description),key:d.key})
 return rows
}
export function suggested(gpu:string,bytes:number){
 if(/\bGTX\s*1660\s*Ti\b/i.test(gpu)) return 'max-fps'
 if(!gpu || !Number.isFinite(bytes) || bytes<=0 || !/\b(RTX|Radeon|Arc)\b/i.test(gpu)) return ''
 if(/\bRTX\s*4070\b.*Laptop/i.test(gpu)) return 'performance'
 return bytes<=6*2**30?'max-fps':bytes<=8*2**30?'performance':'balanced'
}
const flag='neseed.guide.v1'
export function installGuide(){
 const box=document.createElement('dialog')
 box.id='ns-help'
 box.setAttribute('aria-labelledby','ns-heading')
 document.body.append(box)
 const remember=(v:string)=>{try{localStorage.setItem(flag,v)}catch{}}
 const close=()=>box.close()
 box.oncancel=()=>remember('skip')
 const btn=(id:string,label:string,primary=false)=>`<button type="button" id="ns-${id}" class="${primary?'bright':''}">${label}</button>`
 const bind=(id:string,fn:()=>void)=>{box.querySelector<HTMLButtonElement>('#ns-'+id)!.onclick=fn}
 function draw(intro=false){
  box.innerHTML=`<header><img src="/brand/neseed.png" width="32" height="32" alt="">Neseed <small>ПОМОЩЬ</small>${btn('exit','Закрыть')}</header>
   <h2 id="ns-heading">${intro?'Нужна ли инструкция?':'Настройки и функции'}</h2>
   <section id="ns-gpu"></section>
   ${intro?'<p>Узнай, за что отвечает каждая настройка. Справочник всегда доступен по кнопке «?» в верхней панели.</p><footer>'+btn('yes','Нужна',true)+btn('no','Не нужна')+'</footer>':'<input type="search" aria-label="Поиск по инструкции" placeholder="Поиск по всем разделам · например, текстуры или FPS"><nav></nav><article></article>'}`
  bind('exit',()=>{remember('skip');close()})
  let last=''
  function refresh(){
   const gpu=state.hardware?.gpu || '', bytes=state.hardware?.vramBytes || 0
   const id=suggested(gpu,bytes)
   const ready=state.settingsLoaded && !profileEditBlocked() && !state.firstRunPending
   const token=JSON.stringify([gpu,bytes,state.hardwarePending,ready,state.config.activeProfile])
   if(token===last)return
   last=token
   const card=box.querySelector('section')!
   const preset=!state.hardwarePending && id && graphicsPresets().find(p=>p.id===id)
   card.innerHTML='<strong>'+esc(gpu || (state.hardwarePending?'Определяем видеокарту…':'Видеокарта не определена'))+(bytes?' · '+(bytes/2**30).toFixed(1)+' ГБ':'')+'</strong>'
   if(!preset){
    if(!state.hardwarePending)card.innerHTML+='<p>Недостаточно данных для подбора. Проверь видеокарту в разделе «Система».</p>'
    return
   }
   const v=preset.settings
   const desc=[v.upscaler?.toUpperCase(),v.upscaler_mode && tr(v.upscaler_mode), 'текстуры '+tr(v.texture_detail),'дальность '+v.draw_scale,'люди и машины '+v.crowd_density,v.frame_generation && 'генерация кадров '+tr(v.frame_generation),v.frame_generator?.toUpperCase()].filter(Boolean).join(' · ')
   card.innerHTML+=`<h3>Рекомендуем начать с «${esc(tr(preset.label))}»</h3><p>${esc(desc)}</p><small>Разрешение и лимит FPS сохранятся. ${/1660/i.test(gpu)?'Попробуй Series S, 1600×900 и 30 FPS.':''}</small>`
   if(!ready){card.innerHTML+='<p>Заверши подготовку и открой «?» при закрытой игре, чтобы применить профиль.</p>';return}
   card.innerHTML+=btn('apply','Применить профиль',true)
   bind('apply',()=>{
    if(profileEditBlocked()||state.firstRunPending||!state.settingsLoaded||state.hardwarePending||gpu!==state.hardware?.gpu||bytes!==state.hardware?.vramBytes){refresh();return}
    clearTrimUndo()
    applyGraphicsPreset(id)
    last=JSON.stringify([gpu,bytes,state.hardwarePending,true,state.config.activeProfile])
    card.querySelector('button')!.replaceWith('Профиль выбран. Отмена доступна в разделе «Графика».')
   })
  }
  refresh()
  const timer=setInterval(()=>{if(!box.open || !box.contains(anchor))clearInterval(timer);else refresh()},500)
  const anchor=box.querySelector('header')!
  if(intro){
   bind('yes',()=>{remember('read');draw()})
   bind('no',()=>{remember('skip');close()})
  }else{
   const rows=catalogue(), nav=box.querySelector('nav')!, list=box.querySelector('article')!, input=box.querySelector('input')!
   const tabs=['Все',...new Set(rows.map(r=>r.section))]
   let selected='Начало'
   function filter(){
    const q=input.value.trim().toLowerCase().replace(/([а-яё]{5,})[ыиаяуо]$/u,'$1')
    const matches=rows.filter(r=>(selected==='Все'||selected===r.section)&&[r.title,r.body,r.key].join(' ').toLowerCase().includes(q))
    for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.textContent===selected))
    list.innerHTML=matches.map(r=>`<div><strong>${esc(r.title)}</strong><small>${esc(r.section)}</small><p>${esc(r.body)}</p></div>`).join('')||'<p>Ничего не найдено. Попробуй другое слово.</p>'
    list.scrollTop=0
   }
   for(const name of tabs){
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>{selected=name;input.value='';filter()};nav.append(b)
   }
   input.oninput=()=>{selected='Все';filter()}
   filter()
  }
  if(!box.open)box.showModal()
  box.scrollTop=0
  box.querySelector<HTMLElement>(intro?'#ns-yes':'input')?.focus()
 }
 document.addEventListener('click',e=>{if(e.target instanceof Element && e.target.closest('#ns-open'))draw()})
 function welcome(){
  try{if(localStorage.getItem(flag))return}catch{}
  if(box.open)return
  if(document.getElementById('boot-splash')||document.querySelector('dialog[open]')||state.updateInstalling){setTimeout(welcome,400);return}
  draw(true)
 }
 setTimeout(welcome,300)
}
