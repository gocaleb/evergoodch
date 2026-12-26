import { useState } from 'react';
import { churchNews } from '../data/churchData.js';

export default function NewsSection() {
  const [openId, setOpenId] = useState(churchNews[0].id);

  const toggleItem = (id) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section id="news" className="section reveal-section" aria-labelledby="news-heading">
      <div className="container">
        <div className="section-header">
          <p className="section-eyebrow">Church News &amp; Bulletin</p>
          <h2 id="news-heading" className="section-title">
            교회 소식 · 주보
          </h2>
          <p className="section-lead">
            예배 일정 변경, 절기 행사, 교육 모임 등 성도님들께 전하는 최근 소식입니다.
          </p>
        </div>

        <ul className="news-list">
          {churchNews.map((item) => {
            const isOpen = openId === item.id;
            return (
              <li key={item.id} className="news-item">
                <button
                  id={`news-btn-${item.id}`}
                  type="button"
                  className="news-trigger"
                  aria-expanded={isOpen}
                  aria-controls={`news-panel-${item.id}`}
                  onClick={() => toggleItem(item.id)}
                >
                  <span className="news-category">{item.category}</span>
                  <span className="news-title">{item.title}</span>
                  <time className="news-date" dateTime={item.date.replaceAll('.', '-')}>
                    {item.date}
                  </time>
                </button>

                {isOpen && (
                  <div
                    id={`news-panel-${item.id}`}
                    className="news-panel"
                    role="region"
                    aria-labelledby={`news-btn-${item.id}`}
                  >
                    <p>{item.summary}</p>
                    <p>{item.detail}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
