import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const art = createRequire(import.meta.url)('../bulletin-style/art.js');

test('코드로 그리는 그림에 빠진 값이 없습니다', () => {
  for (const season of Object.keys(art.T)) {
    for (const svg of [art.seasonArt(season), art.seasonArt(season, 'band'), art.sky(season), art.grow(season), art.hills(season)]) {
      assert.doesNotMatch(svg, /undefined|NaN/, season);
    }
  }
});

test('표지 본보기가 스스로 정한 규칙에 맞습니다', () => {
  for (const file of readdirSync(new URL('bulletin-style/covers/', root))) assert.deepEqual(art.check(read(`bulletin-style/covers/${file}`)), [], file);
});

test('체험용 주보와 그림 코드가 같습니다', () => {
  const pick = text => text.split('\n').filter(line => /^(const (sheaf|cross|lily|kid|carn|balloon|kite|cloud|bfly)=| child:| fam:| icon:| edge:|(plain|newyear|passion|easter|barley|harvest|advent|xmas):\{)/.test(line));
  const ours = pick(read('bulletin-style/art.js'));
  assert.equal(ours.length, 21);
  assert.deepEqual(pick(read('jubo-demo/index.html')), ours);
});
