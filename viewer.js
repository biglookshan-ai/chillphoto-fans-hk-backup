'use strict';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wx=/MicroMessenger/i.test(navigator.userAgent),viewer=$('#viewer');
let album,photos=[],folder=null,index=0,loadGeneration=0,gesture=null;
function setTheme(dark){document.documentElement.dataset.theme=dark?'dark':'light';$('#theme').setAttribute('aria-pressed',String(dark));$('#theme').setAttribute('aria-label',dark?'切换为浅色':'切换为深色');try{localStorage.setItem('chill-backup-theme',dark?'dark':'light');}catch{}}
try{setTheme(localStorage.getItem('chill-backup-theme')==='dark');}catch{setTheme(false);}
$('#theme').onclick=()=>setTheme(document.documentElement.dataset.theme!=='dark');
function imagePath(path){if(typeof path!=='string'||!/^media\/[\w-]+\/(?:original\.(?:jpg|png|webp)|preview\.jpg|thumb\.jpg|edited\.jpg)$/.test(path))throw new Error('图片路径无效');return path;}
function render(){
 const choices=[{id:'',name:'全部照片',count:album.photos.length},...album.folders.map(f=>({...f,count:album.photos.filter(p=>p.folderId===f.id).length}))];
 $('#folders').innerHTML=choices.map(f=>`<button class="folder" data-folder="${esc(f.id)}" aria-current="${f.id===(folder||'')}">${esc(f.name)}<span>${f.count}</span></button>`).join('');
 $('#folders').querySelectorAll('button').forEach(b=>b.onclick=()=>{const url=new URL(location.href);b.dataset.folder?url.searchParams.set('folder',b.dataset.folder):url.searchParams.delete('folder');history.pushState(null,'',url);applyFolder();});
 photos=album.photos.filter(p=>!folder||p.folderId===folder);$('#count').textContent=photos.length+' 张照片';
 $('#photos').innerHTML=photos.map((p,i)=>`<button class="photo" data-photo="${i}" aria-label="查看 ${esc(p.filename)}"><img src="${esc(imagePath(p.thumb))}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async" alt="${esc(p.filename)}"></button>`).join('');
 $('#photos').querySelectorAll('button').forEach(b=>b.onclick=()=>openPhoto(Number(b.dataset.photo)));
 document.title=[album.folders.find(f=>f.id===folder)?.name,album.title].filter(Boolean).join(' · ');
}
function applyFolder(){const value=new URL(location.href).searchParams.get('folder');folder=album.folders.some(f=>f.id===value)?value:null;if(viewer.open)viewer.close();render();}
async function openPhoto(target,original=false,direction=0){
 if(!photos[target])return;index=target;const p=photos[index],generation=++loadGeneration,img=$('#large'),load=$('#load-original'),download=$('#download'),stage=$('#stage');
 stage.classList.remove('zoomed');img.removeAttribute('src');delete img.dataset.originalReady;img.classList.remove('is-switching');img.alt=p.filename;
 $('#filename').textContent=p.filename;$('#position').textContent=(index+1)+' / '+photos.length;$('#previous').disabled=index===0;$('#next').disabled=index===photos.length-1;
 load.disabled=original;load.textContent=original?'正在加载原图…':'查看原图和下载';load.onclick=()=>openPhoto(index,true);load.hidden=!album.allowDownload;download.hidden=true;download.removeAttribute('href');$('#save-hint').textContent='';$('#loading').hidden=false;$('#loading').textContent=original?'正在加载原图…':'正在加载照片…';
 if(!viewer.open){viewer.showModal();document.body.classList.add('no-scroll');}
 try{
  const path=imagePath(original?p.original:p.preview);img.src=path;await img.decode();if(generation!==loadGeneration||!viewer.open)return;
  $('#loading').hidden=true;img.style.setProperty('--slide',direction<0?'-16px':'16px');if(direction)img.classList.add('is-switching');
  if(original){img.dataset.originalReady='true';load.disabled=false;load.textContent='长按图片保存';$('#save-hint').textContent='长按上方图片，选择「保存图片」。';load.onclick=()=>{$('#save-hint').textContent='请长按上方图片，在弹出的菜单中选择保存。';};download.href=path;download.download=p.filename;download.hidden=wx;}
 }catch{if(generation!==loadGeneration||!viewer.open)return;$('#loading').textContent=original?'原图加载失败，请重试':'照片暂时无法加载';load.disabled=false;load.textContent=original?'重新加载原图':'查看原图和下载';}
}
function move(delta){if(index+delta>=0&&index+delta<photos.length)openPhoto(index+delta,false,delta);}
$('#close').onclick=()=>viewer.close();viewer.addEventListener('close',()=>{loadGeneration++;$('#large').removeAttribute('src');document.body.classList.remove('no-scroll');gesture=null;});$('#previous').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
document.addEventListener('keydown',e=>{if(!viewer.open||e.altKey||e.metaKey||e.ctrlKey)return;if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}if(e.key==='ArrowRight'){e.preventDefault();move(1);}});
$('#large').ondblclick=()=>$('#stage').classList.toggle('zoomed');
$('#stage').addEventListener('touchstart',e=>{gesture=e.touches.length===1&&!$('#stage').classList.contains('zoomed')&&(!window.visualViewport||visualViewport.scale<=1.05)?{x:e.touches[0].clientX,y:e.touches[0].clientY,at:performance.now()}:null;},{passive:true});
$('#stage').addEventListener('touchmove',e=>{if(e.touches.length!==1||$('#stage').classList.contains('zoomed')||(window.visualViewport&&visualViewport.scale>1.05))gesture=null;},{passive:true});
$('#stage').addEventListener('touchend',e=>{const start=gesture;gesture=null;if(!start||e.touches.length||e.changedTouches.length!==1||performance.now()-start.at>650)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;if(Math.abs(dx)>Math.max(48,innerWidth*.1)&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1);},{passive:true});$('#stage').addEventListener('touchcancel',()=>gesture=null,{passive:true});$('#stage').addEventListener('contextmenu',()=>gesture=null);
window.addEventListener('popstate',()=>album&&applyFolder());
(async()=>{try{const r=await fetch('album.json');if(!r.ok)throw new Error();album=await r.json();if(album.schemaVersion!==1||!Array.isArray(album.photos)||!Array.isArray(album.folders))throw new Error();applyFolder();}catch{$('#count').textContent='';$('#error').textContent='相册暂时无法加载，请刷新后重试。';}})();
