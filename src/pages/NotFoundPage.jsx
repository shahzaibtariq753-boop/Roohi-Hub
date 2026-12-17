import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="section-block not-found" aria-labelledby="not-found-title">
      <p className="eyebrow">404 · PAGE NOT FOUND</p>
      <h1 id="not-found-title">This page could not be found</h1>
      <p className="section-subtitle">
        The address may have changed, or the page may no longer be available.
      </p>
      <Link to="/" className="primary-button">Return to Roohi Hub</Link>
    </section>
  );
}
