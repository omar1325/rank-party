import {createRoot} from 'react-dom/client'
const config=(window as any).PARTY
const local=!config.url&&!config.key
async function request(room:string|null,after:number,event?:object){
 if(local){
 const id='rp:'+room
 const log=JSON.parse(localStorage.getItem(id)||'[]')
 if(event){log.push({id:log.length+1,data:event});localStorage.setItem(id,JSON.stringify(log))}
 return new Response(JSON.stringify(log.slice(after,after+25)))
 }
 if(!config.key.startsWith('sb_publishable_')||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.url))throw Error('Check config.js')
 return fetch(new URL('/rest/v1/rpc/party_sync',config.url),{method:'POST',headers:{'Content-Type':'application/json',apikey:config.key},body:JSON.stringify({p_room:room,p_after:after,p_event:event})})
}
import {useEffect,useState,useRef} from 'react'
import {Plus,Users,Pencil,RotateCcw,GripVertical,X,Link2,Layers,ImagePlus,Check} from 'lucide-react'
const colors=['#ff8584','#ffb574','#ffdc68','#9fe1a5','#90caff','#c4abff']
const foods=Array.from('🍕🍔🍟🌮🍣🍜🌭🥨🍩🍪🍿🧁🍉🍓🥑🍦🍫🥐')
function initial(demo:boolean){return {title:demo?'Food Fight':'Untitled list',tiers:'SABCDF'.split(''),items:demo?foods.map((value,i)=>({key:String(i),value,row:'0011122334'[i]||'bank'})):[]}}
type Board=ReturnType<typeof initial>
export default function Page(){
const [b,set]=useState(initial(true)),[status,state]=useState('Connecting'),[modal,show]=useState(''),[pick,select]=useState(''),[copied,copy]=useState(false),[error,warn]=useState('')
const send=useRef((type:string,key='',value='')=>{}),drag=useRef('')
useEffect(()=>{
let url=new URL(location.href),room=url.searchParams.get('room')
if(!room||!/^[a-f0-9-]{36}$/.test(room)){if(localStorage.rankPartyLast?.startsWith(location.origin+location.pathname+"?room=")){location.replace(localStorage.rankPartyLast);return}room='1'+crypto.randomUUID().slice(1);url.searchParams.set('room',room);history.replaceState(null,'',url);localStorage.rankPartyLast=url.href}
let board=initial(!room.startsWith('0')),after=0,alive=true,chain=Promise.resolve()
if(!url.searchParams.has('blank')&&room.startsWith('0')===false)board=initial(true)
set({...board})
function sync(event?:object){chain=chain.then(async()=>{
if(!alive)return
try{
let more=true
while(more){
const r=await request(room,after,event)
if(!r.ok)throw Error()
const list=await r.json();event=undefined;more=list.length===25
for(const m of list){
const {type,key,value}=m.data
if(type==='title')board.title=value.slice(0,60)
if(type==='tier'&&/^[0-5]$/.test(key))board.tiers[+key]=value.slice(0,12)
if(type==='reset')board.items.forEach(i=>i.row='bank')
if(type==='add'&&!board.items.some(i=>i.key===key))board.items.push({key,value,row:'bank'})
if(type==='remove')board.items=board.items.filter(i=>i.key!==key)
if(type==='move'&&/^(bank|[0-5])$/.test(value)){
const item=board.items.find(i=>i.key===key)
if(item)board.items=[...board.items.filter(i=>i!==item),{...item,row:value}]
}
after=m.id}
if(alive&&list.length)set(structuredClone(board))
}
if(alive)state(local?'Local only':'Live')
}catch{if(alive){state('Reconnecting');if(event)warn('Could not confirm your edit. Check the board and try again.')}}})}
send.current=(type,key='',value='')=>sync({type,key,value})
sync();let timer=setInterval(()=>{if(!document.hidden)sync()},local?2000:2500)
return ()=>{alive=false;clearInterval(timer)}
},[])
function action(t:string,k='',v=''){send.current(t,k,v);show('');select('')}
function zone(row:string){return {onDragOver:(e:any)=>e.preventDefault(),onDrop:(e:any)=>{e.preventDefault();if(drag.current)action('move',drag.current,row);drag.current=''}}}
function tiles(row:string){return b.items.filter(i=>i.row===row).map(i=><button key={i.key} className="tile" draggable onDragStart={()=>drag.current=i.key} onDragEnd={()=>drag.current=''} onClick={()=>{select(i.key);show('Move item')}} style={{background:['#fff2d9','#e0f1ff','#ffe2eb','#e4f6db','#eee6ff'][i.key.charCodeAt(0)%5]}}>{i.value.startsWith('data:image/jpeg;base64,')?<img draggable={false} src={i.value} alt="Uploaded item"/>:<span style={{fontSize:i.value.length>3?'14px':undefined}}>{i.value}</span>}</button>)}
const bank=tiles('bank')
const [pasting,setPasting]=useState(false)
useEffect(()=>{
 function paste(e:ClipboardEvent){
  if(modal && modal!=='Add items')return
  const images=Array.from(e.clipboardData?.files??[]).filter(file=>file.type.startsWith('image/'))
  if(!images.length)return
  e.preventDefault()
  warn('')
  setPasting(true)
  upload(images).finally(()=>setPasting(false))
 }
 window.addEventListener('paste',paste)
 return ()=>window.removeEventListener('paste',paste)
},[modal])
async function upload(files:FileList|File[]|null){for(const f of Array.from(files||[])){try{const image=await createImageBitmap(f),c=document.createElement('canvas');c.width=c.height=180;let scale=180/Math.max(image.width,image.height),w=image.width*scale,h=image.height*scale;let ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,180,180);ctx.drawImage(image,(180-w)/2,(180-h)/2,w,h);image.close();action('add',crypto.randomUUID(),c.toDataURL('image/jpeg',.78))}catch{show('');warn('Unable to read that image.')}}}
return <><header><nav><strong style={{whiteSpace:"nowrap"}}><i><Layers/></i>Rank Party</strong><button onClick={()=>show('New list')}><Plus/>New list</button><button className="purple" onClick={()=>{copy(false);show('Invite friends')}}><Users/>Invite friends</button></nav></header>
<main><div className="heading"><h1>{b.title}</h1><button className="plain" aria-label="Edit title" onClick={()=>show('Edit title')}><Pencil/></button><small>{status}</small><button className="plain reset" onClick={()=>show('Reset rankings')}><RotateCcw/>Reset</button></div>
{error&&<button onClick={()=>warn('')}>{error}<X/></button>}
<section><article>{b.tiers.map((t,j)=><div key={j} className="row" {...zone(String(j))}><button className="rank" style={{background:colors[j],fontSize:t.length>2?'16px':undefined}} onClick={()=>{select(String(j));show('Edit tier')}}>{t}</button><div className="lane">{tiles(String(j))}</div></div>)}</article>
<aside {...zone('bank')}><h2>Item bank <b>{bank.length}</b></h2><p>Drag items into tiers or tap to rank.</p><div className="grid">{bank}{!bank.length&&<p>Drop items here to unrank them.</p>}</div><button className="yellow" onClick={()=>show('Add items')}><Plus/>Add items</button><div className="pasteHint" role="status">{pasting?"Reading image…":"Paste images with Ctrl+V or ⌘V"}</div></aside></section></main>
{modal&&<div className="veil" onClick={()=>show('')}><div role="dialog" onClick={e=>e.stopPropagation()}><button className="plain close" onClick={()=>show('')}><X/></button><h2>{modal}</h2>
{modal==='Invite friends'?local?<p>This preview saves on this device. Connect Supabase in config.js to enable sharing.</p>:<><p>Anyone with this room link can view and edit the board.</p><input readOnly value={location.href} onFocus={e=>e.target.select()}/><button className="purple" onClick={async()=>{try{await navigator.clipboard.writeText(location.href);copy(true)}catch{document.querySelector('input')?.select()}}}>{copied?<Check/>:<Link2/>}{copied?'Copied':'Copy link'}</button></>:modal==='Move item'?<><div className="choices">{b.tiers.map((t,j)=><button key={j} style={{background:colors[j]}} onClick={()=>action('move',pick,String(j))}>{t}</button>)}</div><button onClick={()=>action('move',pick,'bank')}>Return to bank</button> <button onClick={()=>action('remove',pick)}>Delete</button></>:modal==='Reset rankings'?<><p>Move all items back to the bank for everyone?</p><button onClick={()=>action('reset')}>Reset rankings</button></>:<form onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('entry')).trim();if(!value)return
if(modal==='New list'){const url=new URL(location.href);url.search='?room=0'+crypto.randomUUID().slice(1)+'&blank=1';request(url.searchParams.get('room'),0,{type:'title',key:'',value}).then(r=>{if(r.ok){localStorage.rankPartyLast=url.href;location.assign(url)}else throw Error()}).catch(()=>{show('');warn('Could not create list. Try again.')});return}
action(modal==='Edit title'?'title':modal==='Edit tier'?'tier':'add',pick||crypto.randomUUID(),value)}}>
{modal==='Add items'&&<><p>Copy an image or screenshot and paste it here with Ctrl+V or ⌘V.</p><label><ImagePlus/>Upload images<input hidden type="file" multiple accept="image/*" onChange={e=>upload(e.target.files)}/></label></>}
<input autoFocus required name="entry" maxLength={modal==='Edit tier'?12:modal==='Add items'?32:60} defaultValue={modal==='Edit title'?b.title:modal==='Edit tier'?b.tiers[+pick]:''} placeholder={modal==='Add items'?'Text or emoji':'Name your list'}/><button className="purple">{modal==='New list'?'Create blank list':modal==='Add items'?'Add item':'Save'}</button></form>}</div></div>}</>}

createRoot(document.getElementById("root")!).render(<Page/>)