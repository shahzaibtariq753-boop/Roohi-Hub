import { useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import {
  AmbientBackground,
  SiteFooter,
  SiteHeader,
  Toast,
} from './components/Content.jsx';
import AboutPage from './pages/AboutPage.jsx';
import DuasAzkarPage from './pages/DuasAzkarPage.jsx';
import HomePage from './pages/HomePage.jsx';
import NamesPage from './pages/NamesPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import PrayerPage from './pages/PrayerPage.jsx';
import QiblaPage from './pages/QiblaPage.jsx';
import QuranPage from './pages/QuranPage.jsx';
import SavedPage from './pages/SavedPage.jsx';
import TasbeehPage from './pages/TasbeehPage.jsx';
import { useMuslimDailyFeatures } from './useMuslimDailyFeatures.js';

function AppLayout() {
  const { pathname } = useLocation();
  const showFooter =
    pathname === '/' ||
    pathname.toLowerCase().replace(/\/+$/, '') === '/about';

  useMuslimDailyFeatures(pathname);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AmbientBackground />
      <SiteHeader />
      <main className="page-shell" id="main-content">
        <div key={pathname} className="route-page">
          <Outlet />
        </div>
        {showFooter && <SiteFooter />}
      </main>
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
