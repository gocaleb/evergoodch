import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import AboutSection from './components/AboutSection.jsx';
import WorshipSection from './components/WorshipSection.jsx';
import SermonSection from './components/SermonSection.jsx';
import MinistrySection from './components/MinistrySection.jsx';
import NewsSection from './components/NewsSection.jsx';
import LocationSection from './components/LocationSection.jsx';
import Footer from './components/Footer.jsx';

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        본문으로 바로가기
      </a>
      <Header />
      <main id="main-content">
        <Hero />
        <AboutSection />
        <WorshipSection />
        <SermonSection />
        <MinistrySection />
        <NewsSection />
        <LocationSection />
      </main>
      <Footer />
    </>
  );
}
