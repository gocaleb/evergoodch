import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build, app } from '../bulletin-admin/build.mjs';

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
