import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import '../App.css';

export function AmbientBackground() {
  return (
    <>
      <div className="ambient ambient-one" aria-hidden="true"></div>
      <div className="ambient ambient-two" aria-hidden="true"></div>
    </>
  );
}

export function WelcomeSection() {
  return (
    <section className="hero" id="home" aria-labelledby="welcomeTitle">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-line"></span>A MOMENT OF PEACE
        </p>
        <h1 id="welcomeTitle">Assalamu Alaikum!</h1>
        <p className="hero-subtitle">May Allah fill your day with barakah.</p>
        <div className="verse-card">
          <span className="quote-mark">“</span>
          <p>
            And whoever puts their trust in Allah, then He is sufficient for
            them.
          </p>
          <small>— Quran 65:3</small>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="moon-art"></div>
        <div className="star star-a">✦</div>
        <div className="star star-b">✧</div>
        <div className="star star-c">·</div>
        <div className="star star-d">✦</div>
        <div className="mosque-scene">
          <div className="minaret minaret-left">
            <i></i>
            <b></b>
            <span></span>
          </div>
          <div className="main-building">
            <div className="dome dome-main">
              <i></i>
            </div>
            <div className="dome dome-small">
              <i></i>
            </div>
            <div className="arch-window"></div>
            <div className="arch-window second"></div>
            <div className="building-door"></div>
          </div>
          <div className="minaret minaret-right">
            <i></i>
            <b></b>
            <span></span>
          </div>
          <div className="mosque-ground"></div>
        </div>
      </div>
      <aside className="date-card">
        <div className="date-row">
          <span className="date-icon">▦</span>
          <div>
            <small>Today's Date</small>
            <strong id="gregorianDate">Loading…</strong>
          </div>
        </div>
        <div className="date-divider"></div>
        <div className="date-row">
          <span className="date-icon crescent">☾</span>
          <div>
            <small>Hijri Date</small>
            <strong id="hijriDate">Loading…</strong>
          </div>
        </div>
      </aside>
    </section>
  );
}

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const drawerRef = useRef(null);

  const links = [
    { to: '/', icon: '⌂', label: 'Home', end: true },
    { to: '/prayer', icon: '◷', label: 'Prayer' },
    { to: '/qibla', icon: '🧭', label: 'Qibla' },
    { to: '/quran', icon: '▤', label: 'Quran' },
    { to: '/names', icon: '✧', label: '99 Names' },
    { to: '/duas-azkar', icon: '۞', label: 'Duas & Azkar' },
    { to: '/tasbeeh', icon: '📿', label: 'Tasbeeh' },
    { to: '/saved', icon: '☆', label: 'Saved' },
    { to: '/about', icon: '✦', label: 'About' },
  ];

  useEffect(() => {
    if (!menuOpen) return undefined;

    const menuButton = menuButtonRef.current;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = drawerRef.current?.querySelectorAll(
        'a[href], button:not([disabled])',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!drawerRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.body.classList.add('mobile-nav-open');
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.classList.remove('mobile-nav-open');
      document.removeEventListener('keydown', handleKeyDown);
      menuButton?.focus();
    };
  }, [menuOpen]);

  function renderLinks(isMobile = false) {
    return links.map(({ to, icon, label, end }) => (
      <NavLink
        key={to}
        to={to}
        end={end}
        className={({ isActive }) =>
          `${isMobile ? 'drawer-nav-link' : 'nav-link'}${isActive ? ' active' : ''}`
        }
        onClick={() => setMenuOpen(false)}
      >
        {isMobile ? (
          <>
            <span className="drawer-nav-icon" aria-hidden="true">{icon}</span>
            <span>{label}</span>
            <span className="drawer-nav-arrow" aria-hidden="true">›</span>
          </>
        ) : (
          <>
            {icon} <span>{label}</span>
          </>
        )}
      </NavLink>
    ));
  }

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Roohi Hub home" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <path d="M8 56V28L32 8l24 20v28H8Z"></path>
              <path d="M23 56V37a9 9 0 0 1 18 0v19M4 56h56M17 29h30M32 8V2M28 5h8"></path>
              <path d="M12 28v-7l20-16 20 16v7"></path>
            </svg>
          </span>
          <span className="brand-copy">
            <strong>Roohi <em>Hub</em></strong>
            <small>Your Islamic Companion</small>
          </span>
        </Link>
        <button
          ref={menuButtonRef}
          className="menu-toggle"
          id="menuToggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={menuOpen}
          aria-controls="mobileNav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span></span><span></span><span></span>
        </button>
        <nav className="main-nav" id="mainNav" aria-label="Main navigation">
          {renderLinks()}
        </nav>
        <div className="header-actions">
          <button className="theme-toggle" id="themeToggle" type="button" aria-label="Switch color theme">
            <span className="sun">☼</span><span className="moon">☾</span><span className="toggle-knob"></span>
          </button>
        </div>
      </header>
      <div
        className={`mobile-navigation${menuOpen ? ' is-open' : ''}`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <button
          className="mobile-navigation-scrim"
          type="button"
          tabIndex={-1}
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
        <aside
          ref={drawerRef}
          className="mobile-drawer"
          aria-labelledby="mobileNavTitle"
        >
          <div className="mobile-drawer-heading">
            <span className="mobile-drawer-mark" aria-hidden="true">☾</span>
            <div>
              <h2 id="mobileNavTitle">Roohi Hub</h2>
              <p>Your Islamic Companion</p>
            </div>
            <button
              ref={closeButtonRef}
              className="mobile-drawer-close"
              type="button"
              aria-label="Close navigation"
              onClick={() => setMenuOpen(false)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <nav className="drawer-nav" id="mobileNav" aria-label="Main navigation">
            {renderLinks(true)}
          </nav>
          <div className="mobile-drawer-footer">
            <span aria-hidden="true">✦</span>
            A quiet space for daily remembrance
          </div>
        </aside>
      </div>
    </>
  );
}

export function PrayerSection() { return <section className="section-block" id="prayer">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR DAILY WORSHIP</p>
            <h2>Live Prayer Times</h2>
            <p className="section-subtitle">
              Prayer timings for your selected city or current location.
            </p>
          </div>
          <span className="section-mark">☾</span>
        </div>
        <article className="panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">🕌</span>
              <div>
                <h3>Prayer Schedule</h3>
                <p id="prayerLocationLabel">
                  Default location: Karachi, Pakistan
                </p>
              </div>
            </div>
            <span className="api-status" id="prayerStatus">Loading…</span>
          </div>
          <div className="prayer-live-overview">
            <div className="prayer-clock-card">
              <span className="prayer-live-kicker">CURRENT LOCAL TIME</span>
              <strong className="prayer-live-clock" id="livePrayerClock">--:--:--</strong>
              <span className="prayer-clock-zone" id="livePrayerClockZone">
                Waiting for prayer schedule…
              </span>
            </div>
            <div className="prayer-alert-card">
              <div>
                <span className="prayer-live-kicker">PRAYER REMINDERS</span>
                <strong>Be notified when prayer begins</strong>
              </div>
              <button
                className="outline-button prayer-alert-button"
                id="enablePrayerNotifications"
                type="button"
              >
                Enable alerts
              </button>
              <span className="prayer-alert-status" id="prayerAlertStatus" aria-live="polite">
                Alerts are off
              </span>
            </div>
          </div>
          <div className="location-controls">
            <label className="sr-only" htmlFor="cityInput">City</label><input id="cityInput" type="text" defaultValue="Karachi" placeholder="City (e.g. Karachi)" autoComplete="address-level2" />
            <label className="sr-only" htmlFor="countryInput">Country</label><input id="countryInput" type="text" defaultValue="Pakistan" placeholder="Country (e.g. Pakistan)" autoComplete="country-name" />
            <button className="primary-button" id="searchCityBtn" type="button">
              Search city
            </button>
            <button className="outline-button" id="useLocationBtn" type="button">
              Use my location
            </button>
          </div>
          <div className="settings-row">
            <label htmlFor="methodSelect">Calculation method</label><select defaultValue="1" id="methodSelect">
              <option value="1">Karachi</option>
              <option value="2">ISNA</option>
              <option value="3">Muslim World League</option>
              <option value="4">Umm Al-Qura</option>
              <option value="5">Egyptian</option>
              <option value="13">Diyanet</option></select><label htmlFor="schoolSelect">Asr</label><select defaultValue="1" id="schoolSelect">
              <option value="1">Hanafi</option>
              <option value="0">Shafi / Standard</option>
            </select>
          </div>
          <div className="prayer-times-grid" id="prayerTimesGrid">
            <div className="empty-state">Loading prayer times…</div>
          </div>
          <div className="next-prayer-line">
            <span>⏳</span><strong id="nextPrayerLabel">Next prayer: —</strong><span id="nextPrayerCountdown">--:--:--</span>
          </div>
          <p className="panel-footnote">
            Prayer calculations can differ from your local mosque. Select the
            method and Asr school used by your local authority. Confirm
            important timings with your mosque. Browser alerts require
            notification permission and this page to remain open.
          </p>
        </article>
      </section>; }

export function QiblaSection() { return <section className="section-block" id="qibla">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FIND YOUR SACRED DIRECTION</p>
            <h2>Qibla Navigator</h2>
            <p className="section-subtitle">
              Discover the direction of the Holy Kaaba from anywhere.
            </p>
          </div>

          <span className="section-mark">🧭</span>
        </div>

        <article className="panel qn-panel">
          

          <div className="qn-topbar">
            <div className="qn-location">
              <div className="qn-location-icon">⌖</div>

              <div className="qn-location-text">
                <span>YOUR CURRENT LOCATION</span>

                <strong id="qiblaCity"> Location not detected </strong>

                <small id="qiblaCountry">
                  Find your location to continue
                </small>
              </div>
            </div>

            <div className="qn-status" id="qiblaStatus">
              <i></i>
              <span id="qiblaStatusText"> Waiting for location </span>
            </div>
          </div>

          

          <div className="qn-layout">
            

            <div className="qn-compass-panel">
              <div className="qn-compass-heading">
                <div>
                  <span className="qn-overline">LIVE NAVIGATION</span>
                  <h3>Compass Direction</h3>
                </div>

                <span className="qn-mode" id="qiblaModeText"> STATIC MODE </span>
              </div>

              

              <div className="qn-compass-stage">
                <div className="qn-compass-orbit"></div>

                <div className="qn-dial" id="qiblaDial">
                  

                  <div className="qn-rose" id="qiblaCard">
                    <div className="qn-ticks"></div>

                    <div className="qn-inner-ring"></div>

                    <span className="qn-direction n">N</span>
                    <span className="qn-direction ne">NE</span>
                    <span className="qn-direction e">E</span>
                    <span className="qn-direction se">SE</span>
                    <span className="qn-direction s">S</span>
                    <span className="qn-direction sw">SW</span>
                    <span className="qn-direction w">W</span>
                    <span className="qn-direction nw">NW</span>
                  </div>

                  

                  <div className="qn-pointer" id="qiblaPointer" aria-hidden="true">
                    <span className="qn-pointer-head"></span>
                    <span className="qn-pointer-stem"></span>
                  </div>

                  

                  <div className="qn-hub">
                    <span>✦</span>
                  </div>
                </div>
              </div>

              

              <div className="qn-instruction">
                <span className="qn-instruction-dot"></span>

                <p id="qiblaInstruction" role="status" aria-live="polite">
                  Find your location to calculate the Qibla direction.
                </p>
              </div>
            </div>

            

            <div className="qn-information">
              <div className="qn-reading">
                <span className="qn-overline"> DIRECTION TO THE KAABA </span>

                <div className="qn-reading-line">
                  <strong id="qiblaValue">--.-°</strong>

                  <span id="qiblaCardinal"> Not calculated </span>
                </div>

                <p id="qiblaDescription">
                  Your Qibla direction will appear here after detecting your
                  location.
                </p>
              </div>

              

              <div className="qn-stats">
                <div className="qn-stat">
                  <span>PHONE HEADING</span>

                  <strong id="qiblaHeading"> Not active </strong>
                </div>

                <div className="qn-stat">
                  <span>DISTANCE TO KAABA</span>

                  <strong id="qiblaDistance"> -- km </strong>
                </div>

                <div className="qn-stat">
                  <span>COORDINATES</span>

                  <strong id="qiblaCoordinates"> Not available </strong>
                </div>

                <div className="qn-stat">
                  <span>ALIGNMENT</span>

                  <strong id="qiblaAlignment"> Waiting </strong>
                </div>
              </div>

              

              <div className="qn-actions">
                <button type="button" className="primary-button" id="qiblaLocateBtn">
                  <span>⌖</span>
                  Find My Location
                </button>

                <button type="button" className="outline-button" id="qiblaCompassBtn" disabled={true}>
                  <span>🧭</span>
                  Enable Live Compass
                </button>
              </div>

              <details className="qn-manual">
                <summary>
                  <span>Enter Location Manually</span>
                  <span className="qn-manual-arrow">＋</span>
                </summary>

                <form id="qiblaManualForm">
                  <div className="qn-field">
                    <label htmlFor="qiblaManualCity">City Name</label>

                    <input type="text" id="qiblaManualCity" placeholder="e.g. Karachi" required={true} />
                  </div>

                  <div className="qn-field">
                    <label htmlFor="qiblaManualCountry">Country Name</label>

                    <input type="text" id="qiblaManualCountry" placeholder="e.g. Pakistan" required={true} />
                  </div>

                  <button type="submit" className="outline-button">
                    Calculate Qibla Direction
                  </button>
                </form>
              </details>

              

              <div className="qn-note">
                <span>✦</span>

                <p id="qiblaHelp">
                  Location permission is required for automatic city and country
                  detection.
                </p>
              </div>

              <p className="qn-disclaimer">
                Compass accuracy may be affected by magnetic interference,
                device calibration and magnetic declination. Verify the
                direction when accuracy matters.
              </p>
            </div>
          </div>
        </article>
      </section>; }

export function QuranSection() { return <section className="section-block" id="quran">
        <div className="section-heading">
          <div>
            <p className="eyebrow">READ • LISTEN • REFLECT</p>
            <h2>The Holy Quran</h2>
            <p className="section-subtitle">
              Browse a Surah with Arabic text and a selected translation.
            </p>
          </div>
          <span className="section-mark">📖</span>
        </div>
        <article className="panel quran-panel">
          <div className="quran-controls">
            <label htmlFor="surahSelect">Select Surah</label><select id="surahSelect">
              <option value="1">Al-Fatihah</option></select><label htmlFor="quranLanguage">Translation</label><select id="quranLanguage">
              <option value="en">English — Saheeh International</option>
              <option value="ur">
                اردو — Fateh Muhammad Jalandhry
              </option></select><button className="outline-button" id="loadSurahBtn" type="button">
              Load Surah
            </button>
          </div>
          <div className="quran-surah-heading">
            <div>
              <h3 id="surahTitle">Al-Fatihah</h3>
              <p id="surahMeta">The Opening · 7 Ayahs</p>
            </div>
            <span className="bismillah" lang="ar" dir="rtl">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
          </div>
          <audio id="quranAudio" controls={true} preload="none" className="quran-audio">
            <span>Your browser does not support audio playback.</span>
          </audio>
          <div className="ayah-list" id="quranAyahs">
            <div className="empty-state">Loading Quran catalogue…</div>
          </div>
          <p className="panel-footnote">
            Quran text and translations are served by AlQuran Cloud.
            Translations are interpretations of the meaning; consult qualified
            scholarship for tafsir.
          </p>
        </article>
      </section>; }

export function NamesSection() { return <section className="section-block" id="names">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ASMA UL HUSNA</p>
            <h2>99 Names of Allah</h2>
            <p className="section-subtitle">
              Explore the beautiful names and their meanings.
            </p>
          </div>
          <span className="section-mark">✨</span>
        </div>
        <article className="panel">
          <div className="search-row">
            <input id="namesSearch" type="search" placeholder="Search by name or meaning…" aria-label="Search the 99 Names of Allah" /><span className="api-status" id="namesStatus">Loading names…</span>
          </div>
          <div className="names-grid" id="namesGrid">
            <div className="empty-state">Loading the names…</div>
          </div>
        </article>
      </section>; }

export function AzkarSection() {
  return (
    <section className="section-block" id="azkar">
      <div className="section-heading">
        <div>
          <p className="eyebrow">REMEMBER ALLAH</p>
          <h2>Daily Duas & Azkar</h2>
          <p className="section-subtitle">
            Quranic supplications and morning/evening remembrance.
          </p>
        </div>
        <span className="section-mark">📿</span>
      </div>
      <div className="feature-grid two-col azkar-layout">
        <article className="panel dua-panel">
          <div className="panel-heading">
            <div className="heading-title">
              <span className="heading-icon">🤲</span>
              <div>
                <h3>Daily Duas</h3>
                <p>Selected supplications from the Quran</p>
              </div>
            </div>
          </div>
          <div className="dua-list" id="duaList"></div>
        </article>
        <article className="panel azkar-panel">
          <div className="panel-heading azkar-panel-heading">
            <div className="heading-title">
              <span className="heading-icon">🌅</span>
              <div>
                <h3>Morning, Evening & Daily Azkar</h3>
                <p>Track your daily remembrance checklist</p>
              </div>
            </div>
            <span className="azkar-heading-ornament" aria-hidden="true">
              ۞
            </span>
          </div>
          <div className="azkar-tabs" role="group" aria-label="Azkar categories">
            <button
              className="tab-button active"
              data-azkar-tab="morning"
              type="button"
              aria-pressed="true"
            >
              <span className="azkar-tab-icon" aria-hidden="true">☀</span>
              <span>Morning</span>
            </button>
            <button
              className="tab-button"
              data-azkar-tab="evening"
              type="button"
              aria-pressed="false"
            >
              <span className="azkar-tab-icon" aria-hidden="true">☾</span>
              <span>Evening</span>
            </button>
            <button
              className="tab-button"
              data-azkar-tab="daily"
              type="button"
              aria-pressed="false"
            >
              <span className="azkar-tab-icon" aria-hidden="true">✦</span>
              <span>Daily</span>
            </button>
          </div>
          <div id="azkarChecklist" className="azkar-checklist"></div>
          <div className="azkar-progress-card">
            <div className="azkar-progress-heading">
              <span>Category progress</span>
              <span className="azkar-progress-symbol" aria-hidden="true">✧</span>
            </div>
            <div
              className="progress-line"
              role="progressbar"
              aria-label="Azkar completion"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow="0"
            >
              <span id="azkarProgress"></span>
            </div>
            <p className="progress-meta">
              <strong id="azkarProgressText">0 completed</strong>
              <b id="azkarProgressPercent">0%</b>
            </p>
          </div>
          <p className="panel-footnote">
            This checklist is a personal helper. Please refer to a trusted
            adhkar collection or qualified teacher for exact wording, virtues
            and prescribed counts.
          </p>
        </article>
      </div>
    </section>
  );
}

export function TasbeehSection() {
  return (
    <section className="section-block" id="tasbeeh">
      <div className="section-heading">
        <div>
          <p className="eyebrow">REMEMBER ALLAH</p>
          <h2>Digital Tasbeeh</h2>
          <p className="section-subtitle">
            A simple counter for your daily dhikr.
          </p>
        </div>
        <span className="section-mark">📿</span>
      </div>
      <article className="panel tasbeeh-panel">
        <div className="panel-heading tasbeeh-panel-heading">
          <div className="heading-title">
            <span className="heading-icon">📿</span>
            <div>
              <h3>Your Tasbeeh</h3>
              <p>Choose a dhikr, set a goal and keep count.</p>
            </div>
          </div>
          <span className="api-status" id="tasbeehSaveStatus">
            Saved on this device
          </span>
        </div>
        <div className="tasbeeh-layout">
          <div className="tasbeeh-main">
            <div className="tasbeeh-picker">
              <label className="tasbeeh-label" htmlFor="tasbeehZikrSelect">
                SELECT DHIKR
              </label>
              <select id="tasbeehZikrSelect" className="tasbeeh-select">
                <option value="SubhanAllah">SubhanAllah</option>
                <option value="Alhamdulillah">Alhamdulillah</option>
                <option value="Allahu Akbar">Allahu Akbar</option>
                <option value="Astaghfirullah">Astaghfirullah</option>
                <option value="La ilaha illAllah">La ilaha illAllah</option>
                <option value="Salawat">Allahumma salli ala Muhammad</option>
              </select>
            </div>
            <div className="tasbeeh-counter-stage">
              <span className="tasbeeh-stage-ornament" aria-hidden="true">
                ۞
              </span>
              <div className="tasbeeh-counter-wrap">
                <div
                  className="tasbeeh-ring"
                  id="tasbeehRing"
                  role="group"
                  aria-label="Tasbeeh counter"
                >
                  <span
                    className="tasbeeh-count"
                    id="tasbeehCount"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    0
                  </span>
                  <small>COUNT</small>
                </div>
              </div>
              <p className="tasbeeh-current" id="tasbeehCurrentLabel">
                SubhanAllah
              </p>
              <p className="tasbeeh-goal-text" id="tasbeehGoalText">
                0 of 33 completed
              </p>
              <div
                className="progress-line tasbeeh-progress"
                role="progressbar"
                aria-label="Daily target progress"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="0"
              >
                <span id="tasbeehProgress"></span>
              </div>
              <div className="tasbeeh-actions">
                <button
                  className="outline-button"
                  id="tasbeehUndo"
                  type="button"
                  aria-label="Undo one count"
                >
                  − Undo
                </button>
                <button
                  className="primary-button tasbeeh-count-button"
                  id="tasbeehCountBtn"
                  type="button"
                >
                  Tap to Count
                </button>
                <button
                  className="outline-button"
                  id="tasbeehReset"
                  type="button"
                >
                  ↻ Reset
                </button>
              </div>
            </div>
          </div>
          <aside className="tasbeeh-settings">
            <div className="tasbeeh-setting-block">
              <label className="tasbeeh-label" htmlFor="tasbeehTargetSelect">
                DAILY TARGET
              </label>
              <div className="tasbeeh-target-row">
                <select id="tasbeehTargetSelect" className="tasbeeh-select">
                  <option value="33">33 times</option>
                  <option value="100">100 times</option>
                  <option value="300">300 times</option>
                  <option value="custom">Custom target</option>
                </select>
                <input
                  id="tasbeehCustomTarget"
                  type="number"
                  min="1"
                  max="99999"
                  inputMode="numeric"
                  placeholder="Target"
                  aria-label="Custom tasbeeh target"
                  hidden={true}
                />
              </div>
              <button
                className="outline-button tasbeeh-full-button"
                id="tasbeehSaveTarget"
                type="button"
              >
                Save Target
              </button>
            </div>
            <div className="tasbeeh-setting-block">
              <label className="tasbeeh-label" htmlFor="customZikrName">
                ADD YOUR OWN DHIKR
              </label>
              <input
                id="customZikrName"
                type="text"
                maxLength="60"
                placeholder="Enter a dhikr name"
              />
              <button
                className="outline-button tasbeeh-full-button"
                id="addCustomZikr"
                type="button"
              >
                ＋ Add Custom Dhikr
              </button>
            </div>
            <div className="tasbeeh-tip">
              <strong>Small reminder</strong>
              <p>
                Remember Allah with attention and sincerity. This counter is
                only a personal aid; it does not prescribe a required number.
              </p>
            </div>
          </aside>
        </div>
      </article>
    </section>
  );
}

export function BookmarksSection() { return <section className="section-block" id="bookmarks">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR PERSONAL COLLECTION</p>
            <h2>Favorites & Bookmarks</h2>
            <p className="section-subtitle">
              Keep meaningful Quran verses, Names and duas close.
            </p>
          </div>
          <span className="section-mark">⭐</span>
        </div>
        <article className="panel">
          <div className="bookmarks-list" id="bookmarksList">
            <div className="empty-state">
              Save an Ayah, Name or Dua to see it here.
            </div>
          </div>
        </article>
      </section>; }

export function AboutSection() { return <section className="section-block" id="about">
        <article className="quote-panel">
          <div className="quote-stars">✧ &nbsp; · &nbsp; ✦ &nbsp; · &nbsp; ✧</div>
          <p>
            “Keep Allah in your heart,<br />and let remembrance guide<br />your
            every step.”
          </p>
          <span className="quote-divider"><i></i>☾<i></i></span><small>A LITTLE CONSISTENCY GOES A LONG WAY</small>
        </article>
      </section>; }

export function SiteFooter() { return <footer className="footer footer-expanded" id="footer">
        <div className="footer-main">
          <div className="footer-creator">
            <div className="creator-identity">
              <img className="creator-avatar" src="/assets/shahzaib-profile.webp" alt="Profile photo of Shahzaib Tariq" loading="lazy" decoding="async" />
              <div className="creator-copy">
                <span className="creator-kicker">DESIGNED &amp; DEVELOPED BY</span>
                <h3>Shahzaib Tariq</h3>
                <p>Creator of Roohi Hub</p>
              </div>
            </div>
            <p className="footer-description">
              Built with care to make everyday Islamic reminders and worship tools easier to access.
            </p>
          </div>

          <div className="footer-connect">
            <span className="creator-kicker">LET’S CONNECT</span>
            <h3>Connect with me</h3>
            
<div className="footer-contact-list">

  
  <a className="footer-contact-link" href="https://www.linkedin.com/in/shahzaib-tariq-a78679410/" target="_blank" rel="noopener noreferrer" aria-label="Open LinkedIn profile">
    <span className="footer-contact-icon" aria-hidden="true">in</span>
    <span>LinkedIn</span>
    <span className="footer-link-arrow" aria-hidden="true">↗</span>
  </a>

  <a className="footer-contact-link" href="https://wa.me/923022950506" target="_blank" rel="noopener noreferrer" aria-label="Open WhatsApp chat">
    <span className="footer-contact-icon" aria-hidden="true">✆</span>
    <span className="footer-contact-copy">
      <strong>WhatsApp</strong>
      <small>+92 03-- -----06</small>
    </span>
    <span className="footer-link-arrow" aria-hidden="true">↗</span>
  </a>

  <a className="footer-contact-link footer-contact-email" href="mailto:shahzaibtariq753@gmail.com" aria-label="Send an email">
    <span className="footer-contact-icon" aria-hidden="true">✉</span>
    <span className="footer-contact-copy">
      <strong>Email</strong>
      <small>shahzaibtariq753@gmail.com</small>
    </span>
    <span className="footer-link-arrow" aria-hidden="true">↗</span>
  </a>

</div>


        <div className="footer-bottom">
          <span>© <span id="year"></span> <b>Roohi Hub</b>. All rights reserved.</span>
          <span>Made with care for your daily journey of faith ✦</span>
          <Link to="/">Back to home ↑</Link>
        </div>
      </div></div></footer>; }

export function Toast() {
  return <div className="toast" id="toast" role="status" aria-live="polite"></div>;
}
