import { AboutSection } from '../components/Content.jsx';

export default function AboutPage() {
  return (
    <div className="about-page">
      <section className="section-block about-intro">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ABOUT ROOHI HUB</p>
            <h2>A little space for daily remembrance</h2>
            <p className="section-subtitle">
              Roohi Hub brings together practical worship tools and gentle reminders
              in one place, designed to support—not replace—your local mosque and
              trusted sources of Islamic knowledge.
            </p>
          </div>
          <span className="section-mark" aria-hidden="true">☾</span>
        </div>
        <article className="about-description">
          <p className="about-description-copy">
            Roohi-Hub is a modern Islamic web application built with React, created with the vision of providing a peaceful, beautiful, and user-friendly digital space for exploring Islamic knowledge and everyday spiritual practices. The platform brings its Islamic content and features together in an organized multi-page experience, making navigation simple and accessible for everyone. With a focus on simplicity, accessibility, and thoughtful design, Roohi-Hub combines a premium, transparent, iOS-inspired glassmorphism interface with a fully responsive experience across desktop, tablet, and mobile devices. Our goal is to make Islamic content easily accessible through a smooth, elegant, and meaningful digital experience.
          </p>
        </article>
      </section>
      <AboutSection />
    </div>
  );
}
