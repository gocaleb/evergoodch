/** 실행: node --test scripts/test_translate.mjs */
import assert from 'node:assert/strict';
import test from 'node:test';
import { translate } from '../js/en-rules.js';
import { applyGlossaryChanges, collectData, collectHtml, isUsable, translateMissing } from './translate_en.mjs';

const dictionary = {
  김완식: 'Kim Wan-Sik', '선교지 기도': 'Prayer for Missions', '오늘의 기도': "Today's Prayer", 주일: 'Sunday',
  '2027 언약기도 · 표어와 미션': '2027 Covenant Prayer · Theme and Mission', 새벽예배: 'Early Morning Service', 봉헌: 'Offering',
};

test('모양이 정해진 말은 번역기 없이 영어로 바뀝니다', () => {
  const cases = {
    '사도행전 1장 12–14절': 'Acts 1:12–14',
    '시편 29편 11절': 'Psalm 29:11',
    '새벽예배 (히브리서 4장 12–13절)': 'Early Morning Service (Hebrews 4:12–13)',
    '12월 31일 (목)': 'Thu, December 31',
    '1월 6일 (수) – 7일 (목)': 'Wed, January 6 – Thu, January 7',
    '1월 30일 (토) – 2월 2일 (화)': 'Sat, January 30 – Tue, February 2',
    '1월 3일 주일 말씀 미리 보기': 'Sermon Preview for Sunday, January 3',
    '2026년 12월 27일 주보 (2026-52호)': 'Bulletin for December 27, 2026 (No. 2026-52)',
    '주일 오후 02:00': 'Sunday 2:00 PM',
    '김완식 위임목사': 'Senior Pastor Kim Wan-Sik',
    '1부 유형철 안수집사,': '1st Service: Ordained Deacon Yoo Hyeong-Cheol,',
    '3부 4여전도회': "3rd Service: Women's Mission Group 4",
    '주일 · 오늘의 기도 · 2027 언약기도 · 표어와 미션': "Sunday · Today's Prayer · 2027 Covenant Prayer · Theme and Mission",
  };
  for (const [korean, english] of Object.entries(cases)) assert.equal(translate(korean, dictionary), english);
});

test('모르는 문장은 지어내지 않고 null을 돌려줍니다', () => {
  assert.equal(translate('새로 올라온 광고입니다', dictionary), null);
  assert.equal(translate('주일 · 새로 올라온 광고입니다', dictionary), null);
});

test('화면 글과 데이터에서 번역할 한글만 모읍니다', () => {
  assert.deepEqual(collectHtml('<p aria-label="메뉴">안녕 <b>하세요</b></p><script>"제외"</script><!-- 제외 -->'), ['메뉴', '안녕', '하세요']);
  assert.deepEqual(collectData({ title: '제목', previewVerses: ['본문'], roles: [{ people: '홍길동 집사' }], url: 'x' }), ['제목']);
});

test('용어를 고치면 정한 문장은 바뀌고 자동 번역은 다시 번역됩니다', () => {
  const data = {
    glossary: { 렘넌트: 'Remnants' },
    fixed: { '렘넌트 예배': 'Remnants Service', 예배: 'Service' },
    auto: { '렘넌트 데이': 'Remnants Day', 광고: 'News' },
  };
  assert.deepEqual(applyGlossaryChanges(data, { 렘넌트: 'Remnant' }), ['렘넌트']);
  assert.deepEqual(data.fixed, { '렘넌트 예배': 'Remnant Service', 예배: 'Service' });
  assert.deepEqual(data.auto, { 광고: 'News' });
});

test('한글이 남거나 전화번호가 바뀐 번역은 버리고 한 문장씩 다시 시도합니다', async () => {
  assert.equal(isUsable('문의 (02)487-8691', 'Contact (02)487-8691'), true);
  assert.equal(isUsable('문의 (02)487-8691', 'Contact (02)487-8619'), false);
  assert.equal(isUsable('렘넌트', '렘넌트 Day'), false);
  let calls = 0;
  const request = async (texts) => (++calls === 1 ? ['One', '둘'] : texts.map(() => 'Two'));
  assert.deepEqual(await translateMissing(['하나', '둘째'], {}, request), { 하나: 'One', 둘째: 'Two' });
  const broken = async () => { throw new Error('429'); };
  assert.deepEqual(await translateMissing(['하나'], {}, broken), {});
  let tries = 0;
  const denied = async () => { tries++; throw Object.assign(new Error('403'), { fatal: true }); };
  await translateMissing(Array.from({ length: 30 }, (_, i) => `문장 ${i}`), {}, denied);
  assert.equal(tries, 1);
});
