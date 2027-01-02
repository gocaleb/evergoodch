import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { build, app, dist } from '../bulletin-admin/build.mjs';

const page = readFileSync(new URL('../bulletin-admin/app/index.html', import.meta.url), 'utf8');

test('주보 관리자 화면이 체험용 페이지와 같은 코드로 만들어져 있습니다', () => {
  assert.ok(page === build(), 'node bulletin-admin/build.mjs를 다시 실행하세요');
});

test('공개 저장소의 화면에 실제 내용이 들어 있지 않습니다', () => {
  assert.match(page, /const SAMPLE="__SAMPLE__"/);
  assert.match(page, /OWN="__OWN__"/);
});

test('새 표지 만들기는 준비 중이라고 알립니다', () => {
  assert.match(page, /현재 준비 중인 기능입니다\. 제작자에게 문의하세요\./);
  assert.equal(Object.keys(app('x').files).length, 9);
});

test('다른 Cloudflare 계정에 올릴 묶음에 계정 번호나 처음 설정 주소가 들어 있지 않습니다', () => {
  const at = (f) => new URL('../bulletin-admin/dist/' + f, import.meta.url), had = existsSync(at(''));
  if (had) return; // 올리려고 만들어 둔 묶음은 건드리지 않음
  try {
    const token = dist({ setup: true, site: true }), admin = readFileSync(at('admin.json'), 'utf8'), english = readFileSync(at('english.json'), 'utf8');
    assert.ok(!(admin + english).includes(token)); assert.doesNotMatch(admin + english, /account_id|kv_namespaces/);
    assert.equal(readFileSync(at('public/admin/page.txt'), 'utf8'), page);
    assert.ok(existsSync(at('public/index.html')) && !existsSync(at('public/images/README.md')) && !existsSync(at('public/CLAUDE.md')));
  } finally { rmSync(at(''), { recursive: true, force: true }); }
});

test('홈페이지로 열리는 파일이 정해진 페이지와 폴더뿐입니다', () => {
  const worker = readFileSync(new URL('../bulletin-admin/worker.js', import.meta.url), 'utf8'), pages = JSON.parse(worker.match(/PAGE_NAMES = (\[.*?\])/)[1].replaceAll("'", '"'));
  const main = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), linked = new Set([...main.matchAll(/href="([a-z]+)\.html/g)].map((m) => m[1]).filter((x) => x !== 'index'));
  assert.deepEqual([...linked].sort(), [...pages].sort());
});

test('주보에 적은 내용을 홈페이지 모양으로 바꿉니다', () => {
  const self = {}; runInNewContext(readFileSync(new URL('../bulletin-admin/publish.js', import.meta.url), 'utf8'), { self });
  const sermons = [{ title: '첫째', ref: '요한복음 1장 1–2절', text: '1. 첫 절\n\n 2. 둘째 절 \n' }, { title: '둘째', ref: '로마서 1장 1절' }, { title: '셋째', ref: '시편 1편 1절' }];
  const doc = { date: '2027-01-10', sermons, church: { pastor: '홍길동' }, news: [{ t: '새가족 환영', b: '환영합니다.\n3층에서 만나요.' }, { t: '', b: '' }], next: { p1: '가 집사', p2: '나 장로', p3: '', choir: '찬양대', choirOff: true }, month: { o1: '', o2: '다 장로, 라 권사', o3: '', guide: '마 권사' },
    events: [{ t: '수련회(겨울)', s: '2027-01-30', e: '2027-02-02' }, { t: '당회', s: '2027-01-17', e: '' }, { t: '새 모임', s: '2027-01-20', e: '' }, { t: '지난 일', s: '2027-01-01', e: '' }] };
  const base = { 'data/events.json': { pastoralSchedule: [{ id: 'evt-1', date: '2027-01-17', title: '당 회', timeLabel: '오후 1:30', location: '3층', note: '' }, { id: 'evt-2', date: '2027-01-21', dateLabel: '1월 21일 (목)', title: '취소된 모임' }, { id: 'gcal-1', date: '2027-01-22', title: '구글' }] } };
  const run = (same) => JSON.parse(JSON.stringify(self.adminToSite(doc, base, { same: () => same, issue: () => '2027년 2호' }))), s = run(true);
  assert.deepEqual(s.services.map((x) => x.title), ['첫째', '첫째', '셋째']); assert.deepEqual(run(false).services.map((x) => x.title), ['첫째', '둘째', '셋째']);
  assert.deepEqual(s.services.map((x) => x.verses), [['1. 첫 절', '2. 둘째 절'], ['1. 첫 절', '2. 둘째 절'], []]);
  const lost = (scripture, ...verses) => [...self.adminLost({ scripture, verses })];
  assert.deepEqual(lost('사도행전 1장 1–6절', '1. 가', '2 나', '3절 다', '6. 바'), [4, 5]); assert.deepEqual(lost('행 1:1-3', '1 가 2 나 3 다'), []);
  assert.deepEqual(lost('사도행전 1장 1–6절', '번호 없이 적은 글'), []); assert.deepEqual(lost('사도행전 1장 1–6절'), []);
  assert.equal(s.weekLabel, '2027년 1월 10일 주보 (2027년 2호)'); assert.equal(s.services[0].preacher, '홍길동 담임목사');
  assert.deepEqual(s.announcements, [{ category: '새가족', title: '새가족 환영', summary: '환영합니다.', detail: '3층에서 만나요.' }]);
  assert.deepEqual(s.roles, [{ role: '다음 주 기도', people: '가 집사(1부), 나 장로(2부)' }, { role: '1월 헌금위원', people: '다 장로 · 라 권사(2부)' }, { role: '1월 안내위원', people: '마 권사' }]);
  assert.deepEqual(s.events.map((e) => [e.dateLabel, e.timeLabel, e.location]), [['1월 17일 (주일)', '오후 1:30', '3층'], ['1월 20일 (수)', '시간 추후 안내', ''], ['1월 30일 (토) – 2월 2일 (화)', '4일간', '']]);
  assert.deepEqual(s.gone, ['1월 21일 (목) 취소된 모임']); assert.deepEqual(s.renamed, []);
  // 이름을 고친 일정은 새 이름으로 올라가고, 시간과 장소는 이어받음. 날짜만 같은 다른 일정은 이어받지 않음
  base['data/events.json'].pastoralSchedule.push({ id: 'evt-3', date: '2027-01-30', endDate: '2027-02-02', title: '겨울 수련회', timeLabel: '3박 4일', location: '수양관' }, { id: 'evt-4', date: '2027-01-20', dateLabel: '1월 20일 (수)', title: '강남시찰', timeLabel: '오후 2:00' });
  const r = run(true); assert.deepEqual(r.renamed, [{ from: '겨울 수련회', to: '수련회(겨울)' }]);
  assert.deepEqual(r.events.map((e) => [e.title, e.timeLabel, e.location]), [['당회', '오후 1:30', '3층'], ['새 모임', '시간 추후 안내', ''], ['수련회(겨울)', '3박 4일', '수양관']]);
  assert.deepEqual(r.gone, ['1월 21일 (목) 취소된 모임', '1월 20일 (수) 강남시찰']);
});
