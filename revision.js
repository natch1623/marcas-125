const $=id=>document.getElementById(id),groups=[...new Set(data.map(x=>x.g))],key='marcas125.critica.v1'
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const blank=()=>({v:1,f:[],c:{},g:''})
let state=blank(),reading=false,filter='all',current=0,lastFile=''
const valid=i=>Number.isInteger(i)&&i>=0&&i<data.length
function check(x){
 if(x?.v!==1||!Array.isArray(x.f)||!x.f.every(valid)||x.f.length>90||typeof x.g!=='string'||x.g.length>2500||!x.c||typeof x.c!=='object'||Array.isArray(x.c))throw Error()
 for(const [i,c] of Object.entries(x.c))if(!valid(+i)||String(+i)!==i||typeof c!=='string'||c.length>1600)throw Error()
 return {v:1,f:[...new Set(x.f)],c:x.c,g:x.g}
}
function persist(){
 if(reading)return
 let msg='Guardado en este navegador'
 try{localStorage.setItem(key,JSON.stringify(state))}catch{msg='No se pudo guardar en el dispositivo. Comparte o descarga antes de salir.'}
 $('save').textContent=$('status').textContent=msg
}
const heart=i=>state.f.includes(i),noted=i=>!!state.c[i]?.trim(),chosen=i=>heart(i)||noted(i)
function paint(i){
 $('heart').className=heart(i)?'chosen':''
 $('heart').textContent=heart(i)?'♥ Favorito':'♡ Marcar'
}
function mark(i){
 if(reading)return
 if(heart(i))state.f=state.f.filter(n=>n!==i);else state.f.push(i)
 persist();paint(i);render()
}
function render(){
 const stats=Object.keys(state.c).filter(n=>noted(+n)).length
 $('fav').textContent='♥ Favoritos ('+state.f.length+')'
 $('notes').textContent='Comentarios ('+stats+')'
 for(const id of ['all','fav','notes','review'])$(id).className=id===filter?'on':''
 const rows=data.map((x,i)=>i).filter(i=>{
 const x=data[i]
 return (filter==='all'||(filter==='fav'?heart(i):filter==='notes'?noted(i):chosen(i)))&&(!$('round').value||$('round').value===x.g)&&norm(x.n+' '+x.tag+' '+x.g).includes(norm($('search').value.trim()))
 })
 $('count').textContent=new Set(rows.map(i=>norm(data[i].n))).size+' nombres · '+rows.length+' variantes · '+(reading?'Copia de lectura':'Pulsa una firma para ampliarla')
 const main=document.querySelector('main');main.replaceChildren()
 for(const g of groups){
 const ids=rows.filter(i=>data[i].g===g);if(!ids.length)continue
 const section=document.createElement('section')
 section.innerHTML='<h2></h2><div></div>';section.firstChild.textContent=g
 for(const i of ids){
 const x=data[i],a=document.createElement('article')
 a.innerHTML='<img tabindex="0" role="button"><footer><span></span><button class="note"></button><button class="star"></button></footer>'
 const img=a.querySelector('img');img.src=x.img;img.alt=x.n;img.style.background=x.bg;img.onclick=()=>show(i);img.onkeydown=e=>{if(e.key==='Enter')show(i)}
 const title=a.querySelector('span');title.textContent=x.n
 const tag=document.createElement('small');tag.textContent=x.tag;title.append(tag)
 const note=a.querySelector('.note');note.textContent=reading?'Ver':noted(i)?'Editar':'Comentar';note.onclick=()=>show(i)
 const star=a.querySelector('.star');star.textContent=heart(i)?'♥':'♡';star.classList.toggle('chosen',heart(i));star.setAttribute('aria-label','Favorito '+x.n);star.setAttribute('aria-pressed',heart(i));star.onclick=()=>mark(i);star.disabled=reading
 if(noted(i)){const p=document.createElement('p');p.textContent=state.c[i];a.append(p)}
 section.lastChild.append(a)
 }
 main.append(section)
 }
 if(!rows.length)main.textContent='Sin propuestas en esta vista. Pulsa Todo para ver el catálogo.'
}
function show(i){
 current=i;const x=data[i],img=$('detail').querySelector('img')
 img.src=x.img;img.alt=x.n;img.style.background=x.bg
 $('title').textContent=x.n+' · '+x.g+' · '+x.tag
 $('svg').href=x.img;$('svg').download=[x.n,x.g,x.tag].filter(Boolean).join(' ')+'.svg'
 $('comment').value=state.c[i]||'';$('comment').readOnly=reading;$('heart').disabled=reading;$('save').textContent=reading?'Solo lectura':'Guardado automático en este dispositivo'
 paint(i);$('detail').showModal()
}
$('comment').oninput=()=>{if(!reading){const c=$('comment').value;if(c.trim())state.c[current]=c;else delete state.c[current];persist()}}
$('detail').onclose=render
$('heart').onclick=()=>mark(current)
$('global').oninput=()=>{if(!reading){state.g=$('global').value;persist()}}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
groups.forEach(g=>$('round').add(new Option(g,g)))
$('search').oninput=$('round').onchange=render
for(const id of ['all','fav','notes','review'])$(id).onclick=()=>{filter=id;$('search').value=$('round').value='';render()}
async function unpack(hash){
 if(hash.length>16000)throw Error()
 let bytes=Uint8Array.from(atob(hash.slice(1).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 if(hash[0]==='z'){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const parts=[];let n=0
 while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1000000){await reader.cancel();throw Error()}parts.push(value)}
 bytes=await new Blob(parts).arrayBuffer()
 }else if(hash[0]!=='u')throw Error()
 return check(JSON.parse(new TextDecoder().decode(bytes)))
}
async function share(){
 if(reading){window.print();return}
 const json=JSON.stringify(state)
 lastFile=json
 $('summary').textContent=state.f.length+' favoritos · '+Object.keys(state.c).length+' comentarios'+(state.g.trim()?' · Con conclusión':'')
 let url=''
 try{
 let bytes=new TextEncoder().encode(json),type='u'
 if(window.CompressionStream){bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());type='z'}
 if(bytes.length<5600)url=location.origin+location.pathname+'#ver='+type+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 }catch{}
 $('link').value=url;$('link').hidden=$('copy').hidden=!url;$('native').hidden=!url||!navigator.share
 $('result').textContent=!url?'Revisión extensa. Descarga el archivo y envíaselo a Ameth para que lo abra al pie de esta página.':url.length>1800?'Para evitar que el mensaje corte el enlace, recomendamos enviar el archivo.':''
 $('send').showModal()
}
$('share').onclick=$('finish').onclick=share
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('link').value);$('result').textContent='Enlace copiado. Pégalo en tu conversación con Ameth.'}catch{$('link').select();$('result').textContent='Selecciona Copiar en el menú del dispositivo.'}}
$('native').onclick=async()=>{try{await navigator.share({title:'Revisión de diseño · Proyecto 125',url:$('link').value})}catch(e){if(e.name!=='AbortError')$('result').textContent='Copia el enlace manualmente.'}}
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lastFile],{type:'application/json'}));a.download='Revision-125.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
function display(x){
 state=x;reading=true;filter='review';$('search').value=$('round').value=''
 document.querySelector('h1').textContent='Revisión de diseño'
 $('mode').textContent='Selección compartida · Solo lectura'
 $('help').textContent='Ves las propuestas favoritas y las comentadas. Esta copia no cambia tu selección personal.'
 $('review').textContent='Selección';$('share').textContent='Imprimir';$('finish').hidden=true
 $('global').value=x.g||'Sin conclusión general.';$('global').readOnly=true
 $('status').textContent='';$('detail').querySelector('.primary').textContent='Cerrar'
 const back=document.createElement('a');back.href=location.pathname;back.textContent='Mi galería';$('mode').parentNode.append(back)
 render()
}
$('file').onchange=async()=>{const file=$('file').files[0];if(!file)return;try{if(file.size>1000000)throw Error();const x=check(JSON.parse(await file.text()));display(x);window.scrollTo(0,0)}catch{alert('Archivo de revisión inválido. Solicita una copia nueva.')}}
async function start(){
 if(location.hash.startsWith('#ver=')){
 try{display(await unpack(location.hash.slice(5)));return}catch{alert('El enlace está incompleto. Pide la revisión como archivo.')}
 }
 try{state=check(JSON.parse(localStorage.getItem(key)))}catch{}
 $('global').value=state.g;render()
}
window.onhashchange=()=>location.reload()
start()
