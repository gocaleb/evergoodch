import { newcomerSteps, worshipSchedule } from '../data/churchData.js';

export default function WorshipSection() {
  return (
    <section
      id="worship"
      className="section section--subtle reveal-section"
      aria-labelledby="worship-heading"
    >
      <div className="container">
        <div className="section-header">
          <p className="section-eyebrow">Worship Schedule</p>
          <h2 id="worship-heading" className="section-title">
            예배 안내
          </h2>
          <p className="section-lead">
            모든 예배는 누구나 편안히 참여하실 수 있습니다. 주일 2부 예배는 현장과 온라인으로
            동시에 드려집니다.
          </p>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="worship-table-caption"
          className="table-wrapper"
        >
          <table className="worship-table">
            <caption id="worship-table-caption">늘좋은교회 정기 예배 시간표</caption>
            <thead>
              <tr>
                <th scope="col">예배 구분</th>
                <th scope="col">예배 시간</th>
                <th scope="col">장소</th>
                <th scope="col">안내</th>
              </tr>
            </thead>
            <tbody>
              {worshipSchedule.map((service) => (
                <tr key={service.id}>
                  <th scope="row">{service.name}</th>
                  <td>
                    <span className="worship-time-strong">{service.dayTime}</span>
                  </td>
                  <td>{service.location}</td>
                  <td>{service.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div id="newcomer" className="newcomer-box">
          <div className="newcomer-header">
            <h3>처음 오시는 분을 위한 안내</h3>
            <p>예배 시작 10분 전쯤 오시면 더욱 여유롭게 안내받으실 수 있습니다.</p>
          </div>
          <ol className="newcomer-steps">
            {newcomerSteps.map((item) => (
              <li key={item.step} className="newcomer-step">
                <span className="newcomer-step-label">{item.step}</span>
                <h4>{item.title}</h4>
                <p>{item.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
