#!/usr/bin/env node
// 사용법은 README.md. 설치할 것 없이 Node만 있으면 됩니다.
const A=require('./art.js'),fs=require('fs'),path=require('path');
const [cmd,a,b]=process.argv.slice(2),stop=m=>{console.error(m);process.exit(1)};
const layOf=v=>{if(v&&!A.LAY[v])stop('글자 자리는 top, low, mid 중 하나예요');return v||'top'};
if(cmd=='export'){
  const out=a||'out',put=(n,s)=>fs.writeFileSync(path.join(out,n+'.svg'),s+'\n');fs.mkdirSync(out,{recursive:true});let n=0;const save=(x,s)=>{put(x,s);n++};
  for(const k in A.T){save(`${k}-cover`,A.seasonArt(k));if(k!='family')save(`${k}-band`,A.seasonArt(k,'band'));save(`${k}-sky`,A.sky(k));save(`${k}-trees`,A.grow(k));save(`${k}-hills`,A.hills(k))}
  [0,1,2,3].forEach(i=>save('family-icon-'+(i+1),A.icon(i)));save('family-edge',A.edge());save('family-back',A.family());
  console.log(`${out} 폴더에 그림 ${n}개를 저장했어요`);
}else if(cmd=='prompt'){
  if(!a)stop('예: node make.js prompt example.json top');
  const info=JSON.parse(fs.readFileSync(a,'utf8')),i=info.way||0;console.log(A.prompt(info,layOf(b),A.WAYS[i%A.WAYS.length],A.MOOD[(info.mood||0)%A.MOOD.length]));
}else if(cmd=='check'){
  if(!a)stop('예: node make.js check 새그림.svg');
  const e=A.check(fs.readFileSync(a,'utf8'));if(e.length)stop('고칠 점\n- '+e.join('\n- '));
  console.log('코드 규칙은 모두 맞아요. preview.html에서 글자가 잘 보이는지도 확인하세요.');
}else stop('쓰는 법: node make.js export [폴더] | prompt 내용.json [top|low|mid] | check 그림.svg');
