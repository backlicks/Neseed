import type {LaunchOptions,Values} from './types'
export const shadowKeys=['directional_shadow_quality','local_shadow_quality','shadow_soft_shadows']
type Catalog=Map<string,{choices:string[]}>
export function qualityPlan(l:LaunchOptions,cap:string,target:string,catalog:Catalog,pinned:boolean){
  const launch:Partial<LaunchOptions>={}
  const settings:Values={}
  if(l.lazyPipelines)launch.lazyPipelines=false
  if(l.prepareMode!=='full')launch.prepareMode='full'
  if(l.gpuCrashDiagnostics)launch.gpuCrashDiagnostics=false
  if(l.subrenderWorkers!==0)launch.subrenderWorkers=0
  if(!l.asyncCompute)launch.asyncCompute=true
  if(!l.autoMinimize)launch.autoMinimize=true
  if(l.smartFps)launch.smartFps=0
  if(!pinned && ['60','120'].includes(target) && (cap==='default'||Number(cap)<Number(target))
    &&catalog.get('frame_rate')?.choices.includes(target))settings.frame_rate=target
  return {launch,settings}
}
export function shadowPlan(catalog:Catalog,read:(key:string)=>string){
  const settings:Values={}
  for(const key of shadowKeys){
    if(catalog.get(key)?.choices.includes('ultra')&&read(key)!=='ultra')settings[key]='ultra'
  }
  return {launch:{},settings}
}
