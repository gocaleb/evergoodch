/**
 * 대한예수교장로회 늘좋은교회 홈페이지 메인 스크립트
 * - 전체 제작 방향·자동화 파이프라인·수정 주의사항은 루트 CLAUDE.md 참고
 * - 순수 Vanilla JS (무빌드 Cloudflare Pages 정적 호스팅 기준)
 * - 주요 역할:
 *   1) Popover API + ResizeObserver 기반 반응형 내비게이션 & 중첩 드롭다운
 *   2) data/*.json 비동기 로드 및 페이지별 안전한 렌더링 (escapeHtml 필수)
 *   3) 요일별 '매일 기도 속으로' 자동 순환 (Asia/Seoul KST 기준)
 *   4) 온라인 헌금 계좌번호 및 교회 주소 1-tap 클립보드 복사
 *   5) 영어 보기는 js/i18n.js가 맡습니다 (번역 사전: data/en.json)
 */
import { translateScripture } from './en-rules.js';
import { initLanguage, isEnglish, t } from './i18n.js';

// Popover API가 없는 오래된 브라우저(iOS 16 이하 등)에서는 ':popover-open' 선택자를 쓰면 오류로 멈춥니다.
// 그런 브라우저에서는 css/style.css가 함께 지원하는 같은 이름의 클래스로 메뉴를 여닫습니다.
const hasPopover = 'popover' in HTMLElement.prototype;

function isPopoverOpen(panel) {
  return hasPopover ? panel.matches(':popover-open') : panel.classList.contains(':popover-open');
}

function setFallbackPopover(panel, open) {
  panel.classList.toggle(':popover-open', open);
  document.querySelector(`[popovertarget="${panel.id}"]`)?.setAttribute('aria-expanded', String(open));
}

function initPopoverFallback(onOpen) {
  if (hasPopover) return;
  const closeOthers = (target) =>
    document.querySelectorAll('.\\:popover-open').forEach((panel) => {
      if (!target || !panel.contains(target)) setFallbackPopover(panel, false);
    });

  document.addEventListener('click', (event) => {
    const panel = document.getElementById(event.target.closest('[popovertarget]')?.getAttribute('popovertarget'));
    const willOpen = Boolean(panel?.hasAttribute('popover')) && !isPopoverOpen(panel);
    closeOthers(event.target);
    if (willOpen) {
      setFallbackPopover(panel, true);
      onOpen(panel);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeOthers();
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`Failed to load ${path} (${response.status})`);
  }
  return response.json();
}

function getKoreaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

function getKoreaWeekdayIndex() {
  const weekdayName = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    weekday: 'short',
  }).format(new Date());
  const map = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[weekdayName] ?? new Date().getDay();
}

/* ==========================================================================
   Responsive Navbar + Nested '앨범·새가족' Dropdown
   ========================================================================== */
function initNavbar() {
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = header?.querySelector('.site-menu');
  const dropdownItem = header?.querySelector('.nav-dropdown');
  const dropdownTrigger = dropdownItem?.querySelector('.dropdown-trigger');
  const dropdownList = dropdownItem?.querySelector('.dropdown-list');

  if (!header || !inner || !menu) return;

  let lastWidth = 0;
  let hoverPreviewing = false;

  const positionFallbackSubmenu = () => {
    if (!dropdownTrigger || !dropdownList) return;
    if (CSS.supports('position-area', 'block-end')) return;
    const triggerRect = dropdownTrigger.getBoundingClientRect();
    const listRect = dropdownList.getBoundingClientRect();
    let top = triggerRect.bottom + 8;
    if (top + listRect.height > window.innerHeight - 12) {
      top = Math.max(12, triggerRect.top - listRect.height - 8);
    }
    const left = Math.min(
      Math.max(12, triggerRect.left),
      Math.max(12, window.innerWidth - listRect.width - 12)
    );
    dropdownList.style.top = `${top}px`;
    dropdownList.style.left = `${left}px`;
  };

  const syncLayout = (force = false) => {
    const currentWidth = header.clientWidth;
    const wasWide = header.classList.contains('is-wide');
    if (!force && !wasWide && currentWidth <= lastWidth) {
      lastWidth = currentWidth;
      return;
    }
    lastWidth = currentWidth;

    const wasMenuOpen = !wasWide && isPopoverOpen(menu);
    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    menu.removeAttribute('popover');

    if (dropdownList) {
      dropdownList.setAttribute('popover', 'auto');
      dropdownList.hidden = false;
    }

    const fits = inner.scrollWidth <= inner.clientWidth + 1;

    if (fits) {
      header.classList.add('is-wide');
      menu.removeAttribute('popover');
      if (dropdownList && dropdownTrigger) {
        dropdownList.setAttribute('popover', 'auto');
        dropdownList.hidden = false;
        dropdownTrigger.setAttribute('aria-expanded', 'false');
      }
    } else {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      if (dropdownList && dropdownTrigger) {
        dropdownList.removeAttribute('popover');
        dropdownList.hidden = true;
        dropdownTrigger.setAttribute('aria-expanded', 'false');
      }
      if (wasMenuOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // Ignore
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  };

  syncLayout(true);

  const observer = new ResizeObserver(() => syncLayout(false));
  observer.observe(header);
  observer.observe(menu);
  initPopoverFallback((panel) => {
    if (panel === dropdownList) positionFallbackSubmenu();
  });

  if (dropdownItem && dropdownTrigger && dropdownList) {
    dropdownTrigger.addEventListener('click', (event) => {
      const isWide = header.classList.contains('is-wide');
      if (!isWide) {
        event.preventDefault();
        const nextHidden = !dropdownList.hidden;
        dropdownList.hidden = nextHidden;
        dropdownTrigger.setAttribute('aria-expanded', String(!nextHidden));
        return;
      }

      if (hoverPreviewing) {
        hoverPreviewing = false;
        event.preventDefault();
      }
    });

    dropdownList.addEventListener('toggle', (event) => {
      const isOpen = event.newState === 'open';
      dropdownTrigger.setAttribute('aria-expanded', String(isOpen));
      if (!isOpen) hoverPreviewing = false;
      if (isOpen) positionFallbackSubmenu();
    });

    dropdownItem.addEventListener('pointerenter', (event) => {
      if (!header.classList.contains('is-wide')) return;
      if (!matchMedia('(hover: hover)').matches || event.pointerType === 'touch') return;
      if (typeof dropdownList.showPopover === 'function' && !isPopoverOpen(dropdownList)) {
        try {
          dropdownList.showPopover({ source: dropdownTrigger });
          hoverPreviewing = true;
        } catch {
          // Ignore
        }
      }
    });

    dropdownItem.addEventListener('pointerleave', () => {
      if (!header.classList.contains('is-wide')) return;
      if (hoverPreviewing && typeof dropdownList.hidePopover === 'function') {
        try {
          dropdownList.hidePopover();
        } catch {
          // Ignore
        }
        hoverPreviewing = false;
      }
    });

    dropdownItem.addEventListener('focusout', (event) => {
      if (!header.classList.contains('is-wide')) return;
      if (event.relatedTarget && !dropdownItem.contains(event.relatedTarget)) {
        if (isPopoverOpen(dropdownList) && typeof dropdownList.hidePopover === 'function') {
          try {
            dropdownList.hidePopover();
          } catch {
            // Ignore
          }
        }
      }
    });
  }
}

/* ==========================================================================
   Sermons Renderer (Home & sermons.html)
   ========================================================================== */
// 대한성서공회 성경 읽기(개역개정) 주소에 쓰는 66권 코드입니다.
const BIBLE_BOOK_CODES = Object.fromEntries(
  (
    '창세기 gen 출애굽기 exo 레위기 lev 민수기 num 신명기 deu 여호수아 jos 사사기 jdg 룻기 rut ' +
    '사무엘상 1sa 사무엘하 2sa 열왕기상 1ki 열왕기하 2ki 역대상 1ch 역대하 2ch 에스라 ezr 느헤미야 neh ' +
    '에스더 est 욥기 job 시편 psa 잠언 pro 전도서 ecc 아가 sng 이사야 isa 예레미야 jer 예레미야애가 lam ' +
    '에스겔 ezk 다니엘 dan 호세아 hos 요엘 jol 아모스 amo 오바댜 oba 요나 jnh 미가 mic 나훔 nam 하박국 hab ' +
    '스바냐 zep 학개 hag 스가랴 zec 말라기 mal 마태복음 mat 마가복음 mrk 누가복음 luk 요한복음 jhn ' +
    '사도행전 act 로마서 rom 고린도전서 1co 고린도후서 2co 갈라디아서 gal 에베소서 eph 빌립보서 php ' +
    '골로새서 col 데살로니가전서 1th 데살로니가후서 2th 디모데전서 1ti 디모데후서 2ti 디도서 tit 빌레몬서 phm ' +
    '히브리서 heb 야고보서 jas 베드로전서 1pe 베드로후서 2pe 요한일서 1jn 요한이서 2jn 요한삼서 3jn 유다서 jud ' +
    '요한계시록 rev'
  )
    .match(/\S+ \S+/g)
    .map((pair) => pair.split(' '))
);

function bibleUrl(scripture) {
  if (isEnglish) {
    const passage = translateScripture(scripture || '');
    return passage
      ? `https://www.biblegateway.com/passage/?search=${encodeURIComponent(passage.replace('–', '-'))}&version=NIV`
      : '';
  }
  const match = /^(\S+) (\d+)[장편](?: (\d+))?/.exec(scripture || '');
  const code = match && BIBLE_BOOK_CODES[match[1]];
  if (!code) return '';
  return `https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book=${code}&chap=${match[2]}&sec=${match[3] || 1}`;
}

function formatMonthDay(date) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}

// 주보에 본문 글이 있으면 펼쳐 보고, 없으면 성경 본문으로 바로 연결합니다.
function renderScripture(service, linkText) {
  // 성경 본문은 자동 번역하지 않습니다. 영어로 볼 때는 영어 성경으로 연결합니다.
  const verses = isEnglish ? [] : service.previewVerses || [];
  if (verses.length) {
    return `
        <details class="scripture-accordion">
          <summary>말씀 보기</summary>
          <div class="scripture-body">
            ${verses.map((verse) => `<p>${escapeHtml(verse)}</p>`).join('')}
            ${
              service.meditation
                ? `<p class="scripture-meditation">${escapeHtml(service.meditation)}</p>`
                : ''
            }
          </div>
        </details>`;
  }
  const url = bibleUrl(service.scripture);
  return url
    ? `<a class="btn btn--outline" href="${url}" target="_blank" rel="noopener noreferrer">${linkText} ↗</a>`
    : '';
}

const DAWN_PART = '새벽예배';

// 목록이 길어지지 않도록 처음에는 몇 개만 보이고 나머지는 '더 보기'로 접습니다.
const VISIBLE_ITEMS = 3;

function renderFoldedList(list, itemsHtml) {
  const more = list.nextElementSibling;
  const rest = itemsHtml.slice(VISIBLE_ITEMS);
  list.innerHTML = itemsHtml.slice(0, VISIBLE_ITEMS).join('');
  more.querySelector('ul').innerHTML = rest.join('');
  more.hidden = !rest.length;
}

function renderArchiveItem(item, channelUrl) {
  // 새벽예배는 제목이 대부분 "새벽예배 (본문)"이라 성경 본문을 제목으로 보여 줍니다.
  const isDawn = item.part === DAWN_PART;
  const title = isDawn && item.title.startsWith(DAWN_PART) ? item.scripture : item.title;
  const meta = [isDawn ? '' : item.part, title === item.scripture ? '' : item.scripture, isDawn ? item.preacher : ''];
  // 자동으로 만든 요약은 제목이나 본문을 되풀이하므로 주보의 요약만 접어서 보여 줍니다.
  const summary = !isDawn && item.summary && !item.summary.includes(item.title) ? item.summary : '';
  return `
          <li class="archive-item">
            <div class="archive-top">
              <h3>${escapeHtml(title)}</h3>
              <a class="youtube-link" href="${escapeHtml(item.youtubeUrl || channelUrl)}" target="_blank" rel="noopener noreferrer">영상 보기 ↗</a>
            </div>
            <div class="compact-meta">
              <time datetime="${escapeHtml(item.date)}">${escapeHtml(item.date)}</time>
              ${meta.filter(Boolean).map((text) => `<span>${escapeHtml(text)}</span>`).join('')}
            </div>
            ${summary ? `<details class="more-items"><summary>요약 보기</summary><p class="compact-desc">${escapeHtml(summary)}</p></details>` : ''}
          </li>
        `;
}

function renderSermonCards(container, services, { youtubeUrl = '', linkText }) {
  container.innerHTML = services
    .map((service) => {
      const videoUrl = youtubeUrl && (service.youtubeUrl || youtubeUrl);
      return `
      <article class="sermon-card">
        <div class="sermon-part">
          <span>${escapeHtml(service.part)}</span>
          <span class="sermon-time">${escapeHtml(service.time)}</span>
        </div>
        <h3>${escapeHtml(service.title || '설교 제목은 주보에서 확인해 주세요')}</h3>
        ${service.scripture ? `<p class="sermon-scripture">${escapeHtml(service.scripture)}</p>` : ''}
        ${renderScripture(service, linkText)}
        <div class="sermon-card-actions">
          <span>${escapeHtml(service.preacher)}</span>
          ${
            videoUrl
              ? `<a class="youtube-link" href="${escapeHtml(videoUrl)}" target="_blank" rel="noopener noreferrer">유튜브 설교 보기 ↗</a>`
              : ''
          }
        </div>
      </article>
    `;
    })
    .join('');
}

// 주소창의 '.html'을 감춥니다. 주소를 직접 복사하거나 브라우저 메뉴로 공유해도 깔끔하게 나갑니다.
// GitHub Pages와 Cloudflare Pages는 '.html' 없이도 열리지만, 내 컴퓨터에서 볼 때는 안 열려서 제외합니다.
function initCleanAddress() {
  const { protocol, hostname, pathname, search, hash } = window.location;
  if (protocol !== 'https:' || hostname === 'localhost') return;
  const cleanPath = pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  if (cleanPath !== pathname) window.history.replaceState(window.history.state, '', cleanPath + search + hash);
}

// '공유' 버튼: 휴대폰의 공유 창(카카오톡 등)을 열고, 지원하지 않는 기기에서는 내용을 복사합니다.
function initShareButton(heading, services, page) {
  const button = document.querySelector('[data-share-sermons]');
  if (!button) return;

  const lines = services
    .filter((service) => service.title)
    .map((service) => `${t(service.part)}: ${t(service.title)} (${t(service.scripture)})`);
  const url = new URL(isEnglish ? `${page}?lang=en` : page, window.location.href).href;
  // 주소를 따로 넘기면 글을 빼고 주소만 보내는 앱이 있어, 글 끝에 주소를 붙여 하나로 보냅니다.
  const message = [`[${t('늘좋은교회')}] ${t(heading)}`, ...lines, url].join('\n');
  const label = button.textContent;

  button.hidden = false;
  button.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      button.textContent = '복사했습니다';
    } catch {
      button.textContent = '복사하지 못했습니다';
    }
    setTimeout(() => {
      button.textContent = label;
    }, 2500);
  });
}

// 다음 주일 날짜 (한국 시간 기준, 오늘이 주일이면 7일 뒤)
function getNextSunday(today) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 7 - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

function renderPreviewPage(container, preview, today) {
  const isReady = preview.date > today;
  const label = formatMonthDay(isReady ? preview.date : getNextSunday(today));
  document.getElementById('preview-heading').textContent = `${label} 주일 말씀 미리 보기`;

  if (isReady) {
    renderSermonCards(container, preview.services, { linkText: '본문 미리 읽기' });
    initShareButton(`${label} 주일 말씀 미리 보기`, preview.services, 'preview');
  } else {
    container.innerHTML = `
      <article class="sermon-card">
        <p class="section-lead">${label} 주일 말씀을 준비하고 있습니다.</p>
        <p>주보가 나오면 설교 제목과 성경 본문을 이곳에서 미리 읽으실 수 있습니다. 그동안 이번 주일 말씀을 다시 보며 은혜를 나눠 보세요.</p>
        <p><a class="btn btn--primary" href="sermons.html">이번 주일 말씀 보기</a></p>
      </article>`;
  }
}

async function initSermons() {
  const homeContainer = document.getElementById('home-sermons');
  const pageSundayContainer = document.getElementById('sermons-sunday-list');
  const pageArchiveContainer = document.getElementById('sermons-archive-list');
  const previewContainer = document.getElementById('preview-list');
  const previewCardSub = document.getElementById('preview-card-sub');
  const sundayDateLabel = document.getElementById('sermons-sunday-label');

  if (!homeContainer && !pageSundayContainer && !previewContainer) return;

  try {
    const [data, preview] = await Promise.all([
      fetchJson('./data/sermons.json'),
      fetchJson('./data/preview.json').catch(() => ({ date: '', services: [] })),
    ]);
    const today = getKoreaToday();

    if (previewContainer) renderPreviewPage(previewContainer, preview, today);
    if (previewCardSub) {
      previewCardSub.textContent =
        preview.date > today ? `${formatMonthDay(preview.date)} 주일 말씀` : '예배 전에 읽는 주일 말씀';
    }

    const heroYoutubeBtn = document.getElementById('hero-youtube-btn');
    if (heroYoutubeBtn && data.youtubeChannelUrl) {
      heroYoutubeBtn.setAttribute('href', data.youtubeChannelUrl);
    }

    // 미리 보기로 올린 말씀은 그 주일이 되면 자동으로 '말씀 보기'에 나옵니다.
    let current = data.currentSunday;
    if (preview.date && preview.date <= today && preview.date > current.date) {
      const [year] = preview.date.split('-');
      current = { ...preview, sundayLabel: `${year}년 ${formatMonthDay(preview.date)} 주일 말씀` };
    }

    const sundayContainer = homeContainer || pageSundayContainer;
    if (sundayContainer) {
      sundayDateLabel.textContent = current.sundayLabel;
      renderSermonCards(sundayContainer, current.services, {
        youtubeUrl: data.youtubeChannelUrl,
        linkText: '말씀 보기',
      });
      initShareButton(`${formatMonthDay(current.date)} 주일 말씀`, current.services, 'sermons');
    }

    if (pageArchiveContainer) {
      const archive = data.archive || [];
      const isDawn = (item) => item.part === DAWN_PART;
      const dawnItems = archive.filter(isDawn);
      const render = (items) => items.map((item) => renderArchiveItem(item, data.youtubeChannelUrl));

      renderFoldedList(pageArchiveContainer, render(archive.filter((item) => !isDawn(item))));
      renderFoldedList(document.getElementById('sermons-dawn-list'), render(dawnItems));
      document.getElementById('dawn').hidden = !dawnItems.length;
      document.querySelector('.jump-links [href="#dawn"]').hidden = !dawnItems.length;

      // '#dawn'이 붙은 주소로 바로 들어오면 내용이 채워진 뒤 그 자리로 다시 옮깁니다.
      if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  } catch (error) {
    console.error(error);
  }
}

// 예배시간 바로가기로 들어오면 접어 둔 예배시간표를 펼쳐 둡니다.
function initWorshipTimes() {
  const times = document.querySelector('.times-details');
  if (!times) return;

  const openTimes = () => {
    times.open = true;
  };
  if (window.location.hash === '#worship-times') openTimes();
  document.querySelector('.jump-links [href="#worship-times"]').addEventListener('click', openTimes);
}

/* ==========================================================================
   Daily Prayer Card (index.html)
   - 잠깐 보고 하루 종일 마음에 머물 수 있도록 핵심 한 문장과 짧은 말씀만 먼저 노출
   - 주보 5면의 상세 기도제목 목록은 <details>로 접어 필요할 때만 펼쳐 확인
   ========================================================================== */
async function initDailyPrayer() {
  const root = document.getElementById('daily-prayer-root');
  if (!root) return;

  try {
    const data = await fetchJson('./data/prayers.json');
    const items = data.dailyItems || [];
    if (!items.length) return;

    const todayIdx = getKoreaWeekdayIndex();
    let selectedIdx = items.some((i) => i.dayIndex === todayIdx) ? todayIdx : 0;

    const render = () => {
      const item = items.find((i) => i.dayIndex === selectedIdx) || items[0];
      const isToday = item.dayIndex === todayIdx;
      const corePrayer = item.prayerShort || item.prayer || '';
      const shortVerse = item.verseShort || item.verse || '';
      const details = Array.isArray(item.details) ? item.details : [];

      root.innerHTML = `
        <div class="prayer-card">
          <div class="prayer-top">
            <span class="prayer-badge">
              ${escapeHtml(item.dayLabel)}${isToday ? ' · 오늘의 기도' : ''} · ${escapeHtml(item.category)}
            </span>
            <div class="day-selector" role="group" aria-label="요일별 기도 선택">
              ${items
                .map(
                  (d) => `
                  <button
                    type="button"
                    class="day-btn"
                    data-day-index="${d.dayIndex}"
                    aria-pressed="${d.dayIndex === selectedIdx}"
                  >
                    ${escapeHtml(d.dayLabel.slice(0, 1))}
                  </button>
                `
                )
                .join('')}
            </div>
          </div>

          <p class="prayer-core">“${escapeHtml(corePrayer)}”</p>

          <p class="prayer-verse-line">
            ${escapeHtml(shortVerse)}
            <span class="prayer-ref">${escapeHtml(item.reference)}</span>
          </p>

          ${
            details.length
              ? `
            <details class="prayer-details">
              <summary>자세한 기도제목 보기</summary>
              <ol class="prayer-details-list">
                ${details.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
              </ol>
            </details>
          `
              : ''
          }
        </div>
      `;

      root.querySelectorAll('.day-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedIdx = Number(btn.dataset.dayIndex);
          render();
        });
      });
    };

    render();
  } catch (error) {
    console.error(error);
  }
}

/* ==========================================================================
   News, Bulletin PDF, Offering Accounts, Pastoral Events & Volunteers
   ========================================================================== */
function renderOfferingCards(containers, offering) {
  if (!containers.length || !offering?.accounts?.length) return;

  const html = `
    <div class="offering-box">
      <div>
        <p class="eyebrow">Online Offering</p>
        <h2 style="font-size: 1.35rem; margin-top: 0.3rem;">온라인 헌금 계좌 안내</h2>
        <p class="section-lead" style="margin-top: 0.35rem;">${escapeHtml(offering.guide || '')}</p>
      </div>
      <div class="offering-grid">
        ${offering.accounts
          .map(
            (acc, idx) => `
          <div class="offering-card">
            <span class="offering-purpose">${escapeHtml(acc.purpose)}</span>
            <p class="offering-number">${escapeHtml(acc.bank)} <span style="white-space: nowrap;">${escapeHtml(acc.accountNumber)}</span></p>
            <div class="offering-meta">
              <span>예금주: ${escapeHtml(acc.holder)}</span>
              <button
                type="button"
                class="btn btn--outline btn--sm"
                data-copy-account="${escapeHtml(acc.bank)} ${escapeHtml(acc.accountNumber)}"
                data-copy-feedback-id="offering-copy-status-${idx}"
              >
                계좌번호 복사
              </button>
            </div>
            <span id="offering-copy-status-${idx}" class="copy-status" role="status" aria-live="polite"></span>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;

  containers.forEach((container) => {
    container.innerHTML = html;
    container.querySelectorAll('[data-copy-account]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const value = btn.getAttribute('data-copy-account');
        const statusEl = container.querySelector(`#${btn.getAttribute('data-copy-feedback-id')}`);
        if (!value) return;
        try {
          await navigator.clipboard.writeText(value);
          if (statusEl) {
            statusEl.textContent = '계좌번호가 복사되었습니다.';
            setTimeout(() => {
              statusEl.textContent = '';
            }, 2600);
          }
        } catch {
          if (statusEl) statusEl.textContent = value;
        }
      });
    });
  });
}

// 홈에는 소식과 일정을 2건씩 제목만 보여 줍니다. 자세한 내용은 교회소식 페이지에 있습니다.
const HOME_NEWS_ITEMS = 2;
// 매주 같은 안내(표어, 새가족 환영)는 이번 주 소식보다 뒤로 보냅니다.
const STANDING_CATEGORIES = ['표어·미션', '새가족'];

function pickHomeNotices(announcements) {
  const isStanding = (item) => STANDING_CATEGORIES.includes(item.category);
  return [...announcements.filter((item) => !isStanding(item)), ...announcements.filter(isStanding)].slice(
    0,
    HOME_NEWS_ITEMS
  );
}

function renderHomeItem(section, metaHtml, title) {
  return `
    <li class="compact-item">
      <a class="compact-link" href="news.html#${section}">
        <span class="compact-meta">${metaHtml}</span>
        <span class="compact-title">${escapeHtml(title)}</span>
      </a>
    </li>
  `;
}

/**
 * 광고 한 건: 제목과 한 줄 요약만 보이다가 누르면 전체 내용이 펼쳐집니다.
 * 날짜는 모든 광고가 같은 주보 날짜라 표시하지 않습니다.
 */
function renderNotice(item) {
  const title = item.title || '';
  const paragraphs = [item.summary, item.detail].filter(Boolean);
  const head = `
    <span class="compact-meta"><span class="tag-pill">${escapeHtml(item.category)}</span></span>
    <span class="notice-title">${escapeHtml(title)}</span>
  `;

  if (!paragraphs.length) {
    return `<li class="archive-item">${head}</li>`;
  }

  // 긴 문장을 줄인 제목("…")은 그 자체가 요약이므로 같은 말을 미리보기로 반복하지 않습니다.
  const titleIsExcerpt = title.endsWith('…') && paragraphs[0].startsWith(title.slice(0, -1));
  const preview = titleIsExcerpt ? '' : `<span class="notice-preview">${escapeHtml(paragraphs[0])}</span>`;

  return `
    <li class="archive-item">
      <details class="notice-accordion">
        <summary>
          ${head}
          ${preview}
          <span class="notice-more">
            <span class="notice-more-closed">전체 내용 보기</span>
            <span class="notice-more-open">접기</span>
          </span>
        </summary>
        <div class="notice-body">
          ${paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
        </div>
      </details>
    </li>
  `;
}

/**
 * 명단은 한 줄에 들어가면 한 줄로, 넘치면 쉼표 뒤에서만 줄이 바뀌도록 묶습니다.
 * 몇 부를 누가 맡았는지 찾기 쉽도록 주보의 "이름(1부)"를 "1부 이름"으로 바꿔 보여 줍니다.
 */
function renderPeople(people) {
  return String(people || '')
    .split(/,\s*(?![^()]*\))/)
    .map((group) => group.replace(/^([^()]+?)\s*\((\d[\d,·~\s]*부|봉헌)\)$/, '$2 $1'))
    .map((group, i, all) => {
      // 함께 맡은 분들(" · ")이 한 줄을 넘으면 이름과 직분 사이가 아니라 가운뎃점 뒤에서 나눕니다.
      const names = `${group}${i < all.length - 1 ? ',' : ''}`.split(' · ');
      const inner = names
        .map((name, n) => `<span class="people-group">${escapeHtml(name)}${n < names.length - 1 ? ' ·' : ''}</span>`)
        .join(' ');
      return `<span class="people-group">${inner}</span>`;
    })
    .join(' ');
}

function bulletinFileName(date) {
  return `늘좋은교회-주보-${escapeHtml(date)}.pdf`;
}

/** 지난 주보는 내용을 화면에 싣지 않고 PDF 다운로드만 제공합니다. 없으면 영역을 숨깁니다. */
function renderPastBulletins(bulletins) {
  const section = document.getElementById('past-bulletins');
  const list = document.getElementById('past-bulletins-list');
  if (!section || !list) return;

  section.hidden = !bulletins.length;
  list.innerHTML = bulletins
    .map(
      (b) => `
      <li>
        <a class="past-bulletin-link" href="${escapeHtml(b.pdfUrl)}" download="${bulletinFileName(b.date)}">
          <span>${escapeHtml(b.label)}</span>
          <span class="past-bulletin-action">PDF 다운로드 ↓</span>
        </a>
      </li>
    `
    )
    .join('');
}

async function initNewsAndEvents() {
  const homeNewsList = document.getElementById('home-news-list');
  const homeEventsList = document.getElementById('home-events-list');
  const bulletinCard = document.getElementById('bulletin-card');
  const fullNewsList = document.getElementById('news-full-list');
  const eventsTableBody = document.getElementById('events-table-body');
  const volunteersBody = document.getElementById('volunteers-table-body');
  const volunteersMeta = document.getElementById('volunteers-meta');
  const offeringContainers = Array.from(document.querySelectorAll('[data-offering-root]'));

  if (
    !homeNewsList &&
    !homeEventsList &&
    !bulletinCard &&
    !fullNewsList &&
    !eventsTableBody &&
    !volunteersBody &&
    !offeringContainers.length
  ) {
    return;
  }

  try {
    if (homeNewsList || bulletinCard || fullNewsList || volunteersBody || offeringContainers.length) {
      const newsData = await fetchJson('./data/news.json');
      const announcements = newsData.announcements || [];

      if (offeringContainers.length && newsData.offering) {
        renderOfferingCards(offeringContainers, newsData.offering);
      }

      if (homeNewsList) {
        homeNewsList.innerHTML = pickHomeNotices(announcements)
          .map((item) => renderHomeItem('announcements', `<span class="tag-pill">${escapeHtml(item.category)}</span>`, item.title))
          .join('');
      }

      if (bulletinCard && newsData.bulletin) {
        const b = newsData.bulletin;
        const actionHtml = b.pdfUrl
          ? `<a class="btn btn--primary" href="${escapeHtml(b.pdfUrl)}" download="${bulletinFileName(b.date)}">PDF 주보 다운로드 ↓</a>`
          : `<span class="btn btn--outline" aria-disabled="true">주보 준비 중</span>`;

        bulletinCard.innerHTML = `
          <div>
            <h2 style="font-size: 1.4rem;">${escapeHtml(newsData.weekLabel || '금주의 주보')}</h2>
            ${b.statusNote ? `<p class="section-lead" style="margin-top: 0.35rem;">${escapeHtml(b.statusNote)}</p>` : ''}
          </div>
          <div>${actionHtml}</div>
        `;
      }

      document.querySelectorAll('[data-news-week]').forEach((el) => {
        el.textContent = newsData.weekLabel || '';
      });

      renderPastBulletins(newsData.pastBulletins || []);

      if (fullNewsList) {
        fullNewsList.innerHTML = announcements.map(renderNotice).join('');
      }

      if (volunteersBody && newsData.nextWeekVolunteers) {
        const v = newsData.nextWeekVolunteers;
        if (volunteersMeta) {
          volunteersMeta.textContent = `${v.serviceDate} · ${v.privacyNote}`;
        }
        volunteersBody.innerHTML = (v.roles || [])
          .map(
            (row) => `
            <tr>
              <th scope="row">${escapeHtml(row.role)}</th>
              <td class="people-cell"><div>${renderPeople(row.people)}</div></td>
            </tr>
          `
          )
          .join('');
      }
    }

    if (homeEventsList || eventsTableBody) {
      const eventsData = await fetchJson('./data/events.json');
      // 끝난 일정은 다음 날(한국 시간)부터 자동으로 숨깁니다.
      const today = getKoreaToday();
      const schedule = (eventsData.pastoralSchedule || []).filter((evt) => (evt.endDate || evt.date) >= today);
      const placeAndNote = (evt) => [evt.location, evt.note].filter(Boolean).map(escapeHtml).join(' · ');

      if (homeEventsList) {
        homeEventsList.innerHTML = !schedule.length
          ? '<li class="compact-item"><p class="compact-desc">새 일정이 정해지면 알려 드리겠습니다.</p></li>'
          : schedule
          .slice(0, HOME_NEWS_ITEMS)
          .map((evt) =>
            renderHomeItem(
              'schedule',
              `<span class="tag-pill">${escapeHtml(evt.dateLabel)}</span><span>${escapeHtml(evt.timeLabel)}</span>`,
              evt.title
            )
          )
          .join('');
      }

      if (eventsTableBody) {
        eventsTableBody.innerHTML = !schedule.length
          ? '<tr><td colspan="5">새 일정이 정해지면 알려 드리겠습니다.</td></tr>'
          : schedule
          .map(
            (evt) => `
            <tr>
              <th scope="row">${escapeHtml(evt.dateLabel)}</th>
              <td data-label="시간"><span class="time-accent">${escapeHtml(evt.timeLabel)}</span></td>
              <td data-label="일정">${escapeHtml(evt.title)}</td>
              ${
                placeAndNote(evt)
                  ? `<td data-label="장소 · 비고">${placeAndNote(evt)}</td>`
                  : '<td data-label="장소 · 비고" class="is-empty"></td>'
              }
              <td data-label="캘린더">
                ${
                  evt.googleCalendarUrl
                    ? `<a class="youtube-link" href="${escapeHtml(evt.googleCalendarUrl)}" target="_blank" rel="noopener noreferrer">구글 캘린더 ↗</a>`
                    : `<a class="youtube-link" href="${escapeHtml(eventsData.icsUrl || 'data/evergoodch.ics')}" download="evergoodch-schedule.ics">.ics 저장 ↓</a>`
                }
              </td>
            </tr>
          `
          )
          .join('');
      }
    }
  } catch (error) {
    console.error(error);
  }
}

/* ==========================================================================
   Google Photos Shared Albums (index.html & gallery.html)
   ========================================================================== */
async function initAlbums() {
  const homeAlbums = document.getElementById('home-albums-grid');
  const galleryAlbums = document.getElementById('gallery-albums-grid');
  const galleryNote = document.getElementById('gallery-note');

  if (!homeAlbums && !galleryAlbums) return;

  try {
    const data = await fetchJson('./data/albums.json');
    // 실제 구글 포토 공유 링크가 들어간 앨범만 보여 줍니다 (임시 앨범은 숨김).
    const albums = (data.albums || []).filter((album) =>
      /^https:\/\/photos\.(app\.goo\.gl|google\.com\/share)\/.+/.test(album.googlePhotosUrl || '')
    );

    const homeSection = document.getElementById('home-albums');
    if (homeSection) homeSection.hidden = !albums.length;

    if (!albums.length) {
      if (galleryNote) galleryNote.textContent = '교회의 소중한 순간을 담은 앨범을 준비하고 있습니다.';
      if (galleryAlbums) galleryAlbums.innerHTML = '<p class="section-lead">곧 사진으로 인사드리겠습니다.</p>';
      return;
    }

    if (galleryNote && data.note) {
      galleryNote.textContent = data.note;
    }

    const renderCards = (items, showDesc) =>
      items
        .map(
          (album) => `
          <a
            class="album-card"
            href="${escapeHtml(album.googlePhotosUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <div class="album-thumb-wrap">
              <img
                src="${escapeHtml(album.thumbnail)}"
                alt="${escapeHtml(album.alt)}"
                width="800"
                height="600"
                loading="lazy"
              />
            </div>
            <div class="album-body">
              <div class="album-meta">
                <span>${escapeHtml(album.category)}</span>
                <time datetime="${escapeHtml(album.date.replaceAll('.', '-'))}">${escapeHtml(album.date)}</time>
              </div>
              <h3 class="album-title">${escapeHtml(album.title)}</h3>
              ${showDesc && album.description ? `<p class="compact-desc">${escapeHtml(album.description)}</p>` : ''}
              <span class="album-ext">구글 포토 앨범 보기 ↗</span>
            </div>
          </a>
        `
        )
        .join('');

    if (homeAlbums) {
      homeAlbums.innerHTML = renderCards(albums.slice(0, 4), false);
    }

    if (galleryAlbums) {
      galleryAlbums.innerHTML = renderCards(albums, true);
    }
  } catch (error) {
    console.error(error);
  }
}

/* ==========================================================================
   Copy Address Helper (about.html)
   ========================================================================== */
function initCopyAddress() {
  const button = document.querySelector('[data-copy-address]');
  const status = document.getElementById('copy-address-status');
  if (!button) return;

  button.addEventListener('click', async () => {
    const text = button.getAttribute('data-copy-address');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (status) {
        status.textContent = '교회 주소가 복사되었습니다.';
        setTimeout(() => {
          status.textContent = '';
        }, 2800);
      }
    } catch {
      if (status) status.textContent = text;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  // 한 부분에 오류가 나도 나머지 내용은 나오도록 따로 실행합니다.
  for (const init of [
    initCleanAddress,
    initLanguage,
    initNavbar,
    initWorshipTimes,
    initSermons,
    initDailyPrayer,
    initNewsAndEvents,
    initAlbums,
    initCopyAddress,
  ]) {
    try {
      const running = init();
      // 언어를 먼저 정한 뒤 나머지를 그립니다.
      if (init === initLanguage) await running;
    } catch (error) {
      console.error(error);
    }
  }
});
