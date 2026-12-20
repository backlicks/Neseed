import { invoke } from '@tauri-apps/api/core'
import { state } from './state'
import { settingValue } from './render'
import { applyWithUndo, presetOverrides } from './graphics-presets'
import { clearTrimUndo } from './vram-fit'
import { encodeProfile, decodeProfile } from './share'

export function nextTools(area:HTMLElement,valid:()=>boolean,close:()=>void){
  const fps=state.config.launch.smartFps || 0
  area.innerHTML=`<h2>Smart Boost</h2>
  <div class="ne-card">При устойчивой просадке FPS дальность прорисовки уменьшается шагами по 10 п. п. до 30%. При восстановлении FPS возвращается к исходной. Профиль графики сохраняется. Выбери цель не выше лимита FPS.
  <label>Цель <select id="smart-goal">${[0,30,40,60,90,120].map(v=>'<option value="'+v+'" '+(v===fps?'selected':'')+'>'+(v?v+' FPS':'Выкл.')+'</option>').join('')}</select><button id="goal-save">На следующий запуск</button></label></div>
  <h2>Profiles</h2><p>Передай другу код детализации, плотности и эффектов. Импорт изменит текущий профиль. Отмена доступна во вкладке Boost.</p>
  <textarea aria-label="Код графики" rows="3" spellcheck="false" maxlength="1030"></textarea>
  <div class="ne-row"><button id="copy-code">Копировать мой код</button><button id="review-code">Проверить код</button></div>
  <div id="preview-code"></div><button hidden id="use-code">Применить изменения</button>
  <p role="status" id="code-status"></p>
  <h2>Replay · Windows Game Bar</h2><div class="ne-card">Включи фоновую запись в Windows и выбери 30 секунд. В игре нажми <b>Win + Alt + G</b> для сохранения момента. Галерея открывается через Win + G. Запись может снизить FPS и захватить звук.
  <p><button id="replay-settings">Открыть параметры записи</button></p><span id="replay-error"></span></div>`
  const button=(id:string)=>area.querySelector<HTMLButtonElement>('#'+id)!
  const field=area.querySelector('textarea')!
  const note=button('code-status'),preview=button('preview-code'),use=button('use-code')
  const ready=()=>valid()&&!state.editingProfile
  button('goal-save').disabled=button('copy-code').disabled=button('review-code').disabled=!ready()
  button('goal-save').onclick=()=>{
    if(!ready())return
    const smartFps=Number(area.querySelector('select')!.value)
    if(smartFps!==fps)applyWithUndo({launch:{smartFps},settings:{}},'Smart Boost')
    close()
  }
  function reset(){preview.replaceChildren();note.textContent='';use.hidden=true}
  field.oninput=reset
  button('copy-code').onclick=async()=>{
    if(!ready())return
    reset()
    try{
      field.value=encodeProfile(state.definitions,k=>settingValue(k,'saved'))
      decodeProfile(field.value,state.definitions)
      field.select()
      await navigator.clipboard.writeText(field.value)
      note.textContent='Код скопирован.'
    }catch{note.textContent='Не удалось скопировать автоматически. Выдели код и нажми Ctrl+C.'}
  }
  button('review-code').onclick=()=>{
    reset()
    if(!ready())return
    try{
      const code=field.value.trim(), pins:readonly string[]=presetOverrides()
      const settings=decodeProfile(code,state.definitions)
      for(const [key,value] of Object.entries(settings)){
        const before=settingValue(key,'saved')
        if(before===value||pins.includes(key)){delete settings[key];continue}
        const line=document.createElement('p')
        line.textContent=(state.definitions.get(key)?.label||key)+'   '+before+' → '+value
        preview.append(line)
      }
      use.hidden=!Object.keys(settings).length
      note.textContent=use.hidden?'Нет изменений. Закреплённые настройки пропущены.':'Проверь изменения перед применением.'
      use.onclick=()=>{
        if(!ready()||field.value.trim()!==code||use.hidden)return
        clearTrimUndo()
        applyWithUndo({launch:{},settings},'Neseed Profiles')
        close()
      }
    }catch{note.textContent='Код повреждён или несовместим с этой версией.'}
  }
  button('replay-settings').onclick=async()=>{
    try{await invoke('neseed_replay_settings')}
    catch{button('replay-error').textContent='Открой Параметры Windows → Игры → Записи.'}
  }
}
