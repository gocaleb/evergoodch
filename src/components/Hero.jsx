import { churchInfo } from '../data/churchData.js';

export default function Hero() {
  return (
    <section id="top" className="hero" aria-label="교회 환영 배너">
      <div className="hero-media">
        <img
          src="/images/sanctuary-hero.jpg"
          alt="아침 햇살이 비추는 늘좋은교회 본당 예배실"
          width={1408}
          height={768}
          fetchPriority="high"
        />
        <div className="hero-scrim" aria-hidden="true" />
      </div>

      <div className="container hero-content">
        <div className="hero-copy">
          <p className="hero-kicker">
            {churchInfo.denomination} · {churchInfo.englishName}
          </p>
          <h1 className="hero-title">{churchInfo.tagline}</h1>
          <p className="hero-verse">
            “{churchInfo.mottoVerse}”
            <cite>{churchInfo.mottoReference}</cite>
          </p>
          <div className="hero-actions">
            <a id="cta-worship" className="btn btn--primary" href="#worship">
              주일 예배 안내
            </a>
            <a id="cta-newcomer" className="btn btn--outline-light" href="#newcomer">
              처음 오셨나요?
            </a>
          </div>
        </div>

        <dl className="hero-strip" aria-label="주요 예배 및 안내 요약">
          {churchInfo.heroQuickInfo.map((item) => (
            <div key={item.label} className="hero-strip-item">
              <dt className="hero-strip-label">{item.label}</dt>
              <dd className="hero-strip-value">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
