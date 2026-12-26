import { churchInfo, visionValues } from '../data/churchData.js';

export default function AboutSection() {
  return (
    <section id="about" className="section reveal-section" aria-labelledby="about-heading">
      <div className="container">
        <div className="section-header">
          <p className="section-eyebrow">About &amp; Vision</p>
          <h2 id="about-heading" className="section-title">
            주님의 은혜가 일상의 기쁨으로 흐르는 {churchInfo.name}
          </h2>
          <p className="section-lead">
            바쁘고 지친 한 주를 지나 주일 아침 성전에 모일 때, 누구든 따뜻하게 환대받고 말씀의
            위로와 소망을 회복하는 건강한 신앙 공동체를 꿈꿉니다.
          </p>
        </div>

        <div className="about-grid">
          <ol className="vision-list">
            {visionValues.map((item) => (
              <li key={item.number} className="vision-item">
                <span className="vision-num" aria-hidden="true">
                  {item.number}
                </span>
                <div className="vision-body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </li>
            ))}
          </ol>

          <figure className="about-figure">
            <img
              src="/images/worship-word.jpg"
              alt="따뜻한 아침 햇살 아래 놓인 펼쳐진 성경과 찻잔"
              width={1200}
              height={900}
              loading="lazy"
            />
            <figcaption className="about-caption">
              “늘좋은교회는 화려함보다 진실함을, 속도보다 동행을 소중히 여깁니다. 여러분의 삶의
              자리마다 주님의 평강이 늘 함께하시기를 기도합니다.”
              <span className="about-pastor">
                {churchInfo.name} {churchInfo.seniorPastor}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
