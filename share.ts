const fields=['draw_scale','crowd_density','traffic_density','texture_detail','motion_blur','depth_of_field','lod_scale','grass_lod','small_cull_threshold']
type Catalog=Map<string,{choices:string[]}>
export function encodeProfile(catalog:Catalog,read:(k:string)=>string){
  const values=fields.map(k=>catalog.has(k)?read(k):null)
  return 'NS1-'+btoa(JSON.stringify(values))
}
export function decodeProfile(code:string,catalog:Catalog){
  if(!/^NS1-[A-Za-z0-9+/]{4,1024}={0,2}$/.test(code))throw Error()
  const values=JSON.parse(atob(code.slice(4)))
  if(!Array.isArray(values)||values.length!==fields.length)throw Error()
  const settings:Record<string,string>={}
  fields.forEach((k,i)=>{
    const value=values[i],def=catalog.get(k)
    if(value===null)return
    if(!def||typeof value!=='string'||(value!=='default'&&!def.choices.includes(value)))throw Error()
    settings[k]=value
  })
  if(!Object.keys(settings).length)throw Error()
  return settings
}
