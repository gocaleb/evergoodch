import { useState } from 'react';
import { ministries } from '../data/churchData.js';

export default function MinistrySection() {
  const [selectedId, setSelectedId] = useState(ministries[0].id);
  const current = ministries.find((m) => m.id === selectedId) || ministries[0];

  return (
    <section
      id="ministries"
      className="section section--subtle reveal-section"
      aria-labelledby="ministries-heading"
    >
      <div className="container">
        <div className="section-header">
          <p className="section-eyebrow">Next Generation &amp; Fellowship</p>
          <h2 id="ministries-heading" className="section-title">
            다음세대와 함께 자라는 사역
          </h2>
          <p className="section-lead">
            어린아이부터 어르신까지 각 세대가 말씀 안에서 만나고, 따뜻한 교제로 서로를 세워
            갑니다.
          </p>
        </div>

        <div className="ministry-layout">
          <img
            className="ministry-photo"
            src="/images/fellowship-community.jpg"
            alt="따뜻한 햇살이 드는 늘좋은교회 친교 카페에서 교제하는 성도들"
            width={1200}
            height={900}
            loading="lazy"
          />

          <div>
            <div className="ministry-tabs" role="tablist" aria-label="교회 사역 부서 선택">
              {ministries.map((item) => (
                <button
                  key={item.id}
                  id={`tab-${item.id}`}
                  type="button"
                  role="tab"
                  className="ministry-tab"
                  aria-selected={item.id === current.id}
                  aria-controls={`panel-${item.id}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div
              id={`panel-${current.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${current.id}`}
              className="ministry-panel"
            >
              <p className="ministry-schedule">{current.schedule}</p>
              <h3>{current.headline}</h3>
              <p>{current.description}</p>
              <ul className="ministry-highlights">
                {current.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
