import { churchInfo, navLinks } from '../data/churchData.js';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <h2>
              {churchInfo.name} · {churchInfo.englishName}
            </h2>
            <p>
              {churchInfo.address}
              <br />
              Tel. {churchInfo.phone} · Email. {churchInfo.email}
            </p>
          </div>

          <ul className="footer-links" aria-label="하단 바로가기">
            {navLinks.map((link) => (
              <li key={link.id}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {churchInfo.name}. All rights reserved.
          </span>
          <span>{churchInfo.denomination}</span>
        </div>
      </div>
    </footer>
  );
}
