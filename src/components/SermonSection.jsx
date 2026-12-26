import { useEffect, useRef, useState } from 'react';
import { sermons } from '../data/churchData.js';

const CATEGORIES = ['전체', '주일예배', '수요예배'];

export default function SermonSection() {
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [activeSermon, setActiveSermon] = useState(null);
  const dialogRef = useRef(null);

  const featuredSermon = sermons.find((s) => s.featured) || sermons[0];
  const filteredSermons = sermons.filter((sermon) => {
    if (selectedCategory === '전체') return sermon.id !== featuredSermon.id;
    return sermon.category === selectedCategory;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeSermon) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [activeSermon]);

  const handleDialogClick = (event) => {
    if (event.target === dialogRef.current) {
      setActiveSermon(null);
    }
  };

  return (
    <section id="sermons" className="section reveal-section" aria-labelledby="sermons-heading">
      <div className="container">
        <div className="sermon-toolbar">
          <div className="section-header">
            <p className="section-eyebrow">Word &amp; Sermons</p>
            <h2 id="sermons-heading" className="section-title">
              말씀과 설교
            </h2>
            <p className="section-lead">
              한 주간 붙들고 묵상할 주일과 수요 예배 말씀을 나누어 드립니다.
            </p>
          </div>

          <div className="filter-group" role="group" aria-label="설교 분류 필터">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                id={`sermon-filter-${category}`}
                type="button"
                className="filter-btn"
                aria-pressed={selectedCategory === category}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {selectedCategory === '전체' && featuredSermon && (
          <article className="sermon-featured" aria-label="최근 주일 대표 설교">
            <div>
              <div className="sermon-featured-meta">
                <span>최근 주일 말씀</span>
                <span>·</span>
                <time dateTime={featuredSermon.date.replaceAll('.', '-')}>
                  {featuredSermon.date}
                </time>
                <span>·</span>
                <span>{featuredSermon.preacher}</span>
              </div>
              <h3>{featuredSermon.title}</h3>
              <p className="sermon-featured-passage">{featuredSermon.passage}</p>
              <p className="sermon-featured-summary">{featuredSermon.summary}</p>
            </div>

            <div className="sermon-featured-aside">
              <div>
                <p className="sermon-points-title">말씀 핵심 묵상</p>
                <ul className="sermon-points">
                  {featuredSermon.keyPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <div>
                <button
                  id="featured-sermon-open"
                  type="button"
                  className="btn btn--outline-light"
                  onClick={() => setActiveSermon(featuredSermon)}
                >
                  설교 요약 전체 보기
                </button>
              </div>
            </div>
          </article>
        )}

        <div className="sermon-grid">
          {filteredSermons.map((sermon) => (
            <article key={sermon.id} className="sermon-card">
              <div>
                <div className="sermon-card-meta">
                  <span>{sermon.category}</span>
                  <time dateTime={sermon.date.replaceAll('.', '-')}>{sermon.date}</time>
                </div>
                <h3>{sermon.title}</h3>
                <p className="sermon-card-passage">{sermon.passage}</p>
                <p className="sermon-card-summary">{sermon.summary}</p>
              </div>
              <div className="sermon-card-footer">
                <span>{sermon.preacher}</span>
                <button
                  type="button"
                  className="text-link-btn"
                  onClick={() => setActiveSermon(sermon)}
                >
                  말씀 요약 보기 →
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="sermon-dialog"
        aria-labelledby="sermon-dialog-title"
        onCancel={(event) => {
          event.preventDefault();
          setActiveSermon(null);
        }}
        onClick={handleDialogClick}
      >
        {activeSermon && (
          <div className="sermon-dialog-inner">
            <div className="sermon-dialog-top">
              <div>
                <p className="section-eyebrow">
                  {activeSermon.category} · {activeSermon.date}
                </p>
                <h3 id="sermon-dialog-title" style={{ fontSize: '1.45rem', marginTop: '0.3rem' }}>
                  {activeSermon.title}
                </h3>
              </div>
              <button
                type="button"
                className="sermon-dialog-close"
                onClick={() => setActiveSermon(null)}
                aria-label="설교 상세 창 닫기"
              >
                닫기
              </button>
            </div>

            <p className="sermon-card-passage" style={{ margin: 0 }}>
              본문: {activeSermon.passage} · {activeSermon.preacher}
            </p>
            <p style={{ color: 'var(--color-ink-secondary)' }}>{activeSermon.summary}</p>

            <ol className="sermon-dialog-points">
              {activeSermon.keyPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ol>
          </div>
        )}
      </dialog>
    </section>
  );
}
