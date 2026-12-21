import { currentFit } from './vram-fit'
import { invoke } from '@tauri-apps/api/core'
import { backupSaves,currentSaves,listSaveBackups } from './api/saves'
import { state } from './state'
import { esc } from './ui'
import { sessions, comparison, elapsed, crashHint } from './smart'

const key='neseed.dailyBackup'
let verdict='',checking=false
function enabled(){try{return localStorage.getItem(key)==='yes'}catch{return false}}
export function due(slots:number,newest:number|null,backups:{created:number}[],now:number){
  if(slots<1)return false
  const latest=Math.max(0,...backups.map(b=>b.created))
  return !latest || (now-latest>=86400 && (newest===null || newest>latest))
}
export async function protectProgress(dir:string){
  if(guardEnabled() && state.settingsLoaded && state.hardware?.vramBytes){
    const fit=currentFit()
    if(fit.verdict==='over'){
      const box=document.createElement('dialog')
      box.id='ne-tools'
      box.innerHTML='<form method="dialog"><h2>VRAM Guard</h2><p>Оценка '+fit.estimated_gb.toFixed(1)+' ГБ превышает бюджет '+fit.budget_gb.toFixed(1)+' ГБ. Можно снизить расход через ⚡ → Оптимизация → VRAM Guard.</p><button value="stop" autofocus>Назад</button> <button value="play">Всё равно запустить</button></form>'
      document.body.append(box)
      const ok=await new Promise<boolean>(resolve=>{box.onclose=()=>resolve(box.returnValue==='play');box.showModal()})
      box.remove()
      if(!ok)throw new Error('Запуск отменён. Измени настройки видеопамяти.')
    }
  }
  if(!enabled())return
  try{
    const saves=await currentSaves(dir)
    if(!saves.slots)return
    if(due(saves.slots,saves.newest,await listSaveBackups(dir),Date.now()/1000)) await backupSaves(dir)
  }catch{
    throw new Error('Не удалось создать резервную копию. Проверь папку сохранений и свободное место или отключи автокопирование в разделе «Система».')
  }
}
function coreText(){return checking?'Идёт проверка…':verdict || 'Сравнить файл ядра из комплекта Neseed с контрольной суммой сборки.'}
function guardEnabled(){try{return localStorage.getItem('ns.guard')==='1'}catch{return false}}
export function safetyPanel(){
 const problems=state.setupChecks.filter(c=>c.status==='bad'||c.status==='warn')
 const damaged=state.packages.filter(p=>p.mismatched.length)
 const recent=sessions().slice(0,10)
 const locked=state.starting||state.process?.active||state.updateInstalling||state.setupBusy||state.runtimeBusy
 const disabled=locked?' disabled':''
 return `<section class="ne-health">
 <div><h3>Диагностика</h3><p>${state.setupLoading?'Проверяем ПК':!state.setupChecks.length?'Нет результатов проверки ПК':'Замечаний по ПК — '+problems.length}. ${state.runtimesChecked?'Компонентов с несовпадением файлов — '+damaged.length:'Компоненты ещё не проверены'}</p>
 <p data-health-result role="status">${esc(coreText())}</p>
 <button type="button" class="btn sm" data-health-check${checking?' disabled':''}>Проверить ядро</button>
 <button type="button" class="btn sm" data-action="refresh-runtimes"${!state.config.paths.larpExe||state.runtimeLoading||state.runtimeAuto?.active?' disabled':disabled}>Проверить компоненты</button></div>
 <div><h3>Защита прогресса</h3>
 <label><input type="checkbox" data-health-backup ${enabled()?'checked':''}${disabled}> Копировать перед игрой</label>
 <p>Если прогресс изменился, создаём копию перед запуском. Не чаще раза в сутки. При ошибке запуск остановится. Копии сверх десяти старше суток могут удаляться.</p>
 <button type="button" class="btn sm" data-action="saves-backup" data-destination="${esc(state.config.paths.dataDir)}"${disabled}>Создать копию</button>
 <button type="button" class="btn sm" data-tab="Saves"${disabled}>Восстановление</button>
 ${state.boot?.platform?.updateMode==='manual'?'':'<button type="button" class="btn sm" data-action="previous-versions"'+disabled+'>Откат версии</button>'}</div>
 <div><h3>OneDrive</h3><p>Разовая копия всех сохранений в личную папку OneDrive → Neseed. Для переноса на другой ПК импортируй папку saves через «Сохранения». Синхронизацию выполняет OneDrive.</p>
 <button type="button" class="btn sm" data-ns-cloud${disabled}>Копировать в OneDrive</button><p role="status" data-cloud-note></p></div>
 <div><h3>Помощник</h3><label><input type="checkbox" data-guard ${guardEnabled()?'checked':''}> VRAM Guard · предупреждать до запуска</label><p>${esc(crashHint()||'Нет отчёта о сбое последнего запуска.')}</p>
 <p>Драйвер · ${esc(state.hardware?.driverVersion||'версия неизвестна')}</p>
 <button type="button" class="btn sm" data-ns-driver>Проверить драйверы в Windows Update</button>
 ${damaged.map(pkg=>'<button type="button" class="btn sm" data-runtime="'+esc(pkg.id)+'" data-unavailable="'+(!state.config.paths.larpExe||state.runtimeLoading)+'"'+disabled+'>Восстановить '+esc(pkg.title)+'</button>').join('')}</div>
 <details><summary>Stats · ${Math.floor(elapsed()/60)} ч ${Math.floor(elapsed()%60)} мин с запуска игры суммарно</summary><p>${esc(comparison(recent)||'Для сравнения нужны два запуска на одной видеокарте с тремя замерами каждый.')}</p></details>
 <details><summary>История производительности · ${recent.length} из 10</summary>
 ${recent.length?recent.map(r=>'<p>'+esc(new Date(r.date).toLocaleString('ru-RU'))+' · '+esc(r.profile)+' · '+esc(r.gpu)+' · медиана '+r.median.toFixed(1)+' FPS · '+r.count+' отч.</p>').join(''):'После завершения игры здесь появятся данные из журнала FPS.'}</details>
 </section>`
}
export function wireSafety(){
 const guard=document.querySelector<HTMLInputElement>('[data-guard]')
 if(guard)guard.onchange=()=>{try{localStorage.setItem('ns.guard',guard.checked?'1':'0')}catch{guard.checked=guardEnabled()}}
 const cloud=document.querySelector<HTMLButtonElement>('[data-ns-cloud]')
 if(cloud)cloud.onclick=async()=>{
   const note=document.querySelector<HTMLElement>('[data-cloud-note]')!
   cloud.disabled=true;note.textContent='Создаём копию…'
   try{const id=await invoke<string>('export_neseed_cloud',{dataDir:state.config.paths.dataDir})
     note.textContent='Копия создана в папке '+id+'. Проверь статус синхронизации в OneDrive.'}
   catch(e){note.textContent=String(e)}
   finally{cloud.disabled=false}
 }
 const driver=document.querySelector<HTMLButtonElement>('[data-ns-driver]')
 if(driver)driver.onclick=()=>{void invoke('neseed_driver_settings').catch(()=>{driver.textContent='Открой Windows Update → Дополнительные параметры → Необязательные обновления'})}
 const toggle=document.querySelector<HTMLInputElement>('[data-health-backup]')
 if(toggle)toggle.onchange=()=>{
   try{localStorage.setItem(key,toggle.checked?'yes':'no')}
   catch{toggle.checked=enabled();toggle.parentElement?.append(' Хранилище недоступно.')}
 }
 const draw=()=>{
   const result=document.querySelector<HTMLElement>('[data-health-result]')
   if(result)result.textContent=coreText()
   const b=document.querySelector<HTMLButtonElement>('[data-health-check]')
   if(b)b.disabled=checking
 }
 const button=document.querySelector<HTMLButtonElement>('[data-health-check]')
 if(button)button.onclick=async()=>{
   if(checking)return
   checking=true;draw()
   try{
     const ok=await invoke<boolean>('check_neseed_core')
     verdict=ok?'Комплектный Neseed-Core.exe совпадает со сборкой по SHA-256.':'Контрольная сумма Neseed-Core.exe отличается. Переустанови комплект Neseed.'
   }catch{verdict='Проверка недоступна. Проверь наличие Neseed-Core.exe рядом с Neseed.exe.'}
   finally{checking=false;draw()}
 }
}
