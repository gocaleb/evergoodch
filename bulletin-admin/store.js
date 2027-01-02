/* 주보 관리자: 함께 쓰는 저장 공간 연결. 주보 만들기 화면이 쓰는 claude.use('db')와 같은 모양으로 맞춤.
   이 기기의 브라우저에는 아직 올리지 못한 내용만 남기고, 올린 뒤에는 지움. */
{
const API='/admin/api/',KEYS={'evergood-bulletins':'bulletins','evergood-bulletins-events':'events','evergood-bulletins-drafts':'drafts'},LS='jubo-admin:';
const rev={},done={},fly=new Set(),at=(c,id)=>c+'/'+id;let asked=null;
const read=c=>{try{return JSON.parse(localStorage.getItem(LS+c))||{}}catch(e){return{}}};
const write=(c,o)=>{if(Object.keys(o).length)localStorage.setItem(LS+c,JSON.stringify(o));else localStorage.removeItem(LS+c)};
const quiet=f=>{try{f()}catch(e){}};
self.adminBox={
 getItem(k){const o=read(KEYS[k]);return JSON.stringify(Object.fromEntries(Object.entries(o).map(([id,x])=>[id,x.v])))},
 setItem(k,t){const c=KEYS[k];if(!c)return;const old=read(c),o={},all=JSON.parse(t);for(const id in all){const v=all[id],d=done[at(c,id)];if(d!=null&&(v.savedAt||0)<=d)continue;o[id]={v,base:old[id]?old[id].base:rev[at(c,id)]||0}}write(c,o)}
};
const bar=(text,acts)=>{let b=document.querySelector('#adbar');if(!b){b=document.createElement('div');b.id='adbar';b.setAttribute('role','alert');document.body.append(b)}
 const p=document.createElement('p'),o=document.createElement('div');p.textContent=text;for(const [t,f] of acts){const x=document.createElement('button');x.type='button';x.className='btn';x.textContent=t;x.onclick=f;o.append(x)}b.replaceChildren(p,o);b.hidden=false};
const hide=()=>{asked=null;const b=document.querySelector('#adbar');if(b)b.hidden=true};
const call=async(path,method,body)=>{const t=body&&JSON.stringify(body),o={method:method||'GET',headers:t?{'Content-Type':'application/json'}:{},body:t};
 let r;if(t&&new Blob([t]).size<60000)try{r=await fetch(API+path,{...o,keepalive:true})}catch(e){}
 if(!r)r=await fetch(API+path,o);
 if(r.status==401)bar('로그인이 풀렸어요. 적은 내용은 이 기기에 남아 있고, 다시 로그인하면 이어서 저장돼요.',[['다시 로그인',()=>location.href='/admin/login']]);
 const j=await r.json().catch(()=>({}));if(!r.ok&&r.status!=409)throw Error(j.error||r.status);return j};
const track=p=>{fly.add(p);const end=()=>fly.delete(p);p.then(end,end);return p};
const send=async(c,id,v,force)=>{const k=at(c,id),o=read(c)[id],base=force!=null?force:c!='drafts'&&o?o.base:rev[k]||0;if(!v&&!base)return;
 const r=await call(`docs/${c}/${id}`,v?'PUT':'DELETE',v?{base,data:v}:{base});
 if(r.conflict){asked={c,id,v,rev:r.rev};bar(c=='drafts'?'다른 기기에서 이 임시 저장을 먼저 바꿨어요.':'다른 기기에서 이 내용을 먼저 고쳤어요. 어느 쪽을 남길까요?',[['다른 기기에서 고친 내용 열기',()=>{quiet(()=>{const x=read(c);delete x[id];write(c,x)});skip=true;location.reload()}],['지금 화면의 내용으로 저장',()=>{const a=asked;hide();track(send(a.c,a.id,a.v,a.rev)).then(()=>{const s=document.querySelector('#st');if(s)s.textContent='저장됨'},()=>{})}]]);throw Error('conflict')}
 if(asked&&asked.c==c&&asked.id==id)hide();
 if(v){rev[k]=r.rev;done[k]=v.savedAt||0}else{delete rev[k];delete done[k]}
 quiet(()=>{const x=read(c);if(x[id]){if(v&&(x[id].v.savedAt||0)>(v.savedAt||0))x[id].base=r.rev;else delete x[id];write(c,x)}})};
let skip=false;
const db={collection:c=>({
 get:async()=>{const a=await call('docs/'+c),x=read(c);for(const k in rev)if(k.startsWith(c+'/')){delete rev[k];delete done[k]}
  for(const d of a){const k=at(c,d.id);rev[k]=d.rev;done[k]=d.data.savedAt||0;if(x[d.id]&&(x[d.id].v.savedAt||0)<=done[k])delete x[d.id]}quiet(()=>write(c,x));
  return{docs:a.map(d=>({id:d.id,data:()=>d.data}))}},
 doc:id=>({set:v=>{if(skip)return Promise.reject(Error('skip'));if(asked&&asked.c==c&&asked.id==id){asked.v=v;return Promise.reject(Error('conflict'))}return track(send(c,id,v))},delete:()=>track(send(c,id,null))})})};
self.claude={use:async k=>k=='db'?db:null};
// 다른 기기에서 고친 것이 있는지 화면으로 돌아올 때 살핌
const left=()=>['bulletins','events'].some(c=>Object.keys(read(c)).length);let last=Date.now();
const look=async()=>{if(document.hidden||asked||fly.size||left()||Date.now()-last<5000)return;last=Date.now();if(adminV&&(await call('version')).v!=adminV)return bar('주보 관리자가 새로워졌어요. 새 화면을 열어 주세요. 적은 내용은 그대로 있어요.',[['새 화면 열기',()=>location.reload()]]);const a=await call('revs'),now={};a.forEach(x=>now[at(x.col,x.id)]=x.rev);if(asked||fly.size||left())return;
 const mine=Object.keys(rev).filter(k=>!k.startsWith('drafts/'));if(a.length!=mine.length||mine.some(k=>now[k]!=rev[k]))bar('다른 기기에서 고친 내용이 있어요.',[['새 내용 불러오기',()=>location.reload()]])};
// 홈페이지에 올리기 전에, 지금 화면의 주보가 저장된 마지막 내용인지 봄
self.adminLate=async date=>{while(fly.size)await Promise.allSettled([...fly]);if(asked||read('bulletins')[date])return'unsaved';const x=(await call('revs')).find(x=>x.col=='bulletins'&&x.id==date);return(x?.rev||0)==(rev[at('bulletins',date)]||0)?'':'stale'};
document.addEventListener('visibilitychange',()=>look().catch(()=>{}));addEventListener('focus',()=>look().catch(()=>{}));
self.adminStart=me=>{self.adminV=me.v||'';const p=document.querySelector('#ad-p'),o=document.querySelector('#ad-o');p.hidden=!me.owner;document.querySelector('#mk-pub').hidden=!me.site;
 const out=async()=>{try{await call('logout','POST',{})}catch(e){bar('로그아웃하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',[['닫기',hide]]);return}for(const c of ['bulletins','events','drafts'])localStorage.removeItem(LS+c);skip=true;location.replace('/admin/login')};
 o.addEventListener('click',async()=>{dispatchEvent(new Event('pagehide'));await new Promise(r=>setTimeout(r,80));await Promise.allSettled([...fly]);if(left())bar('아직 저장하지 못한 내용이 이 기기에 있어요. 로그아웃하면 지워져요.',[['그만두기',hide],['그래도 로그아웃',out]]);else out()})};
}
