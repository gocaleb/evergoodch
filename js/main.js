/**
 * 대한예수교장로회 늘좋은교회 홈페이지 메인 스크립트
 * - 전체 제작 방향·자동화 파이프라인·수정 주의사항은 루트 CLAUDE.md 참고
 * - 순수 Vanilla JS (무빌드 Cloudflare Pages 정적 호스팅 기준)
 * - 주요 역할:
 *   1) Popover API + ResizeObserver 기반 반응형 내비게이션 & 중첩 드롭다운
 *   2) data/*.json 비동기 로드 및 페이지별 안전한 렌더링 (escapeHtml 필수)
 *   3) 요일별 '매일 1분 언약기도 & 선교지 기도' 자동 순환 (Asia/Seoul KST 기준)
 *   4) 온라인 헌금 계좌번호 및 교회 주소 1-tap 클립보드 복사
 */

// 1. Popover API 조건부 폴리필 로드 (네이티브 미지원 구형 브라우저 대응)
if (typeof HTMLElement !== 'undefined' && !Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js');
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

    const wasMenuOpen = !wasWide && menu.matches(':popover-open');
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
          // Ignore if polyfill is still initializing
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
      if (typeof dropdownList.showPopover === 'function' && !dropdownList.matches(':popover-open')) {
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
        if (dropdownList.matches(':popover-open') && typeof dropdownList.hidePopover === 'function') {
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
function renderSundaySermonCards(container, data) {
  const services = data.currentSunday?.services || [];
  if (!services.length) return;

  container.innerHTML = services
    .map(
      (service) => `
      <article class="sermon-card">
        <div class="sermon-part">
          <span>${escapeHtml(service.part)}</span>
          <span class="sermon-time">${escapeHtml(service.time)}</span>
        </div>
        <h3>${escapeHtml(service.title)}</h3>
        <p class="sermon-scripture">${escapeHtml(service.scripture)}</p>

        <details class="scripture-accordion">
          <summary>주일 말씀 미리 읽기</summary>
          <div class="scripture-body">
            ${(service.previewVerses || [])
              .map((verse) => `<p>${escapeHtml(verse)}</p>`)
              .join('')}
            ${
              service.meditation
                ? `<p class="scripture-meditation">${escapeHtml(service.meditation)}</p>`
                : ''
            }
          </div>
        </details>

        <div class="sermon-card-actions">
          <span>${escapeHtml(service.preacher)}</span>
          <a
            class="youtube-link"
            href="${escapeHtml(service.youtubeUrl || data.youtubeChannelUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            유튜브 설교 보기 ↗
          </a>
        </div>
      </article>
    `
    )
    .join('');
}

async function initSermons() {
  const homeContainer = document.getElementById('home-sermons');
  const pageSundayContainer = document.getElementById('sermons-sunday-list');
  const pageArchiveContainer = document.getElementById('sermons-archive-list');
  const sundayDateLabel = document.getElementById('sermons-sunday-label');

  if (!homeContainer && !pageSundayContainer && !pageArchiveContainer) return;

  try {
    const data = await fetchJson('./data/sermons.json');

    const heroYoutubeBtn = document.getElementById('hero-youtube-btn');
    if (heroYoutubeBtn && data.youtubeChannelUrl) {
      heroYoutubeBtn.setAttribute('href', data.youtubeChannelUrl);
    }

    if (sundayDateLabel && data.currentSunday?.sundayLabel) {
      sundayDateLabel.textContent = data.currentSunday.sundayLabel;
    }

    if (homeContainer) {
      renderSundaySermonCards(homeContainer, data);
    }

    if (pageSundayContainer) {
      renderSundaySermonCards(pageSundayContainer, data);
    }

    if (pageArchiveContainer) {
      const archive = data.archive || [];
      pageArchiveContainer.innerHTML = archive
        .map(
          (item) => `
          <li class="archive-item">
            <div class="archive-top">
              <div class="compact-meta">
                <span>${escapeHtml(item.part)}</span>
                <time datetime="${escapeHtml(item.date)}">${escapeHtml(item.date)}</time>
                <span>${escapeHtml(item.scripture)}</span>
              </div>
              <a
                class="youtube-link"
                href="${escapeHtml(item.youtubeUrl || data.youtubeChannelUrl)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                YouTube 영상 보기 ↗
              </a>
            </div>
            <h3>${escapeHtml(item.title)}</h3>
            <p class="compact-desc">${escapeHtml(item.summary)}</p>
          </li>
        `
        )
        .join('');
    }
  } catch (error) {
    console.error(error);
  }
}

/* ==========================================================================
   Daily 1-Minute Covenant & Mission Prayer Card (index.html)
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

      root.innerHTML = `
        <div class="prayer-card">
          <div class="prayer-top">
            <span class="prayer-badge">
              ${escapeHtml(item.dayLabel)}${isToday ? ' · 오늘의 기도' : ''} · ${escapeHtml(item.category)}
            </span>
            <div class="day-selector" role="group" aria-label="요일별 언약기도 및 선교지 기도 선택">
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

          <h3 class="prayer-title">${escapeHtml(item.title)}</h3>

          <div class="prayer-verse-box">
            <p class="prayer-verse">“${escapeHtml(item.verse)}”</p>
            <span class="prayer-ref">${escapeHtml(item.reference)}</span>
          </div>

          <div class="prayer-text">
            ${escapeHtml(item.prayer)
              .split('\n')
              .map((line) => `<p>${line}</p>`)
              .join('')}
          </div>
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

/**
 * 광고 한 건: 제목과 한 줄 요약만 보이다가 누르면 전체 내용이 펼쳐집니다.
 * 날짜는 모든 광고가 같은 주보 날짜라 표시하지 않습니다.
 */
function renderNotice(item, itemClass) {
  const title = item.title || '';
  const paragraphs = [item.summary, item.detail].filter(Boolean);
  const head = `
    <span class="compact-meta"><span class="tag-pill">${escapeHtml(item.category)}</span></span>
    <span class="notice-title">${escapeHtml(title)}</span>
  `;

  if (!paragraphs.length) {
    return `<li class="${itemClass}">${head}</li>`;
  }

  // 긴 문장을 줄인 제목("…")은 그 자체가 요약이므로 같은 말을 미리보기로 반복하지 않습니다.
  const titleIsExcerpt = title.endsWith('…') && paragraphs[0].startsWith(title.slice(0, -1));
  const preview = titleIsExcerpt ? '' : `<span class="notice-preview">${escapeHtml(paragraphs[0])}</span>`;

  return `
    <li class="${itemClass}">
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
        homeNewsList.innerHTML = announcements.slice(0, 4).map((item) => renderNotice(item, 'compact-item')).join('');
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
        fullNewsList.innerHTML = announcements.map((item) => renderNotice(item, 'archive-item')).join('');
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
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
      const schedule = (eventsData.pastoralSchedule || []).filter((evt) => (evt.endDate || evt.date) >= today);
      const placeAndNote = (evt) => [evt.location, evt.note].filter(Boolean).map(escapeHtml).join(' · ');

      if (homeEventsList) {
        homeEventsList.innerHTML = !schedule.length
          ? '<li class="compact-item"><p class="compact-desc">새 일정이 정해지면 알려 드리겠습니다.</p></li>'
          : schedule
          .slice(0, 3)
          .map(
            (evt) => `
            <li class="compact-item">
              <div class="compact-meta">
                <span class="tag-pill">${escapeHtml(evt.dateLabel)}</span>
                <span>${escapeHtml(evt.timeLabel)}</span>
              </div>
              <span class="compact-title">${escapeHtml(evt.title)}</span>
              ${placeAndNote(evt) ? `<p class="compact-desc">${placeAndNote(evt)}</p>` : ''}
            </li>
          `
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

document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initSermons();
  initDailyPrayer();
  initNewsAndEvents();
  initAlbums();
  initCopyAddress();
});
