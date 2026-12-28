/**
 * 한글 문장을 영어로 바꾸는 규칙 (화면의 js/i18n.js와 자동 번역 scripts/translate_en.mjs가 함께 씁니다)
 * 순서: 번역 사전(data/en.json) → 날짜·성경 구절·직분처럼 모양이 정해진 말 → " · "로 나뉜 조각
 */
const BOOKS = Object.fromEntries(
  (
    '창세기 Genesis,출애굽기 Exodus,레위기 Leviticus,민수기 Numbers,신명기 Deuteronomy,여호수아 Joshua,사사기 Judges,룻기 Ruth,' +
    '사무엘상 1 Samuel,사무엘하 2 Samuel,열왕기상 1 Kings,열왕기하 2 Kings,역대상 1 Chronicles,역대하 2 Chronicles,에스라 Ezra,느헤미야 Nehemiah,' +
    '에스더 Esther,욥기 Job,시편 Psalm,잠언 Proverbs,전도서 Ecclesiastes,아가 Song of Songs,이사야 Isaiah,예레미야 Jeremiah,예레미야애가 Lamentations,' +
    '에스겔 Ezekiel,다니엘 Daniel,호세아 Hosea,요엘 Joel,아모스 Amos,오바댜 Obadiah,요나 Jonah,미가 Micah,나훔 Nahum,하박국 Habakkuk,' +
    '스바냐 Zephaniah,학개 Haggai,스가랴 Zechariah,말라기 Malachi,마태복음 Matthew,마가복음 Mark,누가복음 Luke,요한복음 John,' +
    '사도행전 Acts,로마서 Romans,고린도전서 1 Corinthians,고린도후서 2 Corinthians,갈라디아서 Galatians,에베소서 Ephesians,빌립보서 Philippians,' +
    '골로새서 Colossians,데살로니가전서 1 Thessalonians,데살로니가후서 2 Thessalonians,디모데전서 1 Timothy,디모데후서 2 Timothy,디도서 Titus,빌레몬서 Philemon,' +
    '히브리서 Hebrews,야고보서 James,베드로전서 1 Peter,베드로후서 2 Peter,요한일서 1 John,요한이서 2 John,요한삼서 3 John,유다서 Jude,요한계시록 Revelation'
  )
    .split(',')
    .map((pair) => {
      const cut = pair.indexOf(' ');
      return [pair.slice(0, cut), pair.slice(cut + 1)];
    })
);

const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const WEEKDAYS = { 월: 'Mon', 화: 'Tue', 수: 'Wed', 목: 'Thu', 금: 'Fri', 토: 'Sat', 일: 'Sun', 주일: 'Sun' };
const ORDINALS = { 1: '1st', 2: '2nd', 3: '3rd' };

const TITLES = {
  위임목사: 'Senior Pastor',
  담임목사: 'Senior Pastor',
  부목사: 'Associate Pastor',
  목사: 'Pastor',
  장로: 'Elder',
  안수집사: 'Ordained Deacon',
  권사: 'Kwonsa',
  집사: 'Deacon',
  전도사: 'Evangelist',
};

// 흔히 쓰는 성씨 표기. 나머지는 국어의 로마자 표기법을 따릅니다.
const SURNAMES = {
  김: 'Kim', 이: 'Lee', 박: 'Park', 최: 'Choi', 정: 'Jung', 조: 'Cho', 강: 'Kang', 윤: 'Yoon', 장: 'Jang', 임: 'Lim',
  유: 'Yoo', 서: 'Seo', 한: 'Han', 오: 'Oh', 신: 'Shin', 권: 'Kwon', 안: 'Ahn', 송: 'Song', 현: 'Hyun', 노: 'Noh', 우: 'Woo', 구: 'Koo', 문: 'Moon',
};
const INITIALS = 'g,kk,n,d,tt,r,m,b,pp,s,ss,,j,jj,ch,k,t,p,h'.split(',');
const VOWELS = 'a,ae,ya,yae,eo,e,yeo,ye,o,wa,wae,oe,yo,u,wo,we,wi,yu,eu,ui,i'.split(',');
const FINALS = ',k,k,k,n,n,n,t,l,k,m,l,l,l,p,l,m,p,p,t,t,ng,t,t,k,t,p,t'.split(',');

// Object.hasOwn이 없는 오래된 브라우저에서도 동작하도록
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export const hasKorean = (text) => /[가-힣]/.test(text);
export const normalize = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();

function romanize(syllable) {
  if (syllable === '우') return 'woo';
  const code = syllable.charCodeAt(0) - 0xac00;
  return INITIALS[Math.floor(code / 588)] + VOWELS[Math.floor((code % 588) / 28)] + FINALS[code % 28];
}

function romanizeName(name, dictionary) {
  if (hasOwn(dictionary, name)) return dictionary[name];
  const family = SURNAMES[name[0]] || romanize(name[0]).replace(/^./, (c) => c.toUpperCase());
  const given = [...name.slice(1)].map((syllable) => romanize(syllable).replace(/^./, (c) => c.toUpperCase()));
  return `${family} ${given.join('-')}`;
}

export function translateScripture(text) {
  const match = /^(\S+) (\d+)[장편](?: (\d+)(?:[–~-](\d+))?절)?$/.exec(text)
    || /^(\S+) (\d+):(\d+)(?:[–~-](\d+))?$/.exec(text);
  if (!match || !BOOKS[match[1]]) return null;
  const [, book, chapter, from, to] = match;
  return `${BOOKS[book]} ${chapter}${from ? `:${from}` : ''}${to ? `–${to}` : ''}`;
}

const DATE = String.raw`(?:(\d{4})년 )?(\d{1,2})월 (\d{1,2})일`;

function formatDate(year, month, day) {
  return `${MONTHS[month - 1]} ${Number(day)}${year ? `, ${year}` : ''}`;
}

const RULES = [
  [new RegExp(String.raw`^${DATE}(?: \((월|화|수|목|금|토|일|주일)\))?$`), (m) =>
    `${m[4] ? `${WEEKDAYS[m[4]]}, ` : ''}${formatDate(m[1], m[2], m[3])}`],
  [new RegExp(String.raw`^${DATE} \((.)\) – (?:(\d{1,2})월 )?(\d{1,2})일 \((.)\)$`), (m) =>
    `${WEEKDAYS[m[4]]}, ${formatDate('', m[2], m[3])} – ${WEEKDAYS[m[7]]}, ${formatDate(m[1], m[5] || m[2], m[6])}`],
  [new RegExp(String.raw`^${DATE} 주일 말씀(?: \((.+)호\))?$`), (m) =>
    `Sunday Messages for ${formatDate(m[1], m[2], m[3])}`],
  [new RegExp(String.raw`^${DATE} 주일 말씀 미리 보기$`), (m) =>
    `Sermon Preview for Sunday, ${formatDate(m[1], m[2], m[3])}`],
  [new RegExp(String.raw`^${DATE} 주일 말씀은 금요일쯤 주보가 나오면 이곳에 올라옵니다\.$`), (m) =>
    `Messages for Sunday, ${formatDate(m[1], m[2], m[3])} will be posted here around Friday, when the bulletin is ready.`],
  [new RegExp(String.raw`^${DATE} 주보(?: \((.+)호\))?$`), (m) =>
    `Bulletin for ${formatDate(m[1], m[2], m[3])}${m[4] ? ` (No. ${m[4]})` : ''}`],
  [/^(주일|매일|수요|금요)? ?(오전|오후) (\d{1,2}):(\d{2})$/, (m) => {
    const day = { 주일: 'Sunday ', 매일: 'Daily ', 수요: 'Wednesday ', 금요: 'Friday ' }[m[1]] || '';
    return `${day}${Number(m[3])}:${m[4]} ${m[2] === '오전' ? 'AM' : 'PM'}`;
  }],
  [/^(\S+ \d+[장편].*절) 본문으로 나눈 새벽예배 말씀입니다\.$/, (m) => {
    const passage = translateScripture(m[1]);
    return passage && `Early morning message on ${passage}.`;
  }],
  [/^(?:주일 )?(\d)부$/, (m) => `${ORDINALS[m[1]] || `${m[1]}th`} Service`],
  [/^(?:주일 )?(\d)부 예배$/, (m) => `Sunday ${ORDINALS[m[1]] || `${m[1]}th`} Service`],
  [/^(\d+)여전도회$/, (m) => `Women's Mission Group ${m[1]}`],
  [/^(\d+)남전도회$/, (m) => `Men's Mission Group ${m[1]}`],
  [/^(\d{1,2})월 (헌금위원|안내위원)$/, (m) =>
    `${MONTHS[m[1] - 1]} ${m[2] === '헌금위원' ? 'offering stewards' : 'ushers'}`],
  [new RegExp(`^([가-힣]{2,4}) (${Object.keys(TITLES).join('|')})(?:님)?$`), (m, dictionary) =>
    `${dictionary[m[2]] || TITLES[m[2]]} ${romanizeName(m[1], dictionary)}`],
];

/** 영어를 찾지 못하면 null을 돌려줍니다(화면에는 한글이 그대로 남습니다). */
export function translate(raw, dictionary) {
  const text = normalize(raw);
  if (!hasKorean(text)) return text;
  if (hasOwn(dictionary, text)) return dictionary[text];

  const scripture = translateScripture(text);
  if (scripture) return scripture;
  for (const [pattern, build] of RULES) {
    const match = pattern.exec(text);
    const built = match && build(match, dictionary);
    if (built) return built;
  }

  const quoted = /^"([^"]+)"( \(.+\))?$/.exec(text);
  if (quoted) {
    const inner = translate(quoted[1] + (quoted[2] || ''), dictionary);
    if (inner) return inner;
  }

  const curly = /^“([^”]+)”$/.exec(text);
  if (curly) {
    const inner = translate(curly[1], dictionary);
    return inner && `“${inner}”`;
  }

  const tail = /^(.*\S)( ·|,| [↗→↓])$/.exec(text);
  if (tail) {
    const inner = translate(tail[1], dictionary);
    return inner && inner + tail[2];
  }

  // "1부 유형철 안수집사"
  const duty = /^(\d부|봉헌) (.+)$/.exec(text);
  if (duty && /[가-힣]{2,4} [가-힣]+$|전도회$/.test(duty[2])) {
    const who = translate(duty[2], dictionary);
    if (who) return `${translate(duty[1], dictionary)}: ${who}`;
  }

  // "주일 · 오늘의 기도 · 선교지 기도 · 네팔"처럼 이어 붙인 글은 아는 조각끼리 가장 길게 묶어 바꿉니다.
  const parts = text.split(' · ');
  if (parts.length > 1) {
    const result = [];
    for (let i = 0; i < parts.length; ) {
      let end = parts.length;
      let found = null;
      for (; end > i; end--) {
        if (i === 0 && end === parts.length) continue;
        found = translate(parts.slice(i, end).join(' · '), dictionary);
        if (found) break;
      }
      if (!found) return null;
      result.push(found);
      i = end;
    }
    return result.join(' · ');
  }

  // "새벽예배 (히브리서 4장 12–13절)", "예금주: 늘좋은교회"
  const wrapped = /^([^()]+) \(([^()]+)\)$/.exec(text) || /^([^:]+): (.+)$/.exec(text);
  if (wrapped) {
    const first = translate(wrapped[1], dictionary);
    const second = first && translate(wrapped[2], dictionary);
    if (second) return text.includes(': ') ? `${first}: ${second}` : `${first} (${second})`;
  }
  return null;
}
