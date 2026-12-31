/* 화면에 그려진 주보를 글자와 도형 그대로 PDF로 옮김 (사진처럼 찍지 않으므로 크게 봐도 또렷함) */
{
const LIB=['https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'];
const FONTS=[['Noto Serif KR',700,'fonts/serif.woff'],['Pretendard',400,'fonts/regular.woff'],['Pretendard',600,'fonts/semibold.woff'],['Pretendard',700,'fonts/bold.woff']];
const script=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(Error('script'));document.head.append(s)});
// 글꼴(woff)을 풀고, 주보에 쓴 글자만 골라 PDF에 넣음
const face=async b=>{const v=new DataView(b),n=v.getUint16(12),T={};
 for(let i=0;i<n;i++){const o=44+20*i,[off,cl,len]=[4,8,12].map(k=>v.getUint32(o+k)),tag=String.fromCharCode(...new Uint8Array(b,o,4)),raw=b.slice(off,off+cl);
  T[tag]=new DataView(cl<len?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer():raw)}
 const cm=T.cmap,map=new Map(),em=T.head.getUint16(18),nh=T.hhea.getUint16(34),long=T.head.getInt16(50),N=T.maxp.getUint16(4);
 for(let i=0;i<cm.getUint16(2);i++){const o=cm.getUint32(8+8*i),f=cm.getUint16(o);
  if(f==12)for(let j=0;j<cm.getUint32(o+12);j++){const p=o+16+12*j,s=cm.getUint32(p),e=cm.getUint32(p+4),g=cm.getUint32(p+8);for(let c=s;c<=e;c++)map.set(c,g+c-s)}
  if(f==4){const S=cm.getUint16(o+6);for(let j=0;j<S;j+=2){const e=cm.getUint16(o+14+j),s=cm.getUint16(o+16+S+j),d=cm.getUint16(o+16+2*S+j),rp=o+16+3*S+j,r=cm.getUint16(rp);
   for(let c=s;c<=e&&c<65535;c++){let g=r?cm.getUint16(rp+r+2*(c-s)):c;if(!r||g)g=g+d&65535;if(g)map.set(c,g)}}}}
 const loc=g=>long?T.loca.getUint32(4*g):2*T.loca.getUint16(2*g),bytes=t=>new Uint8Array(t.buffer,t.byteOffset,t.byteLength);
 return {map,adv:g=>T.hmtx.getUint16(4*Math.min(g,nh-1))/em*1000,h:k=>T.hhea.getInt16(k)/em*1000,box:[36,38,40,42].map(k=>Math.round(T.head.getInt16(k)/em*1000)),
  subset(use){const all=new Set([0,...use]);for(const g of all){const o=loc(g);if(loc(g+1)==o||T.glyf.getInt16(o)>=0)continue;for(let p=o+10,f;;){f=T.glyf.getUint16(p);all.add(T.glyf.getUint16(p+2));p+=4+(f&1?4:2)+(f&8?2:f&64?4:f&128?8:0);if(!(f&32))break}}
   const L=new DataView(new ArrayBuffer(4*N+4)),parts=[];let at=0;for(let g=0;g<N;g++){L.setUint32(4*g,at);if(all.has(g)){const o=loc(g),z=loc(g+1)-o;parts.push([at,bytes(T.glyf).subarray(o,o+z)]);at+=z+3&~3}}L.setUint32(4*N,at);
   const G=new Uint8Array(at);parts.forEach(([p,d])=>G.set(d,p));const H=new DataView(bytes(T.head).slice().buffer);H.setInt16(50,1);
   const out=[['glyf',G],['head',bytes(H)],['hhea',bytes(T.hhea)],['hmtx',bytes(T.hmtx)],['loca',bytes(L)],['maxp',bytes(T.maxp)]],m=out.length;let p=12+16*m;const all2=new Uint8Array(p+out.reduce((s,t)=>s+(t[1].length+3&~3),0)),w=new DataView(all2.buffer);
   w.setUint32(0,65536);w.setUint16(4,m);w.setUint16(6,64);w.setUint16(8,2);w.setUint16(10,m*16-64);
   out.forEach(([tag,d],i)=>{const o=12+16*i;[...tag].forEach((c,j)=>w.setUint8(o+j,c.charCodeAt(0)));all2.set(d,p);let sum=0;for(let q=p;q<p+d.length;q+=4)sum=sum+w.getUint32(q)>>>0;w.setUint32(o+4,sum);w.setUint32(o+8,p);w.setUint32(o+12,d.length);p+=d.length+3&~3});return all2}}};
let kit;
const load=()=>kit??=Promise.all([...LIB.map(script),...FONTS.map(f=>fetch(f[2]).then(r=>{if(!r.ok)throw Error('font');return r.arrayBuffer()}).then(face))]).then(a=>a.slice(LIB.length)).catch(e=>{kit=null;throw e});
// 사파리와 예전 크롬은 확대(zoom)한 칸의 위치를 확대 배율로 나눈 값으로 알려 줌. 작은 칸으로 재어 보고 그런 브라우저면 다시 곱함 (칸과 글자를 따로 잼)
const divided=()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:100px;top:0;width:100px;margin:0;padding:0;border:0;zoom:.5;visibility:hidden';d.textContent='가';document.body.append(d);const g=document.createRange();g.selectNodeContents(d);const r=[d.getBoundingClientRect().left>75,g.getClientRects()[0]?.left>75];d.remove();return r};
const PX=210/25.4*96,num=v=>parseFloat(v)||0;
const rgba=c=>{const m=(c||'').match(/^rgba?\(([^)]+)\)/);if(!m)return null;const v=m[1].split(/[\s,/]+/).map(Number);return{c:v.slice(0,3).map(x=>x/255),a:v[3]??1}};
const cvs=document.createElement('canvas').getContext('2d'),asc={};
// 글자 상자에서 글자의 밑줄 위치를 찾는 비율
const base=(w,f)=>asc[w+f]??=(()=>{cvs.font=`${w} 100px ${f}`;const m=cvs.measureText('가');return m.fontBoundingBoxAscent/(m.fontBoundingBoxAscent+m.fontBoundingBoxDescent)})();

// SVG 길 모양을 PDF 선으로 바꿈
const curve=(d,add)=>{const N={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};let x=0,y=0,X=0,Y=0,px,py,last='';
 const to=(a,b,c,e,f,g)=>{add('c',a,b,c,e,f,g);x=f;y=g};
 for(const [,k,rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)){const U=k.toUpperCase(),rel=k!=U,v=[],n=N[U];
  for(const m of rest.matchAll(U=='A'?/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi:/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi))v.push(+m[0]);
  if(U=='Z'){add('h');x=X;y=Y;last='Z';continue}
  for(let i=0;i+n<=v.length;i+=n){const a=v.slice(i,i+n),ox=rel?x:0,oy=rel?y:0;
   if(U=='M'){x=a[0]+ox;y=a[1]+oy;if(i)add('l',x,y);else{add('m',x,y);X=x;Y=y}}
   else if(U=='L'){x=a[0]+ox;y=a[1]+oy;add('l',x,y)}else if(U=='H'){x=a[0]+ox;add('l',x,y)}else if(U=='V'){y=a[0]+oy;add('l',x,y)}
   else if(U=='C'||U=='S'){const s=U=='S',q=s?[0,0,...a]:a,c1=s?(/[CS]/.test(last)?[2*x-px,2*y-py]:[x,y]):[q[0]+ox,q[1]+oy];px=q[2]+ox;py=q[3]+oy;to(...c1,px,py,q[4]+ox,q[5]+oy)}
   else if(U=='Q'||U=='T'){const s=U=='T';px=s?(/[QT]/.test(last)?2*x-px:x):a[0]+ox;py=s?(/[QT]/.test(last)?2*y-py:y):a[1]+oy;const ex=a[s?0:2]+ox,ey=a[s?1:3]+oy;to(x+(px-x)*2/3,y+(py-y)*2/3,ex+(px-ex)*2/3,ey+(py-ey)*2/3,ex,ey)}
   else{let [rx,ry,ph,la,sw,ex,ey]=a;ex+=ox;ey+=oy;ph*=Math.PI/180;const C=Math.cos(ph),S=Math.sin(ph),dx=(x-ex)/2,dy=(y-ey)/2,x1=C*dx+S*dy,y1=C*dy-S*dx;rx=Math.abs(rx);ry=Math.abs(ry);const z=x1*x1/rx/rx+y1*y1/ry/ry;if(z>1){rx*=Math.sqrt(z);ry*=Math.sqrt(z)}
    const t=(la==sw?-1:1)*Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*y1*y1-ry*ry*x1*x1)/(rx*rx*y1*y1+ry*ry*x1*x1))),cx=t*rx*y1/ry,cy=-t*ry*x1/rx,mx=C*cx-S*cy+(x+ex)/2,my=S*cx+C*cy+(y+ey)/2;
    let A=Math.atan2((y1-cy)/ry,(x1-cx)/rx),D=Math.atan2((-y1-cy)/ry,(-x1-cx)/rx)-A;if(sw&&D<0)D+=2*Math.PI;if(!sw&&D>0)D-=2*Math.PI;
    const m=Math.ceil(Math.abs(D)/(Math.PI/2)-1e-9),h=D/m,q=4/3*Math.tan(h/4),pt=(u,w)=>[mx+rx*C*u-ry*S*w,my+rx*S*u+ry*C*w];
    for(let j=0;j<m;j++,A+=h){const c=Math.cos(A),s=Math.sin(A),e=Math.cos(A+h),f=Math.sin(A+h);to(...pt(c-q*s,s+q*c),...pt(e+q*f,f-q*e),...pt(e,f))}}
   last=U}}};

self.makePDF=async({pages,sheets,title})=>{
 const data=await load(),[elDiv,txDiv]=divided(),P=self.PDFLib,doc=await P.PDFDocument.create();doc.setTitle(title,{showInWindowTitleBar:true});doc.setLanguage('ko');
 const fonts=[],get=i=>fonts[i]??={f:data[i],ref:doc.context.nextRef(),use:new Map()};
 const pick=(fam,w)=>{const n=fam.split(',')[0].replace(/["']/g,'').trim(),l=FONTS.map((f,i)=>[Math.abs(f[1]-w)+(f[0]==n?0:1e4),i]).sort((a,b)=>a[0]-b[0]);return l[0][1]};
 const O=P.PDFOperator.of,op=(n,...a)=>O(n,a.map(x=>typeof x=='number'?P.PDFNumber.of(+x.toFixed(4)):x));
 for(const sh of sheets){const pg=doc.addPage([sh.w,sh.h]);
  for(const c of sh.cells){const el=pages[c.n],R=el.getBoundingClientRect(),K=PX/R.width,out=[],s=c.s*.75,add=(...a)=>out.push(op(...a));
   const box=(r,z,v)=>{const u=v?z:1;return[(r.left*u-R.left)*K,(r.top*u-R.top)*K,r.width*u*K,r.height*u*K]};
   const gs={},alpha=a=>{if(a<.999){const k=a.toFixed(3);add('gs',gs[k]??=pg.node.newExtGState('G',doc.context.obj({ca:+k,CA:+k})))}};
   const fill=(x,y,w,h,q)=>{if(!q||!q.a||w<=0||h<=0)return;add('q');alpha(q.a);add('rg',...q.c);add('re',x,y,w,h);add('f');add('Q')};
   const fkeys={},fkey=(i,f)=>fkeys[i]??=pg.node.newFontDictionary('F'+i,f.ref);
   add('q');add('cm',s,0,0,-s,c.x,sh.h-c.y);add('re',0,0,PX,297/25.4*96);add('W');add('n');
   const text=async(t,cs,zoom)=>{const col=rgba(cs.color),w=+cs.fontWeight,i=pick(cs.fontFamily,w),size=num(cs.fontSize)*zoom,rg=document.createRange(),b=base(w,cs.fontFamily),runs=[];let p=0;
     for(const ch of t.data){rg.setStart(t,p);p+=ch.length;rg.setEnd(t,p);if(ch=='\n'||ch=='\u200b')continue;const q=[...rg.getClientRects()].find(q=>q.width>0);if(!q)continue;const [x,y,cw,h]=box(q,zoom,txDiv),l=runs[runs.length-1],Y=y+h*b;
      if(l&&Math.abs(l.y-Y)<1.5)l.g.push([ch,x]);else runs.push({y:Y,g:[[ch,x]]})}
     for(const r of runs){while(r.g.length&&/\s/.test(r.g[r.g.length-1][0]))r.g.pop();if(!r.g.length)continue;
      let cur=null,arr,end,ox;const flush=()=>{if(cur==null)return;add('Tf',fkey(cur,fonts[cur]),size);add('Tm',1,0,0,-1,ox,r.y);add('TJ',doc.context.obj(arr))};
      add('q');alpha(col.a);add('rg',...col.c);add('BT');
      for(const [ch,x] of r.g){const cp=ch.codePointAt(0);let k=i;if(!data[k].map.has(cp)){k=data.findIndex(f=>f.map.has(cp));if(k<0)continue}const f=get(k),g=f.f.map.get(cp);f.use.set(g,ch);
       const e=[P.PDFHexString.of(g.toString(16).padStart(4,'0')),f.f.adv(g)];
       if(k!=cur){flush();cur=k;arr=[];ox=end=x}
       const d=(end-x)/size*1000;if(Math.abs(d)>.5){arr.push(Math.round(d*10)/10);end=x}
       arr.push(e[0]);end+=e[1]*size/1000}
      flush();add('ET');add('Q')}};
   const svg=(e,z)=>{const [x,y,w,h]=box(e.getBoundingClientRect(),z,elDiv),vb=(e.getAttribute('viewBox')||`0 0 ${w} ${h}`).trim().split(/[\s,]+/).map(Number),pr=e.getAttribute('preserveAspectRatio')||'xMidYMid meet';
     let kx=w/vb[2],ky=h/vb[3];if(!/none/.test(pr))kx=ky=/slice/.test(pr)?Math.max(kx,ky):Math.min(kx,ky);
     const al=(k,r)=>/none/.test(pr)?0:pr.includes(k+'Min')?0:pr.includes(k+'Max')?r:r/2,M0=[kx,0,0,ky,x-vb[0]*kx+al('x',w-vb[2]*kx),y-vb[1]*ky+al('Y',h-vb[3]*ky)],mul=(p,q)=>[p[0]*q[0]+p[2]*q[1],p[1]*q[0]+p[3]*q[1],p[0]*q[2]+p[2]*q[3],p[1]*q[2]+p[3]*q[3],p[0]*q[4]+p[2]*q[5]+p[4],p[1]*q[4]+p[3]*q[5]+p[5]];
     const at=g=>{let m=[1,0,0,1,0,0];for(let n=g;n!=e;n=n.parentNode){const t=n.transform?.baseVal?.consolidate()?.matrix;if(t)m=mul([t.a,t.b,t.c,t.d,t.e,t.f],m)}return mul(M0,m)};
     add('q');add('re',x,y,w,h);add('W');add('n');
     for(const g of e.querySelectorAll('path,rect,circle,ellipse,polygon,line')){const a=n=>num(g.getAttribute(n)),cs=getComputedStyle(g),m=at(g);let d;
      if(g.tagName=='path')d=g.getAttribute('d');else if(g.tagName=='rect')d=`M${a('x')} ${a('y')}h${a('width')}v${a('height')}h${-a('width')}Z`;
      else if(g.tagName=='polygon')d='M'+g.getAttribute('points').trim()+'Z';else if(g.tagName=='line')d=`M${a('x1')} ${a('y1')}L${a('x2')} ${a('y2')}`;
      else{const rx=a('rx')||a('r'),ry=a('ry')||a('r'),X=a('cx'),Y=a('cy'),u=.5523,p=rx*u,q=ry*u;d=`M${X-rx} ${Y}C${X-rx} ${Y-q} ${X-p} ${Y-ry} ${X} ${Y-ry}C${X+p} ${Y-ry} ${X+rx} ${Y-q} ${X+rx} ${Y}C${X+rx} ${Y+q} ${X+p} ${Y+ry} ${X} ${Y+ry}C${X-p} ${Y+ry} ${X-rx} ${Y+q} ${X-rx} ${Y}Z`}
      let o=1;for(let n=g;n!=e;n=n.parentNode)o*=+getComputedStyle(n).opacity;const F=rgba(cs.fill),S=rgba(cs.stroke),sw=num(cs.strokeWidth),fa=F&&F.a*o*cs.fillOpacity,sa=S&&sw&&S.a*o*cs.strokeOpacity;if(!fa&&!sa||!d)continue;
      add('q');add('cm',...m);const pa=()=>curve(d,add);
      if(fa){add('q');alpha(fa);add('rg',...F.c);pa();add(cs.fillRule=='evenodd'?'f*':'f');add('Q')}
      if(sa){alpha(sa);add('RG',...S.c);add('w',sw);add('J',{round:1,square:2}[cs.strokeLinecap]||0);add('j',{round:1,bevel:2}[cs.strokeLinejoin]||0);if(cs.strokeDasharray!='none')add('d',doc.context.obj(cs.strokeDasharray.split(/[\s,]+/).map(num)),0);pa();add('S')}
      add('Q')}
     add('Q')};
   const img=async(e,z)=>{const [x,y,w,h]=box(e.getBoundingClientRect(),z,elDiv),cs=getComputedStyle(e),q=Math.min(3.2,3000/Math.max(w,h)),cv=document.createElement('canvas');cv.width=w*q;cv.height=h*q;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);await e.decode().catch(()=>{});
     let dw=cv.width,dh=cv.height,dx=0,dy=0;if(cs.objectFit=='cover'){const z=Math.max(dw/e.naturalWidth,dh/e.naturalHeight),[a,b]=cs.objectPosition.split(' ').map(v=>parseFloat(v)/100);const W=e.naturalWidth*z,H=e.naturalHeight*z;dx=(dw-W)*a;dy=(dh-H)*b;dw=W;dh=H}
     g.drawImage(e,dx,dy,dw,dh);const im=await doc.embedJpg(cv.toDataURL('image/jpeg',.93));await im.embed();const n=pg.node.newXObject('I',im.ref);add('q');add('cm',w,0,0,-h,x,y+h);add('Do',n);add('Q')};
   const walk=async(n,zoom)=>{if(n.nodeType==3){if(n.data.trim())await text(n,getComputedStyle(n.parentNode),zoom);return}if(n.nodeType!=1)return;
     const cs=getComputedStyle(n);if(cs.display=='none'||cs.visibility=='hidden')return;const z=zoom*(num(n.style.zoom)||1),r=n.getBoundingClientRect(),[x,y,w,h]=box(r,z,elDiv);
     fill(x,y,w,h,rgba(cs.backgroundColor));
     const bw=q=>cs[`border${q}Style`]=='none'?0:num(cs[`border${q}Width`])*z,bc=q=>rgba(cs[`border${q}Color`]),T=bw('Top'),B=bw('Bottom'),L=bw('Left'),G=bw('Right');
     fill(x,y,w,T,bc('Top'));fill(x,y+h-B,w,B,bc('Bottom'));fill(x,y,L,h,bc('Left'));fill(x+w-G,y,G,h,bc('Right'));
     if(n.tagName=='svg')return svg(n,z);if(n.tagName=='IMG')return img(n,z);
     for(const q of n.childNodes)await walk(q,z)};
   await walk(el,1);add('Q');pg.pushOperators(...out)}
 }
 const C=doc.context,num2=v=>Math.round(v*10)/10;
 fonts.forEach((f,i)=>{const nm='EVGOOD+'+FONTS[i][0].replace(/ /g,'')+'-'+FONTS[i][1],bin=f.f.subset(f.use.keys()),file=C.register(C.flateStream(bin,{Length1:bin.length})),gs=[...f.use.keys()].sort((a,b)=>a-b),W=[];gs.forEach(g=>W.push(g,[num2(f.f.adv(g))]));
  const hx=c=>[...c].map(q=>{const n=q.codePointAt(0);return(n>65535?[(n-65536>>10)+55296,(n-65536&1023)+56320]:[n]).map(v=>v.toString(16).padStart(4,'0')).join('')}).join(''),rows=gs.map(g=>`<${g.toString(16).padStart(4,'0')}> <${hx(f.use.get(g))}>`);let u='/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n';for(let j=0;j<rows.length;j+=100){const q=rows.slice(j,j+100);u+=`${q.length} beginbfchar\n${q.join('\n')}\nendbfchar\n`}u+='endcmap end end';
  const desc=C.register(C.obj({Type:'FontDescriptor',FontName:nm,Flags:4,FontBBox:f.f.box,ItalicAngle:0,Ascent:num2(f.f.h(4)),Descent:num2(f.f.h(6)),CapHeight:700,StemV:80,FontFile2:file}));
  const cid=C.register(C.obj({Type:'Font',Subtype:'CIDFontType2',BaseFont:nm,CIDSystemInfo:{Registry:P.PDFString.of('Adobe'),Ordering:P.PDFString.of('Identity'),Supplement:0},FontDescriptor:desc,DW:1000,W,CIDToGIDMap:'Identity'}));
  C.assign(f.ref,C.obj({Type:'Font',Subtype:'Type0',BaseFont:nm,Encoding:'Identity-H',DescendantFonts:[cid],ToUnicode:C.register(C.flateStream(u))}))});
 return doc.save()};
}
