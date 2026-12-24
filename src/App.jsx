import { useEffect, useState } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import './pwa.css';
import {
  AmbientBackground,
  BottomNavigation,
  SiteFooter,
  SiteHeader,
  Toast,
} from './components/Content.jsx';
import PwaStatus from './components/PwaStatus.jsx';
import AdminApp from './admin/AdminApp.jsx';
import AboutPage from './pages/AboutPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import DuasAzkarPage from './pages/DuasAzkarPage.jsx';
import HomePage from './pages/HomePage.jsx';
import NamesPage from './pages/NamesPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PrayerPage from './pages/PrayerPage.jsx';
import PrayerAlarmsPage from './pages/PrayerAlarmsPage.jsx';
import QiblaPage from './pages/QiblaPage.jsx';
import QuranPage from './pages/QuranPage.jsx';
import SavedPage from './pages/SavedPage.jsx';
import TasbeehPage from './pages/TasbeehPage.jsx';
import { useMuslimDailyFeatures } from './useMuslimDailyFeatures.js';
import { trackSessionStart, trackVisit } from './analytics.js';

function AppLayout({ settings }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isAboutPage = pathname.toLowerCase().replace(/\/+$/, '') === '/about';
  const showFooter =
    pathname === '/' ||
    isAboutPage;

  useMuslimDailyFeatures(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    trackVisit(pathname);
  }, [pathname]);

  useEffect(() => {
    trackSessionStart();
  }, []);

  useEffect(() => {
    function handleAppNavigation(event) {
      const target = event.detail;
      if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
        navigate(target);
      }
    }

    window.addEventListener('roohi:navigate', handleAppNavigation);
    return () => window.removeEventListener('roohi:navigate', handleAppNavigation);
  }, [navigate]);

  if (settings?.maintenanceMode) {
    return (
      <main className="owner-loading">
        <section className="owner-login-card">
          <p className="owner-login-kicker">ROOHI-HUB</p>
          <h1>Temporary maintenance</h1>
          <p>{settings.maintenanceMessage || 'Roohi-Hub is temporarily unavailable.'}</p>
        </section>
      </main>
    );
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AmbientBackground />
      <SiteHeader />
      <PwaStatus />
      <main className={`page-shell app-page-shell${isAboutPage ? ' about-route' : ''}`} id="main-content">
        <div key={pathname} className="route-page">
          <Outlet />
        </div>
        {showFooter && <SiteFooter />}
      </main>
      <BottomNavigation settings={settings} />
      <Toast />
    </>
  );
}

function FeatureGate({ feature, settings, children }) {
  if (settings?.featureVisibility?.[feature] === false) {
    return <NotFoundPage />;
  }
  return children;
}

export default function App() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    fetch('/api/public/settings', { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error('Public settings unavailable');
        return response.json();
      })
      .then(setSettings)
      .catch((error) => console.warn('Public settings could not be loaded:', error));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="owner/*" element={<AdminApp />} />
        <Route element={<AppLayout settings={settings} />}>
          <Route index element={<HomePage settings={settings} />} />
          <Route path="prayer" element={<FeatureGate feature="prayer" settings={settings}><PrayerPage /></FeatureGate>} />
          <Route path="prayer-alarms" element={<FeatureGate feature="prayer-alarms" settings={settings}><PrayerAlarmsPage /></FeatureGate>} />
          <Route path="calendar" element={<FeatureGate feature="calendar" settings={settings}><CalendarPage /></FeatureGate>} />
          <Route path="qibla" element={<FeatureGate feature="qibla" settings={settings}><QiblaPage /></FeatureGate>} />
          <Route path="quran" element={<FeatureGate feature="quran" settings={settings}><QuranPage /></FeatureGate>} />
          <Route path="names" element={<FeatureGate feature="names" settings={settings}><NamesPage /></FeatureGate>} />
          <Route path="duas-azkar" element={<FeatureGate feature="duas" settings={settings}><DuasAzkarPage /></FeatureGate>} />
          <Route path="tasbeeh" element={<FeatureGate feature="tasbeeh" settings={settings}><TasbeehPage /></FeatureGate>} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
