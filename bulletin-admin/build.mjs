// 주보 관리자 화면을 체험용 페이지와 같은 코드(jubo-demo/en.html)에서 만듭니다. 배치를 고치면 이것도 다시 실행하세요.
// node bulletin-admin/build.mjs          app/index.html 만들기
// node bulletin-admin/build.mjs --check  다시 만들지 않고 최신인지만 확인
// node bulletin-admin/build.mjs --app    Worker의 APP 값 (커밋한 뒤에, 지금 시험용에만 씀)
// node bulletin-admin/build.mjs --dist   어느 Cloudflare 계정에나 올릴 수 있는 묶음(dist/) 만들기. README의 "다른 계정으로 옮기기"
//      --setup 을 붙이면 처음 설정 주소도 새로 만듦, --site 를 붙이면 홈페이지도 함께 넣음
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { execSync } from 'node:child_process';

const root = new URL('../', import.meta.url), read = (p) => readFileSync(new URL(p, root));
export const build = () => {
  let s = read('jubo-demo/en.html').toString();
  const R = (a, b, n = 1) => { const c = s.split(a).length - 1; if (c !== n) throw new Error(`${c}번 나옴 (${n}번이어야 함): ${a.slice(0, 80)}`); s = s.split(a).join(b); };
  const cut = (a, z, b) => { const i = s.indexOf(a), j = s.indexOf(z, i); if (i < 0 || j < 0) throw new Error('없음: ' + a.slice(0, 80)); s = s.slice(0, i) + b + s.slice(j); };
  const covers = JSON.parse(read('jubo-demo/index.html').toString().match(/^const SAMPLE=(.*);$/m)[1]).samples;

  R('영어 주보 만들기</title>', '주보 관리자</title>'); R('<h1>영어 주보 만들기</h1>', '<h1>주보 관리자</h1>');
  // 실제 내용은 로그인한 뒤에 Worker가 넣음
  cut('const SAMPLE=', '\n', `const SAMPLE="__SAMPLE__",COVERS=${JSON.stringify(covers).replace(/</g, '\\u003c')};adminStart("__ME__");`);
  R('/*OWN*/{}', '"__OWN__"'); R('const local=true?', 'const local=false?'); R('const ONE=true,', 'const ONE=false,');
  R('localStorage', 'adminBox', s.split('localStorage').length - 1);
  R("API='https://evergood-bulletin-english.gocaleb.workers.dev/'", "API='/admin/api/translate'");
  R('<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"></script>\n<script src="pdf.js"></script>\n<script>\n', '<script nonce="__NONCE__" src="qrcode.js"></script>\n<script nonce="__NONCE__" src="pdf.js"></script>\n<script nonce="__NONCE__" src="store.js"></script>\n<script nonce="__NONCE__" src="publish.js"></script>\n<script nonce="__NONCE__">\n');
  R('<button class="btn" id="evnew">새 순서지 만들기</button></div>', '<button class="btn" id="evnew">새 순서지 만들기</button><a class="btn" id="ad-p" href="/admin/people">담당자 관리</a><button type="button" class="btn" id="ad-o">로그아웃</button></div>');
  R('</style></head>\n<body data-tab', `a.btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}a.btn[hidden]{display:none}
#adbar{position:fixed;left:12px;right:12px;bottom:84px;z-index:30;max-width:560px;margin:0 auto;padding:14px 16px;background:var(--pn);color:var(--ink);border:3px solid var(--tm,#234438);border-radius:10px;box-shadow:0 6px 24px #0006;font-size:17px}#adbar[hidden]{display:none}#adbar p{margin:0 0 10px;font-weight:600}#adbar div{display:flex;flex-wrap:wrap;gap:8px}#adbar .btn{min-height:48px}
#pub{width:min(680px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;border:0;border-radius:12px;background:var(--pn);color:var(--ink);font-size:17px;line-height:1.55}#pub::backdrop{background:#000a}#pub>div{padding:20px;display:grid;gap:14px}#pub h2{margin:0;font-size:23px}#pub h3{margin:0 0 4px;font-size:19px}#pub p{margin:0}#pub ul{margin:0;padding:0;list-style:none}#pub li{padding:9px 0;border-top:1px solid var(--ln)}#pub li b{display:block}#pub section>.none{color:var(--mut)}#pub .warn{border:2px solid var(--nd);background:var(--ndb);border-radius:8px;padding:10px 14px}#pub .warn li{border:0;padding:2px 0}#pub label{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px}#pub input{min-height:48px;padding:0 10px;font-size:17px;border:1px solid var(--ln);border-radius:6px;background:var(--fld);color:inherit}#pub .do{position:sticky;bottom:0;background:var(--pn);padding:12px 0 calc(4px + env(safe-area-inset-bottom));border-top:1px solid var(--ln);display:flex;flex-wrap:wrap;gap:10px}#pub .btn{min-height:50px;font-size:17px}#pub .do .main{flex:1 1 220px}#pub .err{color:var(--bad);font-weight:600}#pub .err:empty{display:none}
</style></head>
<body data-tab`);

  // 홈페이지에 올리기 (2026-12-31 사용자 요청): 화면과 보내는 일은 publish.js가 맡고, 여기서는 단추와 주보 내용을 연결함
  R('<button class="btn" id="mk-en">영어 주보 만들기</button>', '<button class="btn" id="mk-en">영어 주보 만들기</button><button class="btn go" id="mk-pub" hidden>홈페이지에 올리기</button>');
  R('aria-controls="gt">PDF 받기</button>', 'aria-controls="gt">PDF · 올리기</button>');
  R('body.ev :is(#bmain,#pickdoc,#new,#print,#book,#mk-en)', 'body.ev :is(#bmain,#pickdoc,#new,#print,#book,#mk-en,#mk-pub)');
  R('if(ONE){startOne();', `adminPublish({doc:()=>doc,late:()=>adminLate(doc.date),same,issue,checks,ready:()=>ready,pdf:async()=>{enOff();flush();if(!$('#sheets').offsetParent)tab('view');else draw();await document.fonts.ready;await new Promise(r=>setTimeout(r,60));return makePDF({pages:[...document.querySelectorAll('#sheets .pg')],title:'늘좋은교회 주보 '+doc.date,sheets:Array.from({length:8},(_,n)=>({w:W4,h:H4,cells:[{n,x:0,y:0,s:1}]}))})}});
if(ONE){startOne();`);
  R('clearTimeout(slow);ready=true;if(touched)flush()};', 'clearTimeout(slow);ready=true;if(touched)flush();adminAgain(k=>{if(docs[k]&&doc.date!=k)open(docs[k]);return doc.date==k})};');

  // 홈페이지에서 펼쳐 보는 성경 내용 (2027-01-02 사용자 요청): 직접 적고, 비워 두면 홈페이지에 성경구절만 나옴. 주보에는 싣지 않음
  R("{ph:'예: 히브리서 4장 14–16절'})).join('')}],", "{ph:'예: 히브리서 4장 14–16절'})+F(`sermons.${x.i}.text`,`${x.p} 성경 내용 (홈페이지용)`,{area:5,ph:'한 절마다 줄을 바꿔 적어 주세요'})).join('')+'<p class=\"hint\">성경 내용은 홈페이지에서 성경구절을 누르면 펼쳐져요. 비워 두면 성경구절만 나오고, 주보에는 실리지 않아요.</p>'}],");
  R("q('s2',`sermons.${x.i}.ref`)}", "q('s2',`sermons.${x.i}.ref`);q('s2',`sermons.${x.i}.text`,1)}");

  // 표지: 새로 그리기는 준비 중으로 알리고, 그려 둔 표지에서 고름 (2026-12-30 사용자 결정)
  cut('<span>이번 주 표지 샘플</span>', '</div>', '<span>표지 모음</span><p class="hint">그려 둔 표지에서 고르세요. 아래 "절기별 그림"에서 골라도 돼요.</p>');
  R("${F('wish','원하는 느낌 (비워 두어도 돼요)',{area:2,ph:'예: 따뜻한 봄 느낌으로, 아이들과 함께하는 주일'})}\n<div id=\"gen\"></div><div class=\"samples\" id=\"samples\"></div>", '<div class="samples" id="samples"></div><div id="gen"></div>');
  R('<summary>기본 그림 쓰기</summary>', '<summary>절기별 그림에서 고르기</summary>');
  R("const n=(doc.samples||[]).filter(x=>LAY[x.lay]&&x.z),keep", "const n=[...COVERS,...(doc.samples||[]).filter(x=>!COVERS.some(c=>c.id==x.id))].filter(x=>LAY[x.lay]&&x.z),keep");
  R('pages({...doc,pick:x.id,', 'pages({...doc,samples:n,pick:x.id,');
  cut(' g.innerHTML=ask?`', '\n', ' g.innerHTML=`<div class="ops"><button type="button" class="btn" data-a="gen">새 표지 만들기</button></div><p class="hint" role="status">${note?`<b>${esc(note)}</b>`:\'\'}</p>`;');
  R("else if(a=='pick')doc.pick=v;else if(a=='gen'){generate();return}", "else if(a=='pick'){const c=COVERS.find(x=>x.id==v);if(c)doc.samples=[...(doc.samples||[]).filter(x=>!COVERS.some(q=>q.id==x.id)),clone(c)];doc.pick=v}else if(a=='gen'){note='현재 준비 중인 기능입니다. 제작자에게 문의하세요.';drawSamples();return}");
  R('Claude에 같은 계정으로 로그인하면 다른 컴퓨터나 휴대폰에서도 불러올 수 있어요.', '담당자가 함께 쓰는 보관함이라, 다른 컴퓨터나 휴대폰에서도 불러올 수 있어요.');

  // 이 기기에 남아 있던, 아직 올리지 못한 내용을 다시 올림
  R('for(const k in docs)if(!got[k]||(docs[k].savedAt||0)>(got[k].savedAt||0))got[k]=docs[k];docs=got;db=x;ready=true;', 'const up=[];for(const k in docs)if(!got[k]||(docs[k].savedAt||0)>(got[k].savedAt||0)){got[k]=docs[k];up.push(k)}docs=got;db=x;ready=true;up.forEach(k=>store(k,docs[k]));');
  R("(v.savedAt||0)>=(got[q.id].savedAt||0)))got[q.id]=v});", "(v.savedAt||0)>=(got[q.id].savedAt||0)))got[q.id]=v;else if(okId(q.id))up.push(q.id)});");
  return s;
};
const FILES = { 'index.html': ['bulletin-admin/app/index.html', 'text/html'], 'store.js': ['bulletin-admin/store.js', 'text/javascript'], 'publish.js': ['bulletin-admin/publish.js', 'text/javascript'], 'qrcode.js': ['bulletin-admin/app/qrcode.js', 'text/javascript'], 'pdf.js': ['jubo-demo/pdf.js', 'text/javascript'], ...Object.fromEntries(['regular', 'semibold', 'bold', 'serif'].map((f) => [`fonts/${f}.woff`, [`jubo-demo/fonts/${f}.woff`, 'font/woff']])) };
export const app = (commit) => ({ commit, files: Object.fromEntries(Object.entries(FILES).map(([k, [from, type]]) => [k, { from, type: type.startsWith('text') ? type + '; charset=utf-8' : type, sha: createHash('sha256').update(read(from)).digest('hex') }])) });

const SITE = ['index', 'about', 'sermons', 'preview', 'news', 'gallery', 'welcome'].map((f) => f + '.html').concat('favicon.svg', '_redirects', 'css', 'js', 'images', 'data', 'bulletins');
// 계정 번호나 키를 적지 않으므로, 올리는 사람이 로그인한 계정에 그대로 만들어짐
export const dist = ({ setup, site } = {}) => {
  const out = new URL('bulletin-admin/dist/', root), at = (p) => new URL(p, out), js = (p, v) => writeFileSync(at(p), JSON.stringify(v, null, 2) + '\n');
  rmSync(out, { recursive: true, force: true }); mkdirSync(at('public/admin/fonts/'), { recursive: true });
  if (site) for (const f of SITE) cpSync(new URL(f, root), at('public/' + f), { recursive: true, filter: (x) => !x.endsWith('.md') });
  for (const [k, [from]] of Object.entries(FILES)) if (k !== 'index.html') copyFileSync(new URL(from, root), at('public/admin/' + k));
  writeFileSync(at('public/admin/page.txt'), build());
  const base = { compatibility_date: '2026-06-01', observability: { enabled: true }, preview_urls: false, keep_vars: true };
  js('english.json', { ...base, name: 'evergood-bulletin-english', main: '../english.js', workers_dev: false, ai: { binding: 'AI' }, durable_objects: { bindings: [{ name: 'QUOTA', class_name: 'Quota' }] }, migrations: [{ tag: 'v1', new_sqlite_classes: ['Quota'] }], ratelimits: [{ name: 'RATE', namespace_id: '71401', simple: { limit: 6, period: 60 } }] });
  const token = setup && randomBytes(24).toString('hex');
  js('admin.json', { ...base, name: 'evergoodch', main: '../worker.js', workers_dev: true, assets: { directory: 'public', binding: 'ASSETS', run_worker_first: site ? ['/admin', '/admin/*'] : true }, durable_objects: { bindings: [{ name: 'OFFICE', class_name: 'Office' }] }, migrations: [{ tag: 'v1', new_sqlite_classes: ['Office'] }], services: [{ binding: 'ENGLISH', service: 'evergood-bulletin-english' }], vars: { SITE: site ? '1' : '', ...(setup ? { SETUP_HASH: createHash('sha256').update(token).digest('hex'), SETUP_UNTIL: Date.now() + 7 * 864e5 } : {}) } });
  return token;
};

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const out = new URL('bulletin-admin/app/index.html', root);
  if (process.argv[2] === '--app') console.log(JSON.stringify(app(execSync('git rev-parse HEAD', { cwd: root }).toString().trim())));
  else if (process.argv[2] === '--check') { if (readFileSync(out, 'utf8') !== build()) { console.error('bulletin-admin/app/index.html이 오래됐어요. node bulletin-admin/build.mjs를 실행하세요.'); process.exit(1); } }
  else if (process.argv[2] === '--dist') {
    const token = dist({ setup: process.argv.includes('--setup'), site: process.argv.includes('--site') });
    console.log('bulletin-admin/dist/를 만들었어요.' + (token ? `\n처음 설정 주소(한 번, 7일): https://<올린 주소>/admin/start#${token}` : ''));
  } else writeFileSync(out, build());
}
