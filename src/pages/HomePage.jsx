import { Link } from 'react-router-dom';
import { WelcomeSection } from '../components/Content.jsx';

const tools = [
  {
    to: '/calendar',
    icon: '▦',
    title: 'Roohi Calendar',
    description: 'Plan around Hijri dates, Islamic occasions, Ramadan, fasting and reminders.',
  },
  {
    to: '/prayer',
    icon: '◷',
    title: 'Prayer times',
    description: 'Daily timings for your chosen city or current location.',
  },
  {
    to: '/prayer-alarms',
    icon: '◉',
    title: 'Prayer alarms',
    description: 'Customize prayer alerts, sounds, and personal alarm times.',
  },
  {
    to: '/qibla',
    icon: '🧭',
    title: 'Qibla navigator',
    description: 'Find the Kaaba direction with location or a manual search.',
  },
  {
    to: '/quran',
    icon: '▤',
    title: 'The Holy Quran',
    description: 'Read Arabic alongside an English or Urdu translation.',
  },
  {
    to: '/names',
    icon: '✧',
    title: '99 Names of Allah',
    description: 'Explore the names, meanings, and save favorites.',
  },
  {
    to: '/duas-azkar',
    icon: '۞',
    title: 'Duas & Azkar',
    description: 'Read selected duas and track your daily remembrance.',
  },
  {
    to: '/tasbeeh',
    icon: '📿',
    title: 'Digital Tasbeeh',
    description: 'Choose a dhikr, set a personal goal, and keep count.',
  },
  {
    to: '/saved',
    icon: '☆',
    title: 'Saved collection',
    description: 'Return to Quran verses, Names, duas, and azkar you saved.',
  },
];

export default function HomePage() {
  return (
    <div className="home-page">
      <WelcomeSection />
      <section className="section-block" aria-labelledby="daily-tools-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR DAILY COMPANION</p>
            <h2 id="daily-tools-title">Explore Roohi Hub</h2>
            <p className="section-subtitle">
              Choose a tool to continue your daily journey of worship and reflection.
            </p>
          </div>
          <span className="section-mark" aria-hidden="true">✦</span>
        </div>
        <div className="tool-directory">
          {tools.map(({ to, icon, title, description }) => (
            <Link className="tool-card" to={to} key={to}>
              <span className="tool-card-icon" aria-hidden="true">{icon}</span>
              <span className="tool-card-copy">
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <span className="tool-card-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
