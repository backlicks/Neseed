import { state } from './state'
import { applyThemeToDocument,resolveEffectiveTokens,THEME_TOKENS } from './palette'
import { saveConfig } from './persistence'
import type { Theme } from './types'
import { esc } from './ui'
import './looks.css'

const key='neseed.looks.1'
type Look={name:string,colors:Record<string,string>}
const hex=(c:unknown):c is string=>typeof c==='string' && /^#[0-9a-f]{6}$/i.test(c)
function lightness(c:string){
  const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
}
function ink(c:string){return lightness(c)>.179?'#000000':'#ffffff'}
function blend(a:string,b:string,f:number){
  return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('')
}
function create(bg:string,accent:string){
  const fg=ink(bg)
  return {bg,accent,fg,'accent-fg':ink(accent),'bg-elevated':blend(bg,accent,.085),surface:blend(bg,accent,.17),
    'surface-hover':blend(bg,accent,.26),border:blend(bg,fg,.16),'border-strong':blend(bg,fg,.34),
    'fg-muted':blend(bg,fg,.78),'fg-subtle':blend(bg,fg,.62),ok:fg==='#ffffff'?'#65e2bd':'#006845',
    warn:fg==='#ffffff'?'#ffcd76':'#774500',danger:fg==='#ffffff'?'#ff839c':'#a10d33'}
}
function read():Look[]{
  try{
    const rows=JSON.parse(localStorage.getItem(key)||'[]')
    if(Array.isArray(rows))return rows.filter(r=>typeof r?.name==='string' && r.name.length<=30 && THEME_TOKENS.every(t=>hex(r.colors?.[t.key]))).slice(0,20)
  }catch{}
  return []
}
export function looks(area:HTMLElement){
  const presets:Look[]=[{name:'Полночь',colors:create('#040813','#266eff')},{name:'Лёд',colors:create('#06131a','#50dfff')},{name:'Ультрафиолет',colors:create('#100c20','#9666ff')}]
  let saved=read()
  let colors=resolveEffectiveTokens(state.config.theme)
  area.innerHTML=`<h2>Оформление</h2><div id="looks-demo"><small>NESEED　 /　 ПРЕДПРОСМОТР</small><div class="ne-row"><b>Grand Theft Auto VI</b><span>▶　Играть</span></div></div>
    <div id="looks-list"></div>
    <label>Фон<input type="color" id="looks-bg"></label><label>Акцент<input type="color" id="looks-accent"></label>
    <label>Название<input id="looks-name" maxlength="30" placeholder="Моя тема"></label>
    <div class="ne-row"><button id="looks-store">Сохранить копию</button><button id="looks-apply">Применить тему</button></div>
    <p role="status" id="looks-status"></p><small>Копии доступны на этом компьютере. Цвета панели F9 обновятся при следующем запуске игры.</small>`
  const get=(id:string)=>area.querySelector<HTMLInputElement>('#looks-'+id)!
  wallpaper(area)
  const status=get('status')
  const preview=()=>{
    get('bg').value=colors.bg;get('accent').value=colors.accent
    const demo=get('demo')
    demo.style.background=colors.bg;demo.style.color=colors.fg
    const play=demo.querySelector('span')!
    play.style.background=colors.accent;play.style.color=colors['accent-fg']
  }
  function persist(rows:Look[]){
    try{localStorage.setItem(key,JSON.stringify(rows));saved=rows;list();return true}
    catch{status.textContent='Не удалось сохранить тему на устройстве.';return false}
  }
  function list(){
    get('list').innerHTML=[...presets,...saved].map((r,i)=>`<div class="ne-swatch"><button data-look="${i}"><i style="background:${r.colors.accent}"></i>${esc(r.name)}</button>${i>=presets.length?'<button data-remove="'+i+'" aria-label="Удалить копию">×</button>':''}</div>`).join('')
    get('list').querySelectorAll<HTMLButtonElement>('[data-look]').forEach((el,i)=>el.onclick=()=>{
      colors={...[...presets,...saved][i].colors};preview();status.textContent='Выбрана тема «'+el.textContent+'».'
    })
    get('list').querySelectorAll<HTMLButtonElement>('[data-remove]').forEach((el,i)=>el.onclick=()=>{
      if(el.textContent==='×'){el.textContent='Удалить?';return}
      if(persist(saved.filter((_,j)=>i!==j)))status.textContent='Копия удалена.'
    })
  }
  get('bg').oninput=get('accent').oninput=()=>{colors=create(get('bg').value,get('accent').value);preview()}
  get('store').onclick=()=>{
    const name=get('name').value.trim()
    if(!name||[...saved,...presets].some(r=>r.name.toLowerCase()===name.toLowerCase())){status.textContent='Введи новое название.';return}
    if(saved.length>=20){status.textContent='Уже есть 20 тем. Удали ненужную копию.';return}
    if(persist([...saved,{name,colors:{...colors}}])){status.textContent='Копия сохранена.';get('name').value=''}
  }
  get('apply').onclick=async()=>{
    const previous=state.config.theme
    const next:Theme={preset:'ember',colors:{...colors}}
    state.config.theme=next
    applyThemeToDocument(next)
    get('apply').disabled=true
    try{await saveConfig();status.textContent='Тема применена.'}
    catch{if(state.config.theme===next){state.config.theme=previous;applyThemeToDocument(previous)}status.textContent='Ошибка сохранения темы.'}
    finally{const b=get('apply');if(b)b.disabled=false}
  }
  list();preview()
}

function paintWallpaper(){
  try{
    const root=document.documentElement
    const pic=localStorage.getItem('ns.picture')||''
    const mode=localStorage.getItem('ns.wall')||'plain'
    root.dataset.wall=mode==='photo'&&!pic?'plain':mode
    root.style.setProperty('--ns-photo',/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(pic)?'url("'+pic+'")':'none')
  }catch{}
}
if(typeof document!=='undefined')paintWallpaper()
function wallpaper(area:HTMLElement){
  area.insertAdjacentHTML('beforeend',`<h2>Обои</h2><label>Стиль<select id="ns-wall"><option value="plain">Обычный</option><option value="live">Северное сияние</option><option value="photo">Мой фон</option></select></label>
    <label>Локальное фото<input type="file" accept="image/jpeg,image/png,image/webp" id="ns-image"></label><button id="ns-remove">Удалить фон</button><small id="ns-result" role="status"></small>`)
  const select=area.querySelector<HTMLSelectElement>('#ns-wall')!
  const info=area.querySelector<HTMLElement>('#ns-result')!
  select.value=document.documentElement.dataset.wall||'plain'
  const save=(mode:string)=>{
    try{
      if(mode==='photo'&&!localStorage.getItem('ns.picture')){info.textContent='Выбери фото ниже.';return}
      localStorage.setItem('ns.wall',mode);paintWallpaper();select.value=mode;info.textContent='Сохранено на этом ПК.'
    }catch{info.textContent='Хранилище недоступно.'}
  }
  select.onchange=()=>save(select.value)
  const input=area.querySelector<HTMLInputElement>('#ns-image')!
  input.onchange=async()=>{
    const file=input.files?.[0]
    if(!file)return
    if(file.size>12*1024*1024||!['image/jpeg','image/webp','image/png'].includes(file.type)){info.textContent='Выбери JPEG, PNG или WebP до 12 МБ.';return}
    try{
      const image=await createImageBitmap(file)
      const canvas=document.createElement('canvas'),ratio=Math.min(1,1600/image.width,1000/image.height)
      canvas.width=Math.max(1,image.width*ratio);canvas.height=Math.max(1,image.height*ratio)
      canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close()
      if(!input.isConnected||file!==input.files?.[0])return
      localStorage.setItem('ns.picture',canvas.toDataURL('image/jpeg',.78));save('photo')
    }catch{info.textContent='Не удалось сохранить фото. Попробуй файл поменьше.'}
  }
  area.querySelector<HTMLButtonElement>('#ns-remove')!.onclick=()=>{input.value='';localStorage.removeItem('ns.picture');save('plain')}
}
