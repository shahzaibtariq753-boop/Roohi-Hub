import { useEffect } from 'react';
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

function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isAboutPage = pathname.toLowerCase().replace(/\/+$/, '') === '/about';
  const showFooter =
    pathname === '/' ||
    isAboutPage;

  useMuslimDailyFeatures(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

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
      <BottomNavigation />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="prayer" element={<PrayerPage />} />
          <Route path="prayer-alarms" element={<PrayerAlarmsPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="qibla" element={<QiblaPage />} />
          <Route path="quran" element={<QuranPage />} />
          <Route path="names" element={<NamesPage />} />
          <Route path="duas-azkar" element={<DuasAzkarPage />} />
          <Route path="tasbeeh" element={<TasbeehPage />} />
          <Route path="saved" element={<SavedPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
