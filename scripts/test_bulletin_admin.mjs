import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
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
  assert.equal(Object.keys(app('x').files).length, 8);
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
