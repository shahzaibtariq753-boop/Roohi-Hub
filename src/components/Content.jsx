import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import "../App.css";
import "../about-duas-polish.css";
import InstallAppButton from "./InstallAppButton.jsx";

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
  const { pathname } = useLocation();
  const titles = {
    "/": "Home",
    "/prayer": "Prayer Times",
    "/prayer-alarms": "Prayer Alarms",
    "/calendar": "Roohi Calendar",
    "/qibla": "Qibla",
    "/quran": "Quran",
    "/names": "99 Names",
    "/duas-azkar": "Duas & Azkar",
    "/tasbeeh": "Tasbeeh",
    "/saved": "Saved",
    "/about": "About",
  };
  const title = titles[pathname.replace(/\/+$/, "") || "/"] || "Roohi Hub";

  return (
    <header className="topbar app-topbar">
      <Link to="/" className="brand" aria-label="Roohi Hub home">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <path d="M8 56V28L32 8l24 20v28H8Z"></path>
            <path d="M23 56V37a9 9 0 0 1 18 0v19M4 56h56M17 29h30M32 8V2M28 5h8"></path>
            <path d="M12 28v-7l20-16 20 16v7"></path>
          </svg>
        </span>
        <span className="brand-copy">
          <small>ROOHI HUB</small>
          <strong>{title}</strong>
        </span>
      </Link>
      <div className="header-actions">
        <InstallAppButton />
        <button
          className="theme-toggle"
          id="themeToggle"
          type="button"
          aria-label="Switch color theme"
        >
          <span className="sun">☼</span>
          <span className="moon">☾</span>
          <span className="toggle-knob"></span>
        </button>
      </div>
    </header>
  );
}

const secondaryDestinations = [
  { to: "/calendar", label: "Roohi Calendar", icon: "calendar", feature: "calendar" },
  { to: "/tasbeeh", label: "Tasbeeh", icon: "beads", feature: "tasbeeh" },
  { to: "/prayer-alarms", label: "Prayer Alarms", icon: "alarm", feature: "prayer-alarms" },
  { to: "/qibla", label: "Qibla", icon: "compass", feature: "qibla" },
  { to: "/names", label: "99 Names", icon: "star", feature: "names" },
  { to: "/saved", label: "Saved", icon: "bookmark" },
  { to: "/about", label: "About Roohi Hub", icon: "info" },
];

function NavigationIcon({ name }) {
  const paths = {
    home: (
      <>
        <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </>
    ),
    prayer: (
      <>
        <path d="M20.5 14.5A8 8 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
        <path d="m17 3 .6 1.4L19 5l-1.4.6L17 7l-.6-1.4L15 5l1.4-.6z" />
      </>
    ),
    quran: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" />
        <path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H20M8 7h8M8 10h6" />
      </>
    ),
    azkar: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4v2m5.7.3-1.4 1.4M20 12h-2m-6 6v2m-5.7-3.7 1.4-1.4M4 12h2" />
        <circle cx="12" cy="12" r="2" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="5" r="1.5" />
        <circle cx="12" cy="5" r="1.5" />
        <circle cx="19" cy="5" r="1.5" />
        <circle cx="5" cy="12" r="1.5" />
        <circle cx="12" cy="12" r="1.5" />
        <circle cx="19" cy="12" r="1.5" />
        <circle cx="5" cy="19" r="1.5" />
        <circle cx="12" cy="19" r="1.5" />
        <circle cx="19" cy="19" r="1.5" />
      </>
    ),
    beads: (
      <>
        <circle cx="12" cy="12" r="7.5" />
        <path d="M12 4.5V2m-3 10a3 3 0 0 1 6 0m-6.5-4.5 1.4 1.4m8.6 1.6h-2m-7 5.5 1.4-1.4" />
      </>
    ),
    alarm: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    compass: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m15.5 8.5-2 5-5 2 2-5z" />
      </>
    ),
    star: (
      <>
        <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
      </>
    ),
    bookmark: (
      <>
        <path d="M6 4h12v17l-6-4-6 4z" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5m0-8h.01" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18M8 14h3m3 0h2m-8 3h3" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export function BottomNavigation({ settings }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const moreButtonRef = useRef(null);
  const moreMenuRef = useRef(null);
  const primaryDestinations = [
    { to: "/", label: "Home", icon: "home", end: true, feature: null },
    { to: "/prayer", label: "Prayer", icon: "prayer", end: true, feature: "prayer" },
    { to: "/quran", label: "Quran", icon: "quran", end: true, feature: "quran" },
    { to: "/duas-azkar", label: "Azkar", icon: "azkar", end: true, feature: "duas" },
  ];
  const visiblePrimary = primaryDestinations.filter(
    ({ feature }) => !feature || settings?.featureVisibility?.[feature] !== false,
  );
  const visibleSecondary = secondaryDestinations.filter(
    ({ feature }) => !feature || settings?.featureVisibility?.[feature] !== false,
  );
  const primaryIsActive = primaryDestinations.some(
    ({ to }) => pathname.replace(/\/+$/, "") === to,
  );

  useEffect(() => {
    if (!moreOpen) return undefined;
    moreMenuRef.current?.querySelector("a[href]")?.focus();
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = moreMenuRef.current?.querySelectorAll(
        "a[href], button:not([disabled])",
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [moreOpen]);

  return (
    <>
      {moreOpen && (
        <div className="more-menu-backdrop">
          <button
            type="button"
            className="more-menu-dismiss"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
          />
          <section
            ref={moreMenuRef}
            className="more-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="moreMenuTitle"
          >
            <div className="more-menu-heading">
              <div>
                <p className="eyebrow">YOUR ROOHI HUB</p>
                <h2 id="moreMenuTitle">Explore</h2>
              </div>
              <button
                type="button"
                className="more-menu-close"
                aria-label="Close menu"
                onClick={() => {
                  setMoreOpen(false);
                  moreButtonRef.current?.focus();
                }}
              >
                ×
              </button>
            </div>
            <nav className="more-menu-links" aria-label="More destinations">
              {visibleSecondary.map(({ to, label, icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className="more-menu-link"
                >
                  <span className="more-menu-icon">
                    <NavigationIcon name={icon} />
                  </span>
                  <span>{label}</span>
                  <span className="more-menu-chevron" aria-hidden="true">
                    ›
                  </span>
                </NavLink>
              ))}
            </nav>
          </section>
        </div>
      )}
      <nav className="bottom-navigation" aria-label="Main navigation">
        {visiblePrimary.map(({ to, label, icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `bottom-navigation-item${isActive ? " active" : ""}`
            }
          >
            <NavigationIcon name={icon} />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          ref={moreButtonRef}
          type="button"
          className={`bottom-navigation-item${!primaryIsActive || moreOpen ? " active" : ""}`}
          aria-expanded={moreOpen}
          aria-controls="moreMenuTitle"
          onClick={() => setMoreOpen((open) => !open)}
        >
          <NavigationIcon name="more" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}

export function PrayerSection() {
  return (
    <section
      className="section-block prayer-screen"
      id="prayer"
      aria-labelledby="prayerScreenTitle"
    >
      <div className="prayer-screen-heading">
        <div className="prayer-screen-heading-copy">
          <p className="eyebrow">YOUR DAILY WORSHIP</p>
          <h1 id="prayerScreenTitle">Prayer Times</h1>
          <p className="prayer-location-line">
            <span className="location-indicator" aria-hidden="true"></span>
            <span id="prayerLocationLabel">
              Default location: Karachi, Pakistan
            </span>
            <span className="api-status" id="prayerStatus">
              Loading…
            </span>
          </p>
        </div>
        <details className="prayer-settings">
          <summary
            aria-label="Prayer location and calculation settings"
            title="Prayer settings"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 0 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 0 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 0 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9z" />
            </svg>
            <span>Settings</span>
          </summary>
          <div className="prayer-settings-content">
            <h2>Location &amp; calculations</h2>
            <div className="location-controls">
              <label className="sr-only" htmlFor="cityInput">
                City
              </label>
              <input
                id="cityInput"
                type="text"
                defaultValue="Karachi"
                placeholder="City (e.g. Karachi)"
                autoComplete="address-level2"
              />
              <label className="sr-only" htmlFor="countryInput">
                Country
              </label>
              <input
                id="countryInput"
                type="text"
                defaultValue="Pakistan"
                placeholder="Country (e.g. Pakistan)"
                autoComplete="country-name"
              />
              <button
                className="primary-button"
                id="searchCityBtn"
                type="button"
              >
                Search city
              </button>
              <button
                className="outline-button"
                id="useLocationBtn"
                type="button"
              >
                Use my location
              </button>
            </div>
            <div className="settings-row">
              <label htmlFor="methodSelect">Calculation method</label>
              <select defaultValue="1" id="methodSelect">
                <option value="1">Karachi</option>
                <option value="2">ISNA</option>
                <option value="3">Muslim World League</option>
                <option value="4">Umm Al-Qura</option>
                <option value="5">Egyptian</option>
                <option value="13">Diyanet</option>
              </select>
              <label htmlFor="schoolSelect">Asr</label>
              <select defaultValue="1" id="schoolSelect">
                <option value="1">Hanafi</option>
                <option value="0">Shafi / Standard</option>
              </select>
            </div>
          </div>
        </details>
      </div>

      <article className="prayer-dashboard-hero">
        <div className="prayer-skyline" aria-hidden="true">
          <span className="prayer-moon"></span>
          <span className="prayer-star prayer-star-one"></span>
          <span className="prayer-star prayer-star-two"></span>
          <span className="prayer-star prayer-star-three"></span>
          <span className="prayer-mosque"></span>
        </div>

        <div className="prayer-dashboard-content">
          <span className="prayer-live-kicker">CURRENT LOCAL TIME</span>
          <strong className="next-prayer-title" id="livePrayerClockZone">
            Waiting for prayer schedule…
          </strong>
          <span className="prayer-countdown" id="livePrayerClock">
            --:--:--
          </span>
          <div className="prayer-dashboard-dates">
            <div>
              <span>HIJRI DATE</span>
              <strong id="prayerHijriDate">Loading…</strong>
            </div>
            <div>
              <span>GREGORIAN DATE</span>
              <strong id="prayerGregorianDate">Loading…</strong>
            </div>
          </div>
          <div className="prayer-clock-strip">
            <span>NEXT PRAYER</span>
            <strong id="nextPrayerLabel">Next prayer: —</strong>
            <small id="nextPrayerCountdown">--:--:--</small>
          </div>
        </div>
      </article>

      <div className="prayer-notification-card">
        <span className="prayer-notification-icon" aria-hidden="true">
          ◉
        </span>
        <div className="prayer-notification-copy">
          <strong>Prayer reminders</strong>
          <span id="prayerAlertStatus" aria-live="polite">
            Alerts are off
          </span>
        </div>
        <button
          className="outline-button prayer-alert-button"
          id="enablePrayerNotifications"
          type="button"
        >
          Enable alerts
        </button>
        <Link className="prayer-manage-alarms" to="/prayer-alarms">
          Manage alarms <span aria-hidden="true">›</span>
        </Link>
      </div>

      <section
        className="prayer-schedule-section"
        aria-labelledby="prayerScheduleHeading"
      >
        <div className="prayer-list-heading">
          <div>
            <p className="eyebrow">TODAY’S SCHEDULE</p>
            <h2 id="prayerScheduleHeading">Daily prayers</h2>
          </div>
          <span className="section-mark" aria-hidden="true">
            ☾
          </span>
        </div>
        <div className="prayer-times-grid" id="prayerTimesGrid">
          <div className="empty-state">Loading prayer times…</div>
        </div>
        <p className="panel-footnote">
          Prayer calculations can differ from your local mosque. Select the
          method and Asr school used by your local authority. Confirm important
          timings with your mosque. Browser alerts require notification
          permission and this page to remain open.
        </p>
      </section>
    </section>
  );
}

export function PrayerAlarmsSection() {
  return (
    <section className="section-block prayer-alarms-screen" id="prayer">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DAILY WORSHIP</p>
          <h2>Prayer Alarms</h2>
          <p className="section-subtitle">
            Manage prayer and custom alarms using your latest prayer schedule.
          </p>
        </div>
        <span className="section-mark">◉</span>
      </div>
      <article className="panel">
        <div className="panel-heading">
          <div className="heading-title">
            <span className="heading-icon">🕌</span>
            <div>
              <h3>Connected prayer schedule</h3>
              <p id="alarmPrayerLocationLabel">Loading prayer timings…</p>
            </div>
          </div>
          <span className="api-status" id="alarmPrayerDataStatus">
            Loading…
          </span>
        </div>
        <section
          className="prayer-alarm-panel"
          id="prayerAlarms"
          aria-labelledby="prayerAlarmHeading"
        >
          <div className="prayer-alarm-heading">
            <div>
              <span className="prayer-live-kicker">
                PERSONALIZE YOUR REMINDERS
              </span>
              <h3 id="prayerAlarmHeading">Sound &amp; custom alarms</h3>
              <p>
                Tap Preview once to allow sound playback. Alarms need this page
                open in the foreground.
              </p>
            </div>
            <div className="prayer-sound-settings">
              <label
                className="prayer-sound-toggle"
                htmlFor="prayerSoundEnabled"
              >
                <input id="prayerSoundEnabled" type="checkbox" defaultChecked />
                <span>Sound alerts</span>
              </label>
              <label
                className="prayer-snooze-setting"
                htmlFor="prayerSnoozeMinutes"
              >
                Snooze
                <select id="prayerSnoozeMinutes" defaultValue="5">
                  <option value="5">5 min</option>
                  <option value="10">10 min</option>
                  <option value="15">15 min</option>
                </select>
              </label>
            </div>
          </div>
          <div className="prayer-audio-import">
            <label
              className="outline-button prayer-audio-import-button"
              htmlFor="prayerAdhanFile"
            >
              Import Adhan audio
            </label>
            <input
              className="sr-only"
              id="prayerAdhanFile"
              type="file"
              accept="audio/*"
            />
            <span>
              Audio stays on this device. Import recordings you have permission
              to use.
            </span>
          </div>
          <div
            className="prayer-audio-library"
            id="prayerAdhanLibrary"
            aria-live="polite"
          ></div>
          <div
            className="prayer-individual-settings"
            id="prayerIndividualSettings"
            aria-label="Individual prayer alarm settings"
          ></div>
          <form className="prayer-alarm-form" id="prayerAlarmForm">
            <label>
              <span>Prayer</span>
              <select id="prayerAlarmPrayer" required>
                <option value="Fajr">Fajr</option>
                <option value="Dhuhr">Dhuhr</option>
                <option value="Asr">Asr</option>
                <option value="Maghrib">Maghrib</option>
                <option value="Isha">Isha</option>
              </select>
            </label>
            <label>
              <span>Alarm time</span>
              <input id="prayerAlarmTime" type="time" required />
            </label>
            <label>
              <span>Alert sound</span>
              <select
                id="prayerAlarmSound"
                data-sound-select
                defaultValue="chime"
              ></select>
            </label>
            <label>
              <span>
                Volume <output id="prayerAlarmVolumeOutput">70%</output>
              </span>
              <input
                id="prayerAlarmVolume"
                type="range"
                min="0"
                max="100"
                step="5"
                defaultValue="70"
              />
            </label>
            <label>
              <span>Repeat</span>
              <select id="prayerAlarmRepeat" defaultValue="10">
                <option value="0">Once</option>
                <option value="5">Every 5 sec</option>
                <option value="10">Every 10 sec</option>
              </select>
            </label>
            <label>
              <span>Play for</span>
              <select id="prayerAlarmDuration" defaultValue="30">
                <option value="10">10 sec</option>
                <option value="30">30 sec</option>
                <option value="60">1 min</option>
                <option value="120">2 min</option>
              </select>
            </label>
            <label
              className="prayer-repeat-until-dismissed"
              htmlFor="prayerAlarmRepeatUntilDismissed"
            >
              <input id="prayerAlarmRepeatUntilDismissed" type="checkbox" />
              <span>Repeat until dismissed</span>
            </label>
            <div className="prayer-alarm-form-actions">
              <button
                className="outline-button"
                id="testPrayerAlarmSound"
                type="button"
              >
                Preview
              </button>
              <button className="primary-button" type="submit">
                Save alarm
              </button>
            </div>
          </form>
          <p className="prayer-alarm-time-note">
            Repeat sets the sound interval; Play for sets the alert window.
            Custom alarm times follow the selected prayer schedule&apos;s time
            zone.
          </p>
          <div
            className="prayer-alarm-list"
            id="prayerAlarmList"
            aria-live="polite"
          ></div>
          <span
            className="prayer-sound-status"
            id="prayerSoundStatus"
            aria-live="polite"
          ></span>
        </section>
        <p className="panel-footnote">
          Prayer alarms follow the latest location, calculation method, and Asr
          school selected on the Live Prayer Times page. Keep this page open in
          the foreground for scheduled alarms; browser and mobile power settings
          may suspend playback.
        </p>
      </article>
      <div
        className="prayer-ringing-overlay"
        id="prayerAlarmRinging"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="prayerAlarmRingingTitle"
        aria-describedby="prayerAlarmRingingStatus"
        hidden
      >
        <div className="prayer-ringing-card">
          <span className="prayer-live-kicker">PRAYER ALARM</span>
          <h3 id="prayerAlarmRingingTitle">Alarm ringing</h3>
          <p id="prayerAlarmRingingStatus" aria-live="assertive"></p>
          <div className="prayer-ringing-actions">
            <button
              className="outline-button"
              id="snoozePrayerAlarm"
              type="button"
            >
              Snooze 5 min
            </button>
            <button
              className="outline-button"
              id="stopPrayerAlarm"
              type="button"
            >
              Stop sound
            </button>
            <button
              className="primary-button"
              id="dismissPrayerAlarm"
              type="button"
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function QiblaSection() {
  return (
    <section className="section-block" id="qibla">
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

              <small id="qiblaCountry">Find your location to continue</small>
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

              <span className="qn-mode" id="qiblaModeText">
                {" "}
                STATIC MODE{" "}
              </span>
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

                <div
                  className="qn-pointer"
                  id="qiblaPointer"
                  aria-hidden="true"
                >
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
              <button
                type="button"
                className="primary-button"
                id="qiblaLocateBtn"
              >
                <span>⌖</span>
                Find My Location
              </button>

              <button
                type="button"
                className="outline-button"
                id="qiblaCompassBtn"
                disabled={true}
              >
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

                  <input
                    type="text"
                    id="qiblaManualCity"
                    placeholder="e.g. Karachi"
                    required={true}
                  />
                </div>

                <div className="qn-field">
                  <label htmlFor="qiblaManualCountry">Country Name</label>

                  <input
                    type="text"
                    id="qiblaManualCountry"
                    placeholder="e.g. Pakistan"
                    required={true}
                  />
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
              Compass accuracy may be affected by magnetic interference, device
              calibration and magnetic declination. Verify the direction when
              accuracy matters.
            </p>
          </div>
        </div>
      </article>
    </section>
  );
}

export function QuranSection() {
  return (
    <section className="section-block" id="quran">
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
          <label htmlFor="surahSelect">Select Surah</label>
          <select id="surahSelect">
            <option value="1">Al-Fatihah</option>
          </select>
          <label htmlFor="quranLanguage">Translation</label>
          <select id="quranLanguage">
            <option value="en">English — Saheeh International</option>
            <option value="ur">اردو — Fateh Muhammad Jalandhry</option>
          </select>
          <button className="outline-button" id="loadSurahBtn" type="button">
            Load Surah
          </button>
        </div>
        <div className="quran-surah-heading">
          <div>
            <h3 id="surahTitle">Al-Fatihah</h3>
            <p id="surahMeta">The Opening · 7 Ayahs</p>
          </div>
          <span className="bismillah" lang="ar" dir="rtl">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </span>
        </div>
        <audio
          id="quranAudio"
          controls={true}
          preload="none"
          className="quran-audio"
        >
          <span>Your browser does not support audio playback.</span>
        </audio>
        <div className="ayah-list" id="quranAyahs">
          <div className="empty-state">Loading Quran catalogue…</div>
        </div>
        <p className="panel-footnote">
          Quran text and translations are served by AlQuran Cloud. Translations
          are interpretations of the meaning; consult qualified scholarship for
          tafsir.
        </p>
      </article>
    </section>
  );
}

export function NamesSection() {
  return (
    <section className="section-block" id="names">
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
          <input
            id="namesSearch"
            type="search"
            placeholder="Search by name or meaning…"
            aria-label="Search the 99 Names of Allah"
          />
          <span className="api-status" id="namesStatus">
            Loading names…
          </span>
        </div>
        <div className="names-grid" id="namesGrid">
          <div className="empty-state">Loading the names…</div>
        </div>
      </article>
    </section>
  );
}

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
          <div
            className="azkar-tabs"
            role="group"
            aria-label="Azkar categories"
          >
            <button
              className="tab-button active"
              data-azkar-tab="morning"
              type="button"
              aria-pressed="true"
            >
              <span className="azkar-tab-icon" aria-hidden="true">
                ☀
              </span>
              <span>Morning</span>
            </button>
            <button
              className="tab-button"
              data-azkar-tab="evening"
              type="button"
              aria-pressed="false"
            >
              <span className="azkar-tab-icon" aria-hidden="true">
                ☾
              </span>
              <span>Evening</span>
            </button>
            <button
              className="tab-button"
              data-azkar-tab="daily"
              type="button"
              aria-pressed="false"
            >
              <span className="azkar-tab-icon" aria-hidden="true">
                ✦
              </span>
              <span>Daily</span>
            </button>
          </div>
          <div id="azkarChecklist" className="azkar-checklist"></div>
          <div className="azkar-progress-card">
            <div className="azkar-progress-heading">
              <span>Category progress</span>
              <span className="azkar-progress-symbol" aria-hidden="true">
                ✧
              </span>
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

export function BookmarksSection() {
  return (
    <section className="section-block" id="bookmarks">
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
    </section>
  );
}

export function AboutSection() {
  return (
    <section className="section-block" id="about">
      <article className="quote-panel">
        <div className="quote-stars">✧ &nbsp; · &nbsp; ✦ &nbsp; · &nbsp; ✧</div>
        <p>
          “Keep Allah in your heart,
          <br />
          and let remembrance guide
          <br />
          your every step.”
        </p>
        <span className="quote-divider">
          <i></i>☾<i></i>
        </span>
        <small>A LITTLE CONSISTENCY GOES A LONG WAY</small>
      </article>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer
      className="footer footer-expanded developer-profile-footer"
      id="footer"
    >
      <div className="footer-main developer-profile-layout">
        <div className="footer-creator developer-profile-card">
          <div className="creator-identity">
            <img
              className="creator-avatar"
              src="/assets/shahzaib-profile-avatar.jpeg"
              alt="Profile photo of Shahzaib Tariq"
              loading="lazy"
              decoding="async"
            />
            <div className="creator-copy">
              <span className="creator-kicker">
                DESIGNED &amp; DEVELOPED BY
              </span>
              <h3>Shahzaib Tariq</h3>
              <p>Creator of Roohi Hub</p>
            </div>
          </div>
          <p className="footer-description">
            Built with care to make everyday Islamic reminders and worship tools
            easier to access.
          </p>
        </div>

        <div className="footer-connect developer-connect-card">
          <span className="creator-kicker">LET’S CONNECT</span>
          <h3>Connect with me</h3>

          <div className="footer-contact-list developer-contact-list">
            <a
              className="footer-contact-link developer-contact-option"
              href="https://www.linkedin.com/in/shahzaib-tariq-a78679410/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open LinkedIn profile"
            >
              <span className="footer-contact-icon" aria-hidden="true">
                in
              </span>
              <span>LinkedIn</span>
              <span className="footer-link-arrow" aria-hidden="true">
                ↗
              </span>
            </a>

            <a
              className="footer-contact-link developer-contact-option"
              href="https://wa.me/923022950506"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open WhatsApp chat"
            >
              <span className="footer-contact-icon" aria-hidden="true">
                ✆
              </span>
              <span className="footer-contact-copy">
                <strong>WhatsApp</strong>
                <small>+92 03-- -----06</small>
              </span>
              <span className="footer-link-arrow" aria-hidden="true">
                ↗
              </span>
            </a>

            <a
              className="footer-contact-link footer-contact-email developer-contact-option"
              href="mailto:shahzaibtariq753@gmail.com"
              aria-label="Send an email"
            >
              <span className="footer-contact-icon" aria-hidden="true">
                ✉
              </span>
              <span className="footer-contact-copy">
                <strong>Email</strong>
                <small>shahzaibtariq753@gmail.com</small>
              </span>
              <span className="footer-link-arrow" aria-hidden="true">
                ↗
              </span>
            </a>
          </div>

          <div className="footer-bottom developer-footer-bottom">
            <span>
              © <span id="year"></span> <b>Roohi Hub</b>. All rights reserved.
            </span>
            <span>Made with care for your daily journey of faith ✦</span>
            <Link to="/">Back to home ↑</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function Toast() {
  return (
    <div className="toast" id="toast" role="status" aria-live="polite"></div>
  );
}
