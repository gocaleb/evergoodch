/* 주보 관리자: "홈페이지에 올리기". 주보에 적은 내용을 홈페이지 모양으로 바꿔 먼저 보여 주고, 확인하면 PDF와 함께 올림.
   바꾸는 규칙(toSite)은 화면과 떼어 두어 scripts/test_bulletin_admin.mjs에서 시험함. */
{
const W='일월화수목금토',at=s=>new Date(s+'T00:00:00Z'),plus=(s,n)=>new Date(+at(s)+n*864e5).toISOString().slice(0,10);
const one=s=>String(s??'').replace(/\s+/g,' ').trim(),lines=s=>String(s??'').split('\n').map(one).filter(Boolean),key=s=>one(s).replace(/\s/g,'');
const md=s=>`${+s.slice(5,7)}월 ${+s.slice(8)}일`,wd=s=>`(${at(s).getUTCDay()?W[at(s).getUTCDay()]:'주일'})`;
const KIND=[['새가족',/새가족|환영|새로 오신/],['선교',/선교|네팔|에티오피아|요르단|페루|캠프/],['다음세대',/렘넌트|졸업|교육/],['예배',/예배|성찬|송구영신/],['기도',/기도|새벽|원단/]];
// 제목에서 먼저 찾고, 없으면 내용에서 찾음
const kind=n=>(KIND.find(k=>k[1].test(n.t))||KIND.find(k=>k[1].test(n.b))||['안내'])[0];
const names=(v,p)=>{const a=one(v).split(/\s*[,·]\s*/).filter(Boolean).join(' · ');return a&&`${a}(${p})`};
const toLabel=t=>{const [h,m]=t.split(':');return `${h<12?'오전':'오후'} ${h%12||12}:${m}`};
const toTime=l=>{const m=/(오전|오후)\s*(\d{1,2}):(\d\d)/.exec(l||'');return m?`${String(m[2]%12+(m[1]=='오후'?12:0)).padStart(2,'0')}:${m[3]}`:''};
const toSite=(d,base,{same,issue})=>{const pastor=(one(d.church?.pastor)||'김완식')+' 담임목사',S=(same(d)?[0,0,2]:[0,1,2]).map(i=>d.sermons[i]||{});
 const N=d.next||{},M=d.month||{},mon=+plus(d.date,7).slice(5,7)+'월',join=a=>a.filter(Boolean).join(', ');
 const was=(base['data/events.json'].pastoralSchedule||[]).filter(e=>!String(e.id).startsWith('gcal-')),hit=new Map(),renamed=[];
 const list=(d.events||[]).filter(e=>one(e.t)&&/^\d{4}-\d\d-\d\d$/.test(e.s||'')&&(e.e||e.s)>=d.date),last=e=>e.e>e.s?e.e:'';
 for(const e of list){const o=was.find(x=>x.date==e.s&&key(x.title)==key(e.t));if(o)hit.set(e,o)}
 // 날짜가 같고 이름이 비슷한 일정이 양쪽에 하나씩만 남으면 이름을 고친 것으로 보고 시간과 장소를 이어받음
 const near=(e,x)=>{const a=key(e.t),b=key(x.title);return x.date==e.s&&(x.endDate||'')==last(e)&&[...a].some((c,i)=>a[i+1]&&b.includes(c+a[i+1]))},kept=new Set(hit.values()),fresh=list.filter(e=>!hit.has(e)),rest=was.filter(x=>!kept.has(x));
 for(const e of fresh){const c=rest.filter(x=>near(e,x));if(c.length==1&&fresh.filter(y=>near(y,c[0])).length==1){hit.set(e,c[0]);renamed.push({from:one(c[0].title),to:one(e.t)})}}
 const used=new Set(hit.values()),events=list.map(e=>{const end=last(e),o=hit.get(e);
  const sameEnd=(o?.endDate||'')==end;return{date:e.s,...(end&&{endDate:end}),dateLabel:md(e.s)+' '+wd(e.s)+(end?` – ${e.s.slice(0,7)==end.slice(0,7)?+end.slice(8)+'일':md(end)} ${wd(end)}`:''),timeLabel:o&&sameEnd&&o.timeLabel||(end?`${Math.round((at(end)-at(e.s))/864e5)+1}일간`:'시간 추후 안내'),category:o?.category||'교회 일정',title:one(e.t),location:o?.location||'',note:o?.note||''}}).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
 return{date:d.date,weekLabel:`${+d.date.slice(0,4)}년 ${md(d.date)} 주보 (${issue(d.date)})`,
  services:S.map(s=>({title:one(s.title),scripture:one(s.ref),preacher:pastor,verses:one(s.ref)?lines(s.text):[]})),
  announcements:(d.news||[]).filter(n=>one(n.t)||one(n.b)).map(n=>{const b=lines(n.b),t=one(n.t);return{category:kind({t,b:b.join(' ')}),title:t||b[0],summary:t?b[0]||'':'',detail:b.slice(1).join(' ')}}),
  roles:[['다음 주 기도',join([names(N.p1,'1부'),names(N.p2,'2부'),names(N.p3,'3부')])],['다음 주 특송',N.choirOff?'':one(N.choir)],[mon+' 헌금위원',join([names(M.o1,'1부'),names(M.o2,'2부'),names(M.o3,'3부')])],[mon+' 안내위원',one(M.guide)]].filter(x=>x[1]).map(([role,people])=>({role,people})),
  events,renamed,gone:was.filter(e=>!used.has(e)&&(e.endDate||e.date)>=d.date).map(e=>`${e.dateLabel} ${e.title}`)}};
// 구절에 적힌 절 가운데 성경 내용에 번호가 보이지 않는 절. 번호 없이 적었거나 장을 넘는 구절이면 확인하지 않음
const lost=({scripture,verses})=>{const m=/^\D+\d+\s*(?:[장편:])\s*(\d+)\s*절?\s*[–—~-]\s*(\d+)\s*절?$/.exec(scripture);if(!m||!verses.length)return[];const has=new Set((verses.join(' ').match(/\d+/g)||[]).map(Number)),all=Array.from({length:Math.min(200,Math.max(0,m[2]-m[1]+1))},(_,i)=>+m[1]+i),no=all.filter(n=>!has.has(n));return no.length==all.length?[]:no};
self.adminToSite=toSite;self.adminLost=lost;

const WHY={old:'주보 관리자가 새로워졌어요. 새 화면을 연 뒤 다시 눌러 주세요.',stale:'다른 기기나 다른 창에서 이 주보를 더 나중에 고쳤어요. 새 내용을 불러온 뒤 다시 눌러 주세요.',unsaved:'이 주보의 마지막 내용을 아직 저장하지 못했어요. 닫고, 화면에 안내가 있으면 그대로 한 뒤 다시 눌러 주세요.',login:'로그인이 풀렸어요. 다시 로그인한 뒤에 눌러 주세요.',nosite:'이 주소에는 연결된 홈페이지가 없어요.',site:'홈페이지 내용을 읽지 못했어요. 잠시 뒤에 다시 해 주세요.',pdf:'주보 PDF를 만들지 못해 올리지 않았어요. 다시 해 주세요.',long:'주보 PDF가 너무 커서 올리지 못했어요.'};
const ask=async o=>{let r;try{r=await fetch('/admin/api/publish',{...o,headers:{'X-Jubo-Version':self.adminV||''}})}catch(e){throw Error('인터넷에 연결되지 않았어요. 연결을 확인하고 다시 눌러 주세요.')}const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(WHY[j.error]||'올리지 못했어요. 잠시 뒤에 다시 해 주세요.'),{code:j.error});return j};
const el=(t,x,c)=>{const e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;return e};
const btn=(x,c,f)=>{const b=el('button',x,'btn'+(c?' '+c:''));b.type='button';b.onclick=f;return b};
const part=(h,items,none)=>{const s=el('section');s.append(el('h3',h));if(items.length){const u=el('ul');u.append(...items);s.append(u)}else s.append(el('p',none,'none'));return s};
const item=(b,...p)=>{const l=el('li');l.append(el('b',b));p.filter(Boolean).forEach(x=>l.append(typeof x=='string'?el('p',x):x));return l};
self.adminPublish=a=>{const go=document.querySelector('#mk-pub'),box=el('dialog'),v=el('div');let url='',lock=false;box.id='pub';box.setAttribute('aria-labelledby','pub-h');box.append(v);document.body.append(box);
 const head=()=>{const h=el('h2','홈페이지에 올리기');h.id='pub-h';return h},shut=()=>box.close(),bar=(...b)=>{const d=el('div','','do');d.append(...b);return d};
 box.addEventListener('cancel',e=>{if(lock)e.preventDefault()});box.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);url='';v.replaceChildren()});
 const fail=e=>v.replaceChildren(head(),el('p',e.message,'err'),bar(...(e.code=='login'?[btn('다시 로그인','main',()=>location.href='/admin/login')]:e.code=='stale'||e.code=='old'?[btn(e.code=='old'?'새 화면 열기':'새 내용 불러오기','main',()=>location.reload())]:[]),btn('닫기','',shut)));
 go.addEventListener('click',async()=>{if(!a.ready()||box.open)return;const wait=el('p','올릴 내용과 주보 PDF를 준비하고 있어요.');wait.setAttribute('role','status');v.replaceChildren(head(),wait);box.showModal();lock=true;
  try{let pdf;const base=await ask();try{pdf=new Blob([await a.pdf()],{type:'application/pdf'})}catch(e){console.error(e);throw Error(WHY.pdf)}
   const late=await a.late();if(late)throw Object.assign(Error(WHY[late]),{code:late});
   show(toSite(JSON.parse(JSON.stringify(a.doc())),base,a),base,pdf)}catch(e){
   // 열어 둔 예전 화면이면 한 번만 저절로 새 화면을 열고, 보던 주보에서 이 단추를 다시 누른 것처럼 이어감
   if(e.code=='old'&&!again&&await a.late().catch(()=>1)==''){wait.textContent='새 화면을 여는 중이에요.';try{sessionStorage.setItem('jubo-pub',a.doc().date);location.reload();return}catch(x){}}
   fail(e)}lock=false});
 let again='';try{again=sessionStorage.getItem('jubo-pub')||'';sessionStorage.removeItem('jubo-pub')}catch(e){}
 self.adminAgain=open=>{if(again&&open(again))go.click()};
 const show=(s,base,pdf)=>{const now=base['data/news.json'].bulletin?.date||'',day=md(s.date),empty=!s.services.some(x=>x.title),old=s.date<now,warn=a.checks().map(x=>x[0]);s.services.forEach((x,i)=>{const n=lost(x);if(n.length)warn.push(`${i+1}부 성경 내용에 ${n.join(', ')}절이 보이지 않아요.`)});if(old)warn.unshift(`홈페이지에는 더 새로운 ${md(now)} 주보가 있어요. 올리면 ${day} 주보로 바뀌어요.`);
  url=URL.createObjectURL(pdf);const link=el('a','주보 PDF 열어 보기','btn');link.href=url;link.target='_blank';link.rel='noopener';
  const err=el('p','','err'),send=btn(empty?'설교 제목을 먼저 적어 주세요':old?'그래도 올리기':'홈페이지에 올리기','main',()=>put(s,pdf,send,err,old));send.disabled=empty;err.setAttribute('role','alert');
  const w=el('div','','warn');w.append(el('b','확인해 주세요'));{const u=el('ul');u.append(...warn.map(x=>el('li',x)));w.append(u)}
  const time=e=>{if(e.endDate)return e.timeLabel;const l=el('label','시간'),i=el('input');i.type='time';i.value=toTime(e.timeLabel);i.oninput=()=>{e.timeLabel=i.value?toLabel(i.value):'시간 추후 안내'};l.append(i);return l};
  v.replaceChildren(head(),el('p',now==s.date?`홈페이지에 있는 ${day} 주보를 아래 내용으로 바꿔요.`:`${day} 주보를 홈페이지에 올려요.`+(now?` 지금 홈페이지에는 ${md(now)} 주보가 있어요.`:'')),el('p','올리면 누구나 볼 수 있어요. 알리면 안 되는 이름이나 사정이 없는지 봐 주세요. 고칠 곳이 있으면 닫고 주보에서 고치세요.'),...(warn.length?[w]:[]),
   part('주일 말씀',s.services.map((x,i)=>item(`${i+1}부  ${x.title||'(제목이 비어 있어요)'}`,x.scripture,...(x.verses.length?x.verses:x.scripture?['성경 내용을 적지 않아 성경구절만 나와요.']:[]))),''),
   part('교회소식',s.announcements.map(x=>item(x.title,x.summary,x.detail)),'실을 소식이 없어요.'),
   part('다가오는 일정',s.events.map(x=>item(x.title,x.dateLabel,time(x),x.location,x.note)),'실을 일정이 없어요.'),
   ...(s.events.some(x=>!x.endDate)?[el('p','시간을 비워 두면 "시간 추후 안내"로 나와요.','hint')]:[]),
   ...(s.renamed.length||s.gone.length?[part('지금 홈페이지에서 지워지는 일정',[...s.renamed.map(x=>item(x.from,`지우고, 새 이름 "${x.to}" 그대로 올려요.`)),...s.gone.map(x=>item(x,'이 주보에 없어서 지워져요.'))])]:[]),
   part('섬기는 분들',s.roles.map(x=>item(x.role,x.people.replace(/([^,()]+)\((\d부)\)/g,(m,n,p)=>`${/^\s/.test(n)?' ':''}${p} ${n.trim()}`))),'비어 있어요. "주보에서 확인해 주세요"로 나와요.'),link,err,bar(send,btn('그만두기','',shut)));v.scrollIntoView?.();box.scrollTop=0};
 const put=async(s,pdf,b,err,older)=>{const t=b.textContent;b.disabled=lock=true;b.textContent='올리는 중이에요';err.textContent='';const {gone,renamed,...data}=s,f=new FormData();f.set('data',JSON.stringify({...data,older}));f.set('pdf',pdf,s.date+'.pdf');
  try{await ask({method:'POST',body:f});const l=el('a','홈페이지에서 보기','btn main');l.href='/news';l.target='_blank';l.rel='noopener';l.style.cssText='display:inline-flex;align-items:center;justify-content:center;text-decoration:none';const p=el('p',`${md(s.date)} 주보를 올렸어요. 1~2분 뒤에 홈페이지에 나와요.`);p.setAttribute('role','status');
   v.replaceChildren(head(),p,el('p','고칠 것이 있으면 주보에서 고친 뒤 다시 올리면 돼요. 영어 화면은 조금 더 늦게 바뀌어요.'),bar(l,btn('닫기','',shut)))}
  catch(e){lock=false;if(e.code=='login'||e.code=='old')return fail(e);err.textContent=e.message;b.disabled=false;b.textContent=t}lock=false}};
}
