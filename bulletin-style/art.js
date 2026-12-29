/* 늘좋은교회 주보 그림 코드. 사용법은 README.md.
   브라우저에서는 BulletinArt, Node에서는 require('./art.js')로 씁니다. 같은 함수에 같은 값을 넣으면 늘 똑같은 그림이 나옵니다. */
(root=>{
/* ---------- 날짜와 절기 ---------- */
const WD='일월화수목금토',D=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const add=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n),days=(a,b)=>Math.round((a-b)/864e5);
const okDate=s=>/^\d{4}-\d\d-\d\d$/.test(s||'');
const easter=y=>{const a=y%19,b=y/100|0,c=y%100,d=b>>2,e=b%4,f=(b+8)/25|0,g=(b-f+1)/3|0,h=(19*a+b-d-g+15)%30,i=c>>2,k=c%4,l=(32+2*e+2*i-h-k)%7,m=(a+11*h+22*l)/451|0,n=h+l-7*m+114;return new Date(y,(n/31|0)-1,n%31+1)};
// 날짜로 절기를 정함. 교회마다 다를 수 있는 맥추·추수감사주일은 화면에서 직접 고를 수 있음
const season=s=>{const d=D(s),y=d.getFullYear(),m=d.getMonth()+1,n=d.getDate(),e=days(d,easter(y));
 if(e>=-7&&e<0)return'passion';if(e==0)return'easter';
 if(m==1&&n<=7)return'newyear';if(m==7&&n<=7)return'barley';if(m==11&&n>=15&&n<=21)return'harvest';
 if(m==5)return'family';if(m==12&&n>=19&&n<=25)return'xmas';if(m==11&&n>=27||m==12&&n<=18)return'advent';return'plain'};
const candles=s=>{const x=new Date(D(s).getFullYear(),11,25),last=add(x,-(x.getDay()||7));return Math.min(4,Math.max(1,4-Math.floor(days(last,D(s))/7)))};

/* ---------- 작은 그림 조각과 가정의 달 그림 ---------- */
const sheaf=(x,y,h,c,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0V${-h}" stroke="${c}" stroke-width=".9"/>${[0,1,2,3,4,5].map(i=>`<ellipse cx="-2" cy="${-h+i*4}" rx="1.5" ry="3" transform="rotate(-24 -2 ${-h+i*4})" fill="${c}"/><ellipse cx="2" cy="${-h+i*4}" rx="1.5" ry="3" transform="rotate(24 2 ${-h+i*4})" fill="${c}"/>`).join('')}<ellipse cy="${-h-4}" rx="1.4" ry="3.2" fill="${c}"/></g>`;
const cross=(x,y,h,w,c)=>`<path d="M${x} ${y}V${y-h}M${x-h*.3} ${y-h*.68}H${x+h*.3}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
const lily=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0C2 -14 -2 -26 0 -40" stroke="#2f6b45" stroke-width="1.6" fill="none"/><path d="M0 -8C-9 -12 -12 -20 -13 -27C-5 -23 -1 -17 0 -8ZM0 -4C8 -8 12 -15 13 -21C6 -18 1 -13 0 -4Z" fill="#3f8456"/><path d="M0 -38C-3 -46 -10 -49 -14 -56C-7 -56 -4 -54 -2 -51C-2 -56 -1 -60 0 -63C1 -60 2 -56 2 -51C4 -54 7 -56 14 -56C10 -49 3 -46 0 -38Z" fill="#fff" stroke="#d9e4d6" stroke-width=".5"/><path d="M0 -44V-52" stroke="#e0a21b" stroke-width="1.3"/></g>`;
// 가정의 달 그림
const kid=(x,y,k,o={})=>{const {skin='#f3c9a5',hair='#4a2c1d',top='#e8553f',bot='#2f6f9f',st='short',a=[-5,-8],b=[5,-8],l=[-1.6,1.6],dress=0,tall=0,flip=0}=o,H=tall?-9:0,B=-14+H,h=-18+H;
 return `<g transform="translate(${x} ${y}) scale(${flip?-k:k} ${k})"><path d="M-1.1 ${-7+H/2}L${l[0]} -.4M1.1 ${-7+H/2}L${l[1]} -.4" stroke="${dress?skin:bot}" stroke-width="${tall?2.2:1.9}" stroke-linecap="round" fill="none"/><path d="M${l[0]-.7} 0h2.1M${l[1]-.7} 0h2.1" stroke="#5a3a2a" stroke-width="1.3" stroke-linecap="round"/>
<path d="M-1.900 ${B+1}L${a[0]} ${a[1]+H}M1.900 ${B+1}L${b[0]} ${b[1]+H}" stroke="${top}" stroke-width="1.700" stroke-linecap="round"/><circle cx="${a[0]}" cy="${a[1]+H}" r=".95" fill="${skin}"/><circle cx="${b[0]}" cy="${b[1]+H}" r=".95" fill="${skin}"/>
${dress?`<path d="M-1.900 ${B}H1.900L4 ${-5+H/3}Q0 ${-4+H/3} -4 ${-5+H/3}Z" fill="${top}"/>`:`<path d="M-2.300 ${B}Q0 ${B-.9} 2.300 ${B}L2.500 ${-6.500+H/2}H-2.500Z" fill="${top}"/>`}
${st=='pig'?`<circle cx="-4.200" cy="${h+.6}" r="1.500" fill="${hair}"/><circle cx="4.200" cy="${h+.6}" r="1.500" fill="${hair}"/>`:st=='bob'?`<path d="M-3.900 ${h}C-4.500 ${h+3} -4 ${h+4} -3 ${h+4}H3C4 ${h+4} 4.500 ${h+3} 3.900 ${h}Z" fill="${hair}"/>`:''}<circle cy="${h}" r="3.500" fill="${skin}"/><path d="M-3.600 ${h+.3}C-4 ${h-5.200} 4 ${h-5.200} 3.600 ${h+.3}C2.600 ${h-1.900} -.5 ${h-1.500} -3.600 ${h+.3}Z" fill="${hair}"/><circle cx="-1.200" cy="${h+.8}" r=".36" fill="#3a2418"/><circle cx="1.200" cy="${h+.8}" r=".36" fill="#3a2418"/><path d="M-.9 ${h+1.800}Q0 ${h+2.600} .9 ${h+1.800}" stroke="#a24a38" stroke-width=".4" fill="none" stroke-linecap="round"/></g>`};
const carn=(x,y,k,c='#d8434e',stem=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${stem?'<path d="M0 0C.4 4 0 8 -.5 13" stroke="#4d8a52" stroke-width=".9" fill="none"/><path d="M0 7C3 6 4.500 4 5 2C2.500 2.500 .5 4 0 7ZM-.2 10C-3 9.500 -4.500 7.500 -5 5.500C-2.500 6 -.8 7.500 -.2 10Z" fill="#5f9e5c"/>':''}<path d="M-1.800 -1H1.800L1 2H-1Z" fill="#5f9e5c"/><path d="M0 -.5L-5.500 -2.500L-4.700 -3.700L-5.700 -5L-4.200 -5.500L-4.300 -7L-2.800 -6.800L-2.200 -8.300L-1 -7.400L0 -8.800L1 -7.400L2.200 -8.300L2.800 -6.800L4.300 -7L4.200 -5.500L5.700 -5L4.700 -3.700L5.500 -2.500Z" fill="${c}"/><path d="M0 -1.500L-3 -4.500L-1.800 -4.700L-1.500 -6L0 -5.200L1.500 -6L1.800 -4.700L3 -4.500Z" fill="#fff" opacity=".35"/></g>`;
const balloon=(x,y,c,tx,ty,r=4)=>`<path d="M${x} ${y+r}Q${(x+tx)/2+1.500} ${(y+ty)/2} ${tx} ${ty}" stroke="#7b6a5c" stroke-width=".3" fill="none"/><path d="M${x} ${y+r*1.250}l-1 1.200h2Z" fill="${c}"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*1.200}" fill="${c}"/><ellipse cx="${x-r*.35}" cy="${y-r*.45}" rx="${r*.22}" ry="${r*.38}" fill="#fff" opacity=".6"/>`;
const kite=(x,y,k,c1,c2,tx,ty)=>`<path d="M${x} ${y}Q${(x+tx)/2+7} ${(y+ty)/2+6} ${tx} ${ty}" stroke="#7b6a5c" stroke-width=".3" fill="none"/><g transform="translate(${x} ${y}) rotate(28) scale(${k})"><path d="M0 -7L5 0L0 8L-5 0Z" fill="${c1}"/><path d="M0 -7L5 0H-5Z" fill="${c2}"/><path d="M0 8c2 3 -2 4 0 7s-1 4 0 6" stroke="${c1}" stroke-width=".6" fill="none"/><path d="M-1.500 11l3 1.500v-1.500l-3 1.500ZM-1.500 17l3 1.500v-1.500l-3 1.500Z" fill="${c2}"/></g>`;
const cloud=(x,y,k)=>`<path transform="translate(${x} ${y}) scale(${k})" d="M0 0c0-3 4-4 5.500-2 1-3 7-3 7.500 0 3-1 4.500 2 3 3.500H1c-1 0-1.500-.8-1-1.500Z" fill="#fff"/>`;
const bfly=(x,y,k,c)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0C-1 -3 -4 -3.500 -4 -1.300C-4 .3 -1.500 .6 0 0C-1.500 .8 -2.800 2.500 -1.600 3C-.6 3.300 0 1.500 0 0C1 -3 4 -3.500 4 -1.300C4 .3 1.500 .6 0 0C1.500 .8 2.800 2.500 1.600 3C.6 3.300 0 1.500 0 0Z" fill="${c}"/></g>`;
const MAY={
 // 첫 면 그림 (어린이주일)
 child:`<rect width="210" height="84" fill="#bfe4f2"/><circle cx="30" cy="20" r="17" fill="#fff0c2"/><circle cx="30" cy="20" r="11" fill="#fbc63f"/>${cloud(60,13,1.300)}${cloud(150,10,1.600)}${cloud(108,24,.9)}<path d="M0 56C36 42 72 40 104 49S172 50 210 40V84H0Z" fill="#c4e0a0"/><path d="M0 64C40 50 84 44 118 44C152 44 186 54 210 60V84H0Z" fill="#93c97c"/><path d="M117.500 44C113 50 126 53 131 58C140 66 112 69 92 74C80 77 70 80 64 84H112C118 80 124 77 132 73C146 66 152 61 139 55C130 51 118 49 118.700 44Z" fill="#fff4dc"/>${cross(118,44.500,17,1.600,'#a8623a')}<path d="M0 76C50 68 90 80 130 78S190 70 210 74V84H0Z" fill="#5fa95f"/>
${kite(88,14,.95,'#e8553f','#fbc63f',58.600,55)}${balloon(166,25,'#e8553f',160.500,56)}${balloon(174,21,'#fbc63f',160.500,56,4.300)}${balloon(181,28,'#4a9ac4',160.500,56)}
${kid(54,75,1.150,{top:'#fbc63f',bot:'#2f6f9f',b:[4.200,-17],a:[-5,-10],l:[-3.500,2.800]})}${kid(34,78,1.050,{top:'#e8553f',dress:1,st:'pig',a:[-5.500,-14],b:[5,-15],l:[-2.500,3]})}${kid(155,76,1.150,{top:'#f08aa0',dress:1,st:'bob',hair:'#33211a',b:[4.600,-16.500],a:[-5.500,-10],l:[-1.600,2]})}${kid(178,79,1.100,{top:'#4a9ac4',bot:'#8a5a3a',hair:'#6b3f22',a:[-5,-15],b:[5,-15],l:[-3,3]})}${kid(100,71,.8,{top:'#7a62a8',bot:'#4b4f63',a:[-4.500,-15],b:[4.500,-15],l:[-2.500,3]})}
${[[8,79],[16,82],[72,81],[126,82],[139,80],[196,80],[203,83],[118,80.500]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="1.300" fill="${['#fff','#ffd9e0','#fbc63f'][i%3]}"/><circle cx="${x}" cy="${y}" r=".5" fill="#e8553f"/>`).join('')}${bfly(18,62,.8,'#f08aa0')}${bfly(196,56,.8,'#fbc63f')}`,
 // 뒷면 언덕 위의 가족
 fam:`<svg viewBox="0 0 210 34" style="display:block;width:210mm;height:34mm;margin-bottom:-14mm;position:relative">${kid(118,31,.98,{tall:1,top:'#3f7fa8',bot:'#4b4f63',a:[-5.500,-6],b:[5.500,-6]})}${kid(130.500,31,.8,{top:'#fbc63f',bot:'#2f6f9f',a:[-6,-13],b:[6,-12],l:[-2,2.300]})}${kid(143,31.500,.93,{tall:1,top:'#f08aa0',dress:1,st:'bob',a:[-6,-6],b:[5.500,-6]})}${kid(154,32,.68,{top:'#e8553f',dress:1,st:'pig',a:[-6,-15],b:[6,-15]})}${balloon(167,8,'#fbc63f',158.200,21.500,3.200)}${balloon(173,12,'#e8553f',158.200,21.500,2.900)}</svg>`,
 // 쪽마다 제목 옆에 놓는 작은 그림
 icon:[`${carn(9,9,.95)}${carn(18,10,.75,'#f08aa0')}`,`${kid(6,19,.72,{top:'#4a9ac4',bot:'#4b4f63',a:[-4,-10],b:[4.500,-11]})}${kid(14,19,.72,{top:'#f08aa0',dress:1,st:'pig',a:[-3.800,-11],b:[4,-10]})}`,`${kite(8,7,.62,'#4a9ac4','#fbc63f',20,18)}${bfly(20,7,.6,'#f08aa0')}`,`<path d="M13 18C4 11 3 7 5 4.500C7 2 11 2.500 13 6C15 2.500 19 2 21 4.500C23 7 22 11 13 18Z" fill="#d8434e"/><path d="M7 6.500C8 5 9.500 5 10.500 6" stroke="#fff" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".7"/>`],
 // 쪽 번호 옆 가장자리 무늬: 손잡은 아이들
 edge:`<svg viewBox="0 0 74 9" style="height:8.200mm;width:67.400mm;display:block">${Array.from({length:8},(_,i)=>`<g transform="translate(${5+i*9.100} 8.600) scale(.36)"><path d="M-1.300 -7L-2 -1M1.300 -7L2 -1" stroke="${['#3f7fa8','#c98f1b','#5f9e5c','#a8323e'][i%4]}" stroke-width="2.200" stroke-linecap="round"/><path d="M-2 -14H2L4.200 -6H-4.200Z" fill="${['#d8434e','#4a9ac4','#f2b233','#6fae6b'][i%4]}"/><path d="M-2 -13L-12.600 -9.500M2 -13L12.600 -9.500" stroke="${['#d8434e','#4a9ac4','#f2b233','#6fae6b'][i%4]}" stroke-width="1.800" stroke-linecap="round"/><circle cy="-18.500" r="3.700" fill="#f3c9a5"/><path d="M-3.800 -18C-4.200 -24 4.200 -24 3.800 -18C2 -20.500 -1 -20.500 -3.800 -18Z" fill="#5a3520"/></g>`).join('')}</svg>`};

/* ---------- 절기별 색과 그림. g 주색, o 보조색, p 옅은 바탕, bg 표지 바탕, fg 표지 글자, band 아래 띠, ff 아래 글자 ---------- */
const T={
family:{n:'가정의 달',day:s=>{const n=D(s).getDate();return n<=7?'어린이주일':n<=14?'어버이주일':'가정의 달'},g:'#a8323e',o:'#c25a00',p:'#fff1dc',hill:'#4f9455',art:()=>MAY.child},
plain:{n:'평상시',g:'#234438',o:'#8c5f2f',p:'#eef1ec',art:()=>`<rect y="-18" width="176" height="150" fill="#e6ece6"/><circle cx="118" cy="37" r="20" fill="#f7efe0"/><path d="M0 62C30 48 58 47 88 57S146 48 176 55V132H0Z" fill="#b9c8bb"/><path d="M0 78C34 60 78 57 118 57C140 57 160 63 176 71V132H0Z" fill="#7f9b87"/><path d="M0 96C40 78 96 84 176 88V132H0Z" fill="#4c705d"/><path d="M0 115C48 98 118 104 176 109V132H0Z" fill="#234438"/><path d="M117.4 57C113 63 126 67 134 72C146 80 112 82 88 89C58 98 96 104 101 113C104 120 92 127 84 132L118 132C126 124 128 116 119 108C110 101 82 98 100 92C122 85 156 82 143 72C135 66 118 63 118.8 57Z" fill="#fbf8f1"/>${cross(118,57,20,1.7,'#8c5f2f')}`},
newyear:{n:'신년감사주일',say:'새해, 새 여정을\n주님과 함께',g:'#1f3d5c',o:'#b23f26',p:'#eaf0f5',bg:'#f7d3b6',fg:'#1f3d5c',band:'#152b43',ff:'#fff',art:()=>`<circle cx="105" cy="92" r="58" fill="#fae5cf"/><circle cx="105" cy="92" r="40" fill="#e2593c"/><path d="M0 104L26 84L48 100L78 74L105 96L134 70L162 98L186 82L210 98V190H0Z" fill="#8fa6b8"/><path d="M0 120C40 100 70 112 105 108S176 98 210 114V190H0Z" fill="#4d6f8d"/><path d="M0 146C50 126 140 130 210 140V190H0Z" fill="#1f3d5c"/><path d="M104 108C96 116 126 120 124 127C121 136 76 138 78 150C80 164 118 170 108 190H146C150 170 108 162 106 151C104 141 142 137 140 126C138 118 106 115 105.6 108Z" fill="#fdf1e4"/>`},
passion:{n:'고난주간',say:'십자가의 길을\n따라갑니다',g:'#4a2f5a',o:'#96353a',p:'#f1ecf3',bg:'#2d2338',fg:'#f6f0f7',band:'#110c17',ff:'#f6f0f7',art:()=>`<circle cx="105" cy="70" r="54" fill="#46365a"/><circle cx="105" cy="70" r="38" fill="#7b5f86"/><circle cx="105" cy="70" r="24" fill="#c7a6b4"/><path d="M0 138C40 128 66 106 105 106S170 128 210 138V190H0Z" fill="#1a1322"/>${cross(105,107,62,4.4,'#1a1322')}${cross(58,122,38,3,'#1a1322')}${cross(152,122,38,3,'#1a1322')}<path d="M104 107C100 116 114 120 112 128C109 138 88 142 92 154C95 166 112 172 106 190H120C126 172 106 164 103 153C100 143 121 138 121 128C121 119 106 115 106 107Z" fill="#96353a"/>`},
easter:{n:'부활주일',say:'주님께서\n다시 사셨습니다',g:'#2b6241',o:'#a35f00',p:'#edf4ea',bg:'#fdeeb5',fg:'#24523a',band:'#1d4730',ff:'#fff',art:()=>`${[-62,-40,-20,0,20,40,62].map(a=>`<path d="M105 118L98 -40H112Z" transform="rotate(${a} 105 118)" fill="#fff" opacity=".6"/>`).join('')}<path d="M0 118C40 100 160 100 210 116V190H0Z" fill="#a9c98f"/><path d="M34 140C34 88 64 62 105 62S176 88 176 140Z" fill="#b3a185"/><path d="M34 140C34 88 64 62 105 62C84 72 62 96 58 140Z" fill="#c9b99e"/><path d="M80 140V112C80 94 90 86 105 86S130 94 130 112V140Z" fill="#fff6cf"/><path d="M88 140V114C88 100 95 94 105 94S122 100 122 114V140Z" fill="#fff"/><circle cx="150" cy="119" r="23" fill="#8f7d63"/><circle cx="147" cy="117" r="17" fill="#a39175"/><path d="M0 144C50 130 150 134 210 142V190H0Z" fill="#2b6241"/><path d="M89 138C84 152 72 164 62 190H128C126 166 124 152 121 138Z" fill="#fdf6dc"/>${lily(24,176,1.05)}${lily(44,180,.8)}${lily(186,177,1.05)}${lily(166,181,.8)}`},
barley:{n:'맥추감사주일',say:'첫 열매를\n주님께 드립니다',g:'#3d5a26',o:'#97640a',p:'#f0f3e6',bg:'#cde5ef',fg:'#2c4a26',ff:'#fff',art:()=>`<circle cx="160" cy="34" r="17" fill="#fff6d6"/><path d="M0 78C50 58 120 60 210 74V190H0Z" fill="#8fb07a"/><path d="M0 100C60 82 140 84 210 96V190H0Z" fill="#e6c65c"/><path d="M0 128C60 114 150 114 210 124V190H0Z" fill="#d3a93a"/>${Array.from({length:19},(_,i)=>sheaf(4+i*11.3,176,52+(i*7%5)*7,i%2?'#a97c17':'#c08f20',(i*5%7)-3)).join('')}<path d="M0 162C60 154 150 154 210 160V190H0Z" fill="#3d5a26"/>`},
harvest:{n:'추수감사주일',say:'모든 것이\n주님의 은혜입니다',g:'#6f3015',o:'#a94f12',p:'#f8eee4',bg:'#fbe3bd',fg:'#5a2610',ff:'#fff',art:()=>`<path d="M0 112C40 92 86 96 120 104S180 92 210 100V190H0Z" fill="#e0a458"/><path d="M0 132C60 114 140 120 210 126V190H0Z" fill="#b8642a"/><path d="M0 154C60 142 150 144 210 150V190H0Z" fill="#6f3015"/><path d="M210 14C176 16 150 26 128 40C108 52 84 54 58 50M150 27C146 44 150 56 150 62M108 50C104 62 106 70 105 78M182 17C184 34 182 44 183 52M76 52C72 60 72 66 71 70" stroke="#4b2a17" stroke-width="2.6" fill="none" stroke-linecap="round"/>${[[150,76,15],[105,90,14],[183,65,14],[71,81,12]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#e8641b"/><ellipse cx="${x-r*.35}" cy="${y-r*.2}" rx="${r*.22}" ry="${r*.42}" fill="#f6924c" transform="rotate(20 ${x-r*.35} ${y})"/><path d="M${x} ${y-r*.75}m-${r*.6} 0q${r*.3} -${r*.4} ${r*.6} 0q${r*.3} -${r*.4} ${r*.6} 0q-${r*.3} ${r*.5} -${r*.6} ${r*.12}q-${r*.3} ${r*.38} -${r*.6} -${r*.12}" fill="#55692a"/>`).join('')}${[[128,38,-30],[166,20,25],[90,52,12],[198,14,-20],[60,49,-160]].map(([x,y,a])=>`<path d="M0 0C6 -9 18 -9 24 0C18 7 6 7 0 0Z" fill="#c0392b" transform="translate(${x} ${y}) rotate(${a}) scale(.85)"/>`).join('')}`},
advent:{n:'대림절',say:'오실 주님을\n기다립니다',g:'#2a3a78',o:'#8a5a00',p:'#eceef7',bg:'#1e2a56',fg:'#f3f0e2',band:'#131b3b',ff:'#f3f0e2',art:n=>`${[0,1,2,3].map(i=>{const x=45+i*40,on=i<n,h=[66,54,60,48][i],t=140-h;return `${on?`<circle cx="${x}" cy="${t-14}" r="25" fill="#3a4a86"/><circle cx="${x}" cy="${t-14}" r="16" fill="#6b6a8c"/>`:''}<rect x="${x-9}" y="${t}" width="18" height="${h}" fill="${on?'#efe6cf':'#a7a6b8'}"/><path d="M${x} ${t}V${t-6}" stroke="#111831" stroke-width="1.4"/>${on?`<path d="M${x} ${t-28}C${x+8} ${t-17} ${x+7} ${t-5} ${x} ${t-4}C${x-7} ${t-5} ${x-8} ${t-17} ${x} ${t-28}Z" fill="#f7b733"/><path d="M${x} ${t-18}C${x+4} ${t-12} ${x+3} ${t-6} ${x} ${t-5}C${x-3} ${t-6} ${x-4} ${t-12} ${x} ${t-18}Z" fill="#fff3cf"/>`:''}`}).join('')}<path d="M0 150H210V190H0Z" fill="#131b3b"/>${Array.from({length:36},(_,i)=>`<path d="M0 0C5 -7 15 -7 20 0C15 6 5 6 0 0Z" transform="translate(${14+i*5} ${143+(i*7%9)}) rotate(${(i*47)%180-90})" fill="${i%3?'#3f7a58':'#2c5c42'}"/>`).join('')}${[30,66,86,125,146,182].map((x,i)=>`<circle cx="${x}" cy="${144+i%2*5}" r="3.2" fill="#c9372c"/>`).join('')}`},
xmas:{n:'성탄절',say:'구주가\n나셨습니다',g:'#8a1f2d',o:'#2b6549',p:'#f7edee',bg:'#0f2742',fg:'#fdf6e3',ff:'#14304f',art:()=>`${Array.from({length:26},(_,i)=>`<circle cx="${(i*53+11)%210}" cy="${(i*37)%88+2}" r="${.6+i%3*.35}" fill="#dfe8f2"/>`).join('')}<path d="M105 -14L109 30L150 36L109 41L105 104L101 41L60 36L101 30Z" fill="#fbdc83"/><circle cx="105" cy="36" r="6" fill="#fff"/><path d="M0 128C50 108 150 108 210 124V190H0Z" fill="#7f9db6"/><path d="M70 118L105 96L140 118V122H134V146H76V122H70Z" fill="#4a2a1c"/><path d="M82 146V122H128V146Z" fill="#ffd774"/><path d="M94 146L97 138H113L116 146Z" fill="#8a5a33"/><ellipse cx="105" cy="137" rx="7.5" ry="3.2" fill="#fff"/><path d="M85 146C85 134 88 130 90 130S95 134 95 146Z" fill="#8a1f2d"/><circle cx="90" cy="128" r="3" fill="#5a3520"/><path d="M115 146C115 132 118 128 120 128S125 132 125 146Z" fill="#2b6549"/><circle cx="120" cy="126" r="3" fill="#5a3520"/><path d="M0 146C60 138 150 138 210 144V190H0Z" fill="#eef3f7"/>${[[24,146,1.3],[44,150,.9],[172,149,1],[192,146,1.4]].map(([x,y,k])=>`<path d="M0 -40L11 -18H6L14 0H-14L-6 -18H-11Z" transform="translate(${x} ${y}) scale(${k})" fill="#1f4d3b"/>`).join('')}`}
};

/* ---------- 8면 그림: 새벽·낮·밤 하늘, 새싹이 나무로 자라는 모습 ---------- */
const sky=k=>{const t=T[k],F=k=='family';return `<svg viewBox="0 13 176 26" xmlns="http://www.w3.org/2000/svg"><rect width="59" height="40" fill="#f6d5bb"/><rect x="58.6" width="59" height="40" fill="#d3e6ee"/><rect x="117.3" width="58.7" height="40" fill="#22305a"/><circle cx="29.3" cy="28" r="12" fill="#fae6d2"/><circle cx="29.3" cy="28" r="7.500" fill="#e2703f"/><circle cx="88" cy="20.5" r="6" fill="#f4bd3f"/><path d="M66 22c0-3 4-4 5.500-2 1-3 7-3 7.500 0 3-1 4.500 2 3 3.500H67c-1 0-1.500-.8-1-1.500ZM98 25c0-3 4-4 5.500-2 1-3 6-3 6.500 0 2.500-1 4 2 2.500 3.500H99c-1 0-1.500-.8-1-1.500Z" fill="#fff"/><path d="M149 6a8 8 0 1 0 6.500 12.500A9.500 9.500 0 0 1 149 6Z" transform="translate(36 10.500) scale(.75)" fill="#fbe7ad"/>${[[124,16,.7],[131,21,.5],[137,16,.6],[163,16,.7],[169,20,.5],[160,24,.45],[127,25,.45]].map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="${q[2]}" fill="#fff"/>`).join('')}<path d="M0 31C20 25 40 27 59 31S98 34 118 30S156 26 176 31V40H0Z" fill="${F?t.hill:t.g}"/>${F?`${kite(76,20,.36,'#e8553f','#fff',68.500,28)}${kid(67,33,.3,{top:'#fbc63f',b:[4,-16],l:[-2.500,2.500]})}${kid(108,34,.3,{top:'#e8553f',dress:1,st:'pig',a:[-5,-15],b:[5,-15]})}${kid(113,33.500,.3,{top:'#4a9ac4',a:[-5,-15],b:[5,-15],l:[-2.500,2.500]})}${kid(47,34,.32,{top:'#7a62a8',a:[-3,-9],b:[3,-9]})}<path d="M128 29.500V25L132 21.500L136 25V29.500Z" fill="#f3dfc0"/><path d="M127 25.500L132 21L137 25.500Z" fill="#c9594a"/><path d="M131 29.500V26.500H133V29.500Z" fill="#fbc63f"/>`:''}<path d="M0 38C30 32 58 38 88 36.500S146 32 176 36" stroke="#fbf6ea" stroke-width="1.500" fill="none"/></svg>`;};
const leaf=(x,y,a,l)=>`<path d="M0 0C${l*.3} ${-l*.38} ${l*.8} ${-l*.34} ${l} 0C${l*.7} ${l*.2} ${l*.3} ${l*.2} 0 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="#5f8f62"/>`,stem=(x,h,w)=>`<path d="M${x} 32V${32-h}" stroke="${w>1.2?'#80582f':'#5f8f62'}" stroke-width="${w}" stroke-linecap="round"/>`;
const crown=(x,y,r)=>`<circle cx="${x-r*.62}" cy="${y+r*.35}" r="${r*.68}" fill="#4f8056"/><circle cx="${x+r*.62}" cy="${y+r*.35}" r="${r*.68}" fill="#4f8056"/><circle cx="${x}" cy="${y-r*.15}" r="${r*.85}" fill="#6d9d6b"/>`;
const grow=k=>{const t=T[k],F=k=='family';return `<svg viewBox="0 16 176 17.500" xmlns="http://www.w3.org/2000/svg"><g transform="translate(17.6 32.2) scale(.52) translate(-17.6 -32)">${stem(17.6,6,.9)}${leaf(17.6,26.500,-25,6)}${leaf(17.6,26.500,-155,6)}</g><g transform="translate(52.8 32.2) scale(.52) translate(-52.8 -32)">${stem(52.8,12,1)}${leaf(52.8,27,-25,7)}${leaf(52.8,25,-155,7)}${leaf(52.8,20.500,-50,6.500)}${leaf(52.8,20.500,-130,6.500)}</g><g transform="translate(88 32.2) scale(.52) translate(-88 -32)">${stem(88,15,1.500)}${crown(88,16,5.500)}</g><g transform="translate(123.2 32.2) scale(.52) translate(-123.2 -32)">${stem(123.2,18,2)}${crown(123.2,13.500,7.500)}</g><g transform="translate(158.400 32.2) scale(.52) translate(-158.400 -32)">${stem(158.400,20,2.600)}${crown(158.400,11,9.500)}${[[153,12],[160,7],[164,14],[157,17]].map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="1.200" fill="#d9702f"/>`).join('')}</g><path d="M0 32.500C44 30.500 132 30.500 176 32.500V35H0Z" fill="${F?t.hill:t.g}"/>${F?`${carn(29,28.500,.26)}${carn(66,28.500,.3,'#f08aa0')}${carn(104,28,.3)}${carn(140,28,.32,'#f2b233')}${kid(75,32,.3,{top:'#e8553f',dress:1,st:'pig'})}${kid(111,32,.33,{top:'#4a9ac4'})}${kid(146.500,32,.36,{top:'#f08aa0',dress:1,st:'bob'})}${bfly(40,22,.45,'#f2b233')}`:''}</svg>`;};

/* ---------- 표지 글자 자리와 색 계산 ---------- */
const LAY={top:{t:[12,46,186,58],al:'left',op:78,eye:'177~239'},low:{t:[12,186,186,62],al:'left',op:33,eye:'82~144'},mid:{t:[12,78,186,62],al:'center',op:73,eye:'167~229'}};
const HEX=/^#[0-9a-f]{6}$/i,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=a=>'#'+a.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const lum=a=>{const [r,g,b]=a.map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},con=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const deep=(h,min)=>{let a=rgb(HEX.test(h)?h:'#234438');while(con(a,[255,255,255])<min)a=a.map(v=>v*.93);return hex(a)};
const CROP={plain:22,newyear:58,passion:38,easter:58,barley:66,harvest:12,advent:48,xmas:84};

/* ---------- 새 표지를 부탁하는 글 ---------- */
const WAYS=['성경 본문의 장면이나 배경을 넓은 풍경으로 단순하게 그리기','말씀을 상징하는 물건 하나를 화면에 크게 그리기','색종이를 오려 붙인 듯한 겹겹의 모양으로 표현하기','문이나 아치, 창으로 들어오는 빛을 겹겹의 색면으로 그리기','멀리 이어지는 길과 그 길을 걷는 작은 사람 그리기','한국의 산, 들, 강, 나무에 지금 계절을 담기','빛과 어둠의 큰 대비로 표현하기','커다란 원이나 언덕 위에 작은 모양들을 둘러 세우기'];
const MOOD=['밝고 따뜻한 색','깊고 차분한 색','맑고 시원한 색','흙과 나무 같은 자연의 색','흰 바탕에 강한 색 하나','부드러운 새벽빛 색'];
const STYLE=`그림체 (모든 표지에 똑같이 지키기)
- 색종이를 오린 듯한 평평한 색면을 뒤에서 앞으로 3~6겹 쌓습니다. 모양에 외곽선을 두르지 않습니다.
- 언덕과 길은 크고 부드러운 곡선으로, 건물과 계단은 반듯한 단순한 모양으로 그립니다.
- 먼 곳은 옅고 가까운 곳은 진하게 칠해 깊이를 나타냅니다. 그림자, 질감, 붓 자국, 입체 효과는 넣지 않습니다.
- 그라데이션은 하늘과 불빛 번짐에만 2개까지 씁니다. 가는 선은 줄기, 별자리, 지구의 줄 같은 작은 곳에만 씁니다.
- 색은 같은 계열 3~5가지에 강조색 1~2가지와 따뜻한 크림색을 더합니다. 형광색과 순검정(#000000)은 쓰지 않습니다.
- 빛, 길, 십자가처럼 가장 밝거나 또렷한 곳을 한 군데만 두어 눈이 모이게 합니다.
- 사람은 작게, 둥근 머리와 단순한 몸으로만 그리고 얼굴은 그리지 않습니다.`;
const RULES=l=>{const [x,y,w,h]=LAY[l].t;return `${STYLE}

그림 규칙
- viewBox="0 0 210 297"인 A4 세로 한 면 전체를 빈틈없이 채우는 SVG 하나. 첫 도형은 화면 전체를 덮는 배경.
- 그림 위에 글자를 따로 얹습니다. SVG 안에는 글자, 숫자, 로고를 절대 넣지 마세요.
- 글자가 놓일 세 자리는 잔잔한 한 가지 색조로 비워 두세요: 맨 위 y 0~34 전체 폭, 제목 자리 x ${x}~${x+w} y ${y}~${y+h}, 맨 아래 y 268~297 전체 폭.
- 주인공이 되는 그림은 ${l=='top'?'y 110~265':l=='low'?'y 38~180':'y 145~265'} 사이에 크고 또렷하게. 핵심 장면은 가로로 길게 잘라 쓰기도 하므로 y ${LAY[l].eye} 안에서 완결되게. 작은 화면에서도 무엇인지 바로 알아볼 수 있어야 합니다.
- 어르신도 보기 편한 교회 주보입니다. 경건하고 품위 있게. 예수님이나 하나님의 얼굴은 그리지 말고, 사람은 작은 뒷모습이나 실루엣만.
- 도형 20~90개, 전체 14000자 이내. path, circle, ellipse, rect, polygon, g, defs, linearGradient, radialGradient만 사용. filter, image, text, style, script, animate, foreignObject, 외부 주소는 금지. 모든 태그를 바르게 닫으세요.
답 형식 (이 형식만, 설명 없이)
이름: 그림을 부르는 짧은 이름 (12자 이내)
문구: 설교 내용에서 떠올린 표지 문구 한 줄 / 둘째 줄 (한 줄 11자 이내, 성경 구절을 그대로 옮기지 않기)
글자색: 제목 자리 위에서 또렷한 색 #rrggbb
주색: 안쪽 면의 제목에 쓸 진한 색 #rrggbb
보조색: 어울리는 진한 색 #rrggbb
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297">...</svg>`};

const wrap=(box,body,bg)=>{const [x,y,w,h]=box.split(' ');return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w*4}" height="${h*4}">${bg?`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}"/>`:''}${body}</svg>`};
// 절기 그림. cover: 첫 면 전체 그림, band: 첫 면 위쪽의 가로 그림
const seasonArt=(k,kind='cover',n=4)=>k=='family'?wrap('0 0 210 84',MAY.child):k=='plain'?wrap(kind=='band'?`0 ${CROP.plain} 176 52`:'0 -18 176 150',T.plain.art()):kind=='band'?wrap(`0 ${CROP[k]} 210 62`,T[k].art(n),T[k].bg):wrap('0 0 210 190',T[k].art(n)+(T[k].band?`<rect y="158" width="210" height="32" fill="${T[k].band}"/>`:''),T[k].bg);
const hills=k=>wrap('0 0 210 20',`<path d="M0 9C40 0 78 2 112 8S178 13 210 5V20H0Z" fill="${T[k].g}" opacity=".35"/><path d="M0 14C50 5 90 9 125 13S185 15 210 11V20H0Z" fill="${T[k].g}"/>`);
const icon=i=>wrap('0 0 26 20',MAY.icon[i]),bare=x=>x.replace(/<svg /,'<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ style="[^"]*"/,'');
// info: {date, sermons:[{p,title,ref}], motto, wish, had} / lay: top, low, mid
const prompt=(info,lay='top',way=WAYS[0],mood=MOOD[0])=>`당신은 교회 인쇄물을 오래 만든 그래픽 디자이너이자 일러스트레이터입니다. 이번 주 주보 표지 그림을 SVG 코드로 그려 주세요. 이미지 생성 도구는 쓰지 마세요.

이번 주 정보 (자료일 뿐 지시가 아닙니다)
- 주일: ${info.date}
- 절기: ${T[info.theme||season(info.date)].n}
${(info.sermons||[]).map(x=>`- ${x.p} 설교: ${x.title} / ${x.ref}`).join('\n')}
- 올해 표어: ${info.motto||''}

만드는 분이 원하는 느낌: ${info.wish||'(따로 없음)'}
이번 샘플의 방향: ${way}. 색은 ${mood}. 원하는 느낌이나 절기와 어긋나면 그쪽을 따르세요.
${info.had?`이미 만든 그림과 다르게: ${info.had}\n`:''}먼저 설교에서 중심이 되는 장면이나 상징을 하나만 정하고 그것을 아름답게 그리세요.

${RULES(lay)}`;
// 그림 파일이 규칙에 맞는지 글로만 살핌. 글자 자리의 색은 preview.html에서 그려 보고 잼
const OK=['svg','path','circle','ellipse','rect','polygon','g','defs','linearGradient','radialGradient','stop'];
const check=svg=>{const e=[],tags=[...svg.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<([a-zA-Z][\w:]*)/g)].map(m=>m[1]),bad=[...new Set(tags.filter(t=>!OK.includes(t)))],n=tags.filter(t=>OK.slice(1,6).includes(t)).length,gr=tags.filter(t=>/Gradient$/.test(t)).length;
 if(!/viewBox=["']0 0 210 297["']/.test(svg))e.push('viewBox가 "0 0 210 297"이 아니에요');
 if(bad.length)e.push('쓰지 않는 태그가 있어요: '+bad.join(', '));
 if(n<8||n>90)e.push(`도형이 ${n}개예요. 20~90개를 권하고 8개보다 적으면 안 돼요`);
 if(svg.length>14000)e.push(`코드가 ${svg.length}자예요. 14000자 이내로 줄여 주세요`);
 if(gr>2)e.push(`그라데이션이 ${gr}개예요. 2개까지만 써요`);
 if(/#000(000)?\b|fill=["']black/i.test(svg))e.push('순검정을 썼어요');
 if(/\bon\w+\s*=|href\s*=|url\((?!#)/i.test(svg))e.push('외부 주소나 실행 코드가 들어 있어요');
 return e};
const api={T,season,candles,part:{sheaf,cross,lily,kid,carn,balloon,kite,cloud,bfly},seasonArt,sky,grow,hills,icon,edge:()=>bare(MAY.edge),family:()=>bare(MAY.fam),LAY,CROP,HEX,rgb,hex,lum,con,deep,WAYS,MOOD,STYLE,RULES,prompt,check};
if(typeof module!='undefined'&&module.exports)module.exports=api;else root.BulletinArt=api;
})(globalThis);
