import { useState } from 'react';
import { churchInfo } from '../data/churchData.js';

export default function LocationSection() {
  const [copied, setCopied] = useState(false);

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(churchInfo.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="location"
      className="section section--subtle reveal-section"
      aria-labelledby="location-heading"
    >
      <div className="container">
        <div className="section-header">
          <p className="section-eyebrow">Location &amp; Contact</p>
          <h2 id="location-heading" className="section-title">
            오시는 길 및 문의
          </h2>
          <p className="section-lead">
            언제든 편안한 마음으로 찾아오실 수 있습니다. 방문이나 신앙 상담이 필요하시면 교회
            사무실로 연락해 주세요.
          </p>
        </div>

        <div className="location-grid">
          <div className="location-card">
            <dl className="location-dl">
              <div className="location-row">
                <dt>주소</dt>
                <dd>
                  {churchInfo.address}
                  <span className="location-sub">{churchInfo.addressDetail}</span>
                </dd>
              </div>
              <div className="location-row">
                <dt>대표 전화</dt>
                <dd>
                  <a href={`tel:${churchInfo.phone}`}>{churchInfo.phone}</a>
                </dd>
              </div>
              <div className="location-row">
                <dt>이메일</dt>
                <dd>
                  <a href={`mailto:${churchInfo.email}`}>{churchInfo.email}</a>
                </dd>
              </div>
              <div className="location-row">
                <dt>사무실 운영</dt>
                <dd>{churchInfo.officeHours}</dd>
              </div>
            </dl>

            <div className="location-actions">
              <button
                id="copy-address-button"
                type="button"
                className="btn btn--primary"
                onClick={handleCopyAddress}
              >
                교회 주소 복사하기
              </button>
              <a className="btn btn--outline" href={`tel:${churchInfo.phone}`}>
                전화 문의하기
              </a>
              <span className="copy-feedback" role="status" aria-live="polite">
                {copied ? '주소가 클립보드에 복사되었습니다.' : ''}
              </span>
            </div>
          </div>

          <div className="transit-box">
            <div className="transit-block">
              <h3>대중교통 안내</h3>
              <ul className="transit-list">
                {churchInfo.transit.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="transit-block">
              <h3>주차 안내</h3>
              <p style={{ color: 'var(--color-ink-secondary)', fontSize: '0.95rem' }}>
                {churchInfo.parking}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
