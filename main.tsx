import {createRoot} from 'react-dom/client'
const config=(window as any).PARTY

const current=new URL(location.href)
const rid=current.searchParams.get('room')
const token=new URLSearchParams(current.hash.slice(1)).get('edit')
const viewer=location.origin+location.pathname+'?room='+rid
async function request(room:string|null,after:number,event?:any){
 const r=await fetch(new URL('/rest/v1/rpc/party_sync',config.url),{method:'POST',headers:{'Content-Type':'application/json',apikey:config.key},body:JSON.stringify({p_room:room,p_after:after,p_event:event?{token,...event}:null})})
 if(!r.ok)throw new Error(r.status===429?'Limit reached. Pause edits and try again later.':r.status===403?'This link cannot edit the room.':'Could not sync. Check your connection.')
 return r
}
let creating=false
async function create(value:string,source:string|null=null,demo=false){
 if(creating)return
 creating=true
 try{
 const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
 const res=await request(null,0,{type:'create',value,source,demo:demo?'yes':'no',token:secret})
 const id=(await res.json())[0].data.room
 if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Could not create a room.')
 const link=location.origin+location.pathname+'?room='+id+'#edit='+secret
 try{localStorage.rankPartyLast=link}catch{}
 if(rid)location.assign(link);else location.replace(link)
 }catch(e){creating=false;throw e}
}
import {useEffect,useState,useRef} from 'react'
import {Plus,Users,Pencil,RotateCcw,GripVertical,X,Link2,Layers,ImagePlus,Check} from 'lucide-react'
const colors=['#ff8584','#ffb574','#ffdc68','#9fe1a5','#90caff','#c4abff']
const foods=Array.from('🍕🍔🍟🌮🍣🍜🌭🥨🍩🍪🍿🧁🍉🍓🥑🍦🍫🥐')
function initial(demo:boolean){return {title:demo?'Food Fight':'Untitled list',tiers:'SABCDF'.split(''),items:demo?foods.map((value,i)=>({key:String(i),value,row:'0011122334'[i]||'bank'})):[]}}
type Board=ReturnType<typeof initial>
type Member={name:string,self:boolean,editor:boolean,editing:boolean}
function nickname(){
 try{const saved=localStorage.getItem('rp.nickname');if(saved)return saved.slice(0,20)}catch{}
 const name=['Kiwi','Mango','Peach','Berry','Lime','Plum','Cherry','Melon'][Math.floor(Math.random()*8)]+' '+Math.floor(100+Math.random()*900)
 return name
}
function Online(){
 const [name,rename]=useState(nickname),[people,update]=useState<Member[]>([]),[form,toggle]=useState(false),[notice,note]=useState('Joining…')
 const [session]=useState(()=>crypto.randomUUID())
 useEffect(()=>{
 if(!rid)return
 let active=true,busy=false,changed=false,last=0
 async function ping(leave=false){
  if(!leave&&(busy||document.hidden))return
  busy=true
  const edit=changed
  changed=false
  try{
   const r=await fetch(new URL('/rest/v1/rpc/party_online',config.url),{method:'POST',headers:{'Content-Type':'application/json',apikey:config.key},body:JSON.stringify({p_room:rid,p_session:session,p_name:name,p_key:token?.length===64?token:null,p_edit:edit,p_leave:leave}),keepalive:leave,signal:leave?undefined:AbortSignal.timeout(10000)})
   if(!r.ok)throw Error()
   if(leave)return
   const roster=await r.json()
   if(active){update(roster);note('');last=Date.now()}
  }catch{if(active&&!leave&&Date.now()-last>15000){update([]);note('Reconnecting…')}}
  finally{busy=false}
 }
 const change=()=>{changed=true;if(Date.now()-last>800)void ping()}
 const visit=()=>{if(!document.hidden)void ping()}
 const leave=()=>{void ping(true)}
 const timer=setInterval(()=>void ping(),5000)
 window.addEventListener('party-edit',change)
 window.addEventListener('pagehide',leave)
 document.addEventListener('visibilitychange',visit)
 void ping()
 return ()=>{active=false;clearInterval(timer);window.removeEventListener('party-edit',change);window.removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',visit)}
 },[name,session])
 return <aside className="online" aria-label="People online">
 <h2><Users size={20}/>Who's online {!notice&&<b>{people.length}</b>}<button className="plain" title="Change your nickname" aria-label="Change your nickname" onClick={()=>toggle(!form)}>{form?<X/>:<Pencil/>}</button></h2>
 {form&&<form onSubmit={e=>{e.preventDefault();const next=String(new FormData(e.currentTarget).get('name')).trim();if(next){try{localStorage.setItem('rp.nickname',next)}catch{}rename(next);toggle(false)}}}><input aria-label="Your nickname" autoFocus name="name" maxLength={20} required defaultValue={name}/><button className="purple">Save</button></form>}
 {notice&&<p>{notice}</p>}
 <div className="people">{people.map((p,i)=><div className="person" key={i}>
 <span style={{background:colors[Array.from(p.name).reduce((a,c)=>a+c.charCodeAt(0),0)%colors.length]}}>{Array.from(p.name)[0]?.toUpperCase()}</span>
 <div title={p.name}><bdi>{p.name}</bdi>{p.self&&' (you)'}</div>
 <em className={p.editing?'active':''}>{p.editing?'Editing…':p.editor?'Editor':'Viewer'}</em></div>)}</div>
 </aside>
}
export default function Page(){
const [b,set]=useState(initial(true)),[status,state]=useState('Connecting'),[modal,show]=useState(''),[pick,select]=useState(''),[copied,copy]=useState(false),[error,warn]=useState('')
const send=useRef((type:string,key='',value='')=>{}),drag=useRef('')

const [editor,allow]=useState(false),[share,role]=useState(false)
const link=share&&editor?viewer+'#edit='+token:viewer
function fail(e:any){show('');warn(e.message);state('Offline')}
useEffect(()=>{
const room=rid
if(!room||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(room)){
 let last=''
 try{last=localStorage.rankPartyLast||''}catch{}
 if(last.startsWith(location.origin+location.pathname+'?room=')&&last!==location.href&&/^[0-9a-f-]{36}$/.test(new URL(last).searchParams.get('room')||'')){location.replace(last);return}
 create('',null,true).catch(fail);return
}
let verified=false,checked=false,busy=0,pause=0
let board=initial(!room.startsWith('0')),after=0,alive=true,chain=Promise.resolve()

set({...board})
function sync(event?:object){if(!event&&(busy||Date.now()<pause))return;busy++;chain=chain.then(async()=>{
if(!alive)return
try{
if(token&&!checked){
 try{await request(room,0,{type:'verify'});verified=true}
 catch(e:any){if(!e.message.includes('cannot edit'))throw e;warn(e.message)}
 checked=true;allow(verified)
}
let more=true
while(more){
const r=await request(room,after,event)
if(!r.ok)throw Error()
const list=await r.json();if(event)window.dispatchEvent(new Event("party-edit"));event=undefined;more=list.length===25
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
if(alive)state(verified?'Live':'View only')
 }catch(e:any){if(alive){state('Reconnecting');pause=Date.now()+10000;warn(e.message)}}finally{busy--}})}
send.current=(type,key='',value='')=>sync({type,key,value})
sync();let timer=setInterval(()=>{if(!document.hidden)sync()},3000)
return ()=>{alive=false;clearInterval(timer)}
},[])
function action(t:string,k='',v=''){if(!editor)return;send.current(t,k,v);show('');select('')}
function zone(row:string){return {onDragOver:(e:any)=>e.preventDefault(),onDrop:(e:any)=>{e.preventDefault();if(drag.current)action('move',drag.current,row);drag.current=''}}}
function tiles(row:string){return b.items.filter(i=>i.row===row).map(i=><button key={i.key} className="tile" disabled={!editor} draggable={editor} onDragStart={()=>drag.current=i.key} onDragEnd={()=>drag.current=''} onClick={()=>{select(i.key);show('Move item')}} style={{background:['#fff2d9','#e0f1ff','#ffe2eb','#e4f6db','#eee6ff'][i.key.charCodeAt(0)%5]}}>{i.value.startsWith('data:image/jpeg;base64,')?<img draggable={false} src={i.value} alt="Uploaded item"/>:<span style={{fontSize:i.value.length>3?'14px':undefined}}>{i.value}</span>}</button>)}
const bank=tiles('bank')
const [pasting,setPasting]=useState(false)
useEffect(()=>{
 function paste(e:ClipboardEvent){
  if((e.target as Element)?.closest?.('.online'))return; if(!editor)return; if(modal && modal!=='Add items')return
  const images=Array.from(e.clipboardData?.files??[]).filter(file=>file.type.startsWith('image/'))
  if(!images.length)return
  e.preventDefault()
  warn('')
  setPasting(true)
  upload(images).finally(()=>setPasting(false))
 }
 window.addEventListener('paste',paste)
 return ()=>window.removeEventListener('paste',paste)
},[modal,editor])
async function upload(files:FileList|File[]|null){for(const f of Array.from(files||[])){try{const image=await createImageBitmap(f),c=document.createElement('canvas');c.width=c.height=180;let scale=180/Math.max(image.width,image.height),w=image.width*scale,h=image.height*scale;let ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,180,180);ctx.drawImage(image,(180-w)/2,(180-h)/2,w,h);image.close();action('add',crypto.randomUUID(),c.toDataURL('image/jpeg',.78))}catch{show('');warn('Unable to read that image.')}}}
return <><header><nav><strong style={{whiteSpace:"nowrap"}}><i><Layers/></i>Rank Party</strong><button onClick={()=>show('New list')}><Plus/>New list</button><button className="purple" onClick={()=>{role(false);copy(false);show('Invite friends')}}><Users/>Invite friends</button></nav></header>
<main className={editor?"editing":"watching"}><div className="heading"><h1>{b.title}</h1><button hidden={!editor} className="plain" aria-label="Edit title" onClick={()=>show('Edit title')}><Pencil/></button><small>{status}</small><button hidden={!editor} className="plain reset" onClick={()=>show('Reset rankings')}><RotateCcw/>Reset</button></div>
{error&&<button onClick={()=>warn('')}>{error}<X/></button>}
<section><article>{b.tiers.map((t,j)=><div key={j} className="row" {...zone(String(j))}><button className="rank" disabled={!editor} style={{background:colors[j],fontSize:t.length>2?'16px':undefined}} onClick={()=>{select(String(j));show('Edit tier')}}>{t}</button><div className="lane">{tiles(String(j))}</div></div>)}</article>
<div className="rail"><Online/><aside {...zone('bank')}><h2>Item bank <b>{bank.length}</b></h2>{editor?<p>Drag items into tiers or tap to rank.</p>:<><p>Ask for an editor link to change this board, or start your own version.</p><button className="yellow fork" disabled={status!=='View only'} onClick={()=>create('',rid).catch(fail)}>Make editable copy</button></>}<div className="grid">{bank}{!bank.length&&<p>Drop items here to unrank them.</p>}</div><button className="yellow" onClick={()=>show('Add items')}><Plus/>Add items</button><div className="pasteHint" role="status">{pasting?"Reading image…":"Paste images with Ctrl+V or ⌘V"}</div></aside></div></section></main>
{modal&&<div className="veil" onClick={()=>show('')}><div role="dialog" onClick={e=>e.stopPropagation()}><button className="plain close" onClick={()=>show('')}><X/></button><h2>{modal}</h2>
{modal==='Invite friends'?<>{editor&&<div className="choices"><button className={!share?'yellow role':''} onClick={()=>{role(false);copy(false)}}>View only</button><button className={share?'yellow role':''} onClick={()=>{role(true);copy(false)}}>Can edit</button></div>}<p>{share?'Anyone with this link can edit. Share only with trusted friends.':'Anyone with this link can view and copy this board.'}</p><input readOnly value={link} onFocus={e=>e.target.select()}/><button className="purple" onClick={async()=>{try{await navigator.clipboard.writeText(link);copy(true)}catch{document.querySelector('input')?.select()}}}>{copied?<Check/>:<Link2/>}{copied?'Copied':'Copy link'}</button></>:modal==='Move item'?<><div className="choices">{b.tiers.map((t,j)=><button key={j} style={{background:colors[j]}} onClick={()=>action('move',pick,String(j))}>{t}</button>)}</div><button onClick={()=>action('move',pick,'bank')}>Return to bank</button> <button onClick={()=>action('remove',pick)}>Delete</button></>:modal==='Reset rankings'?<><p>Move all items back to the bank for everyone?</p><button onClick={()=>action('reset')}>Reset rankings</button></>:<form onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('entry')).trim();if(!value)return
if(modal==='New list'){create(value).catch(fail);return}
action(modal==='Edit title'?'title':modal==='Edit tier'?'tier':'add',pick||crypto.randomUUID(),value)}}>
{modal==='Add items'&&<><p>Copy an image or screenshot and paste it here with Ctrl+V or ⌘V.</p><label><ImagePlus/>Upload images<input hidden type="file" multiple accept="image/*" onChange={e=>upload(e.target.files)}/></label></>}
<input autoFocus required name="entry" maxLength={modal==='Edit tier'?12:modal==='Add items'?32:60} defaultValue={modal==='Edit title'?b.title:modal==='Edit tier'?b.tiers[+pick]:''} placeholder={modal==='Add items'?'Text or emoji':'Name your list'}/><button className="purple">{modal==='New list'?'Create blank list':modal==='Add items'?'Add item':'Save'}</button></form>}</div></div>}</>}

createRoot(document.getElementById("root")!).render(<Page/>)