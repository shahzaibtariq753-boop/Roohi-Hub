import { useEffect, useMemo, useRef, useState } from "react";
import {
  WEEKDAYS,
  addDays,
  countdownText,
  dateKey,
  formatGregorian,
  formatHijri,
  formatHijriMonth,
  formatShortDate,
  getFastingReminders,
  getIslamicEvents,
  getHijriMonthCells,
  getWeekCells,
  gregorianToHijri,
  parseDateKey,
  shiftHijriMonth,
} from "../calendarData.js";
import "../calendar.css";

const STORAGE_KEY = "muslimDaily.selected.v1";
const CALENDAR_KEY = "roohiCalendar.v1";
const DEFAULT_SETTINGS = {
  adjustment: 0,
  reminders: { events: true, fasting: false, personal: true, timing: "09:00" },
  fasting: { monday: true, thursday: true, ayyam: true },
  ramadanGoals: { quranPages: 2, checklist: {} },
  dailyGoals: {},
};

function readCalendarState() {
  try {
    const saved = JSON.parse(localStorage.getItem(CALENDAR_KEY));
    return saved && typeof saved === "object"
      ? {
          ...DEFAULT_SETTINGS,
          ...saved,
          reminders: { ...DEFAULT_SETTINGS.reminders, ...saved.reminders },
          fasting: { ...DEFAULT_SETTINGS.fasting, ...saved.fasting },
          ramadanGoals: { ...DEFAULT_SETTINGS.ramadanGoals, ...saved.ramadanGoals },
          dailyGoals: { ...DEFAULT_SETTINGS.dailyGoals, ...saved.dailyGoals },
        }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function readPrayerPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved?.prayerPreferences || {};
  } catch {
    return {};
  }
}

function Icon({ name }) {
  const icons = {
    calendar: "▦", chevron: "›", bell: "◉", fast: "☾", quran: "▤",
    reminder: "＋", check: "✓", moon: "☾", event: "✦",
  };
  return <span aria-hidden="true">{icons[name] || "•"}</span>;
}

function Field({ label, children }) {
  return <label className="calendar-field"><span>{label}</span>{children}</label>;
}

export default function CalendarPage() {
  const today = useMemo(() => new Date(), []);
  const [currentTime] = useState(() => new Date());
  const [state, setState] = useState(readCalendarState);
  const [hijriMonth, setHijriMonth] = useState(() => {
    const hijri = gregorianToHijri(today, state.adjustment);
    return { year: hijri.year, month: hijri.month };
  });
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState("month");
  const [reminders, setReminders] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CALENDAR_KEY));
      return Array.isArray(saved?.personalReminders) ? saved.personalReminders : [];
    } catch {
      return [];
    }
  });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: "", date: dateKey(today), time: "09:00", description: "" });
  const [prayerTimes, setPrayerTimes] = useState(null);
  const [prayerStatus, setPrayerStatus] = useState("idle");
  const notifiedRef = useRef(new Set());

  useEffect(() => {
    localStorage.setItem(CALENDAR_KEY, JSON.stringify({ ...state, personalReminders: reminders }));
  }, [state, reminders]);

  useEffect(() => {
    const prefs = readPrayerPreferences();
    const city = prefs.city || "Karachi";
    const country = prefs.country || "Pakistan";
    const method = prefs.method || "1";
    const date = dateKey(selected).split("-").reverse().join("-");
    const controller = new AbortController();
    fetch(`https://api.aladhan.com/v1/timingsByCity/${date}?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=${method}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Prayer schedule unavailable");
        return response.json();
      })
      .then((result) => {
        setPrayerTimes(result.data?.timings || null);
        setPrayerStatus("ready");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setPrayerStatus("error");
      });
    return () => controller.abort();
  }, [selected]);

  const selectedHijri = gregorianToHijri(selected, state.adjustment);
  const todayHijri = gregorianToHijri(today, state.adjustment);
  const selectedEvents = getIslamicEvents(selectedHijri);
  const selectedFasting = getFastingReminders(selectedHijri, selected);
  const isRamadan = selectedHijri.month === 9;
  const ramadanDay = isRamadan ? selectedHijri.day : null;
  const selectedReminders = reminders.filter((item) => item.date === dateKey(selected)).sort((a, b) => a.time.localeCompare(b.time));
  const upcomingReminders = reminders.filter((item) => item.date >= dateKey(today)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const upcomingEvents = useMemo(() => {
    const result = [];
    for (let offset = 0; offset < 370; offset += 1) {
      const date = addDays(today, offset);
      const hijri = gregorianToHijri(date, state.adjustment);
      getIslamicEvents(hijri).forEach((event) => result.push({ ...event, date }));
    }
    return result.filter((item, index, items) => items.findIndex((entry) => entry.title === item.title && entry.date.getFullYear() === item.date.getFullYear()) === index).slice(0, 8);
  }, [today, state.adjustment]);

  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return undefined;
    function checkNotifications() {
      const now = new Date();
      const nowKey = `${dateKey(now)}:${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (state.reminders.personal) {
        reminders.forEach((item) => {
          const key = `personal:${item.id}:${item.date}:${item.time}`;
          if (`${item.date}:${item.time}` === nowKey && !notifiedRef.current.has(key)) {
            new Notification(item.title, { body: item.description || "Personal reminder", tag: key });
            notifiedRef.current.add(key);
          }
        });
      }
      if (state.reminders.events) {
        upcomingEvents.slice(0, 5).forEach((event) => {
          const key = `event:${event.title}:${dateKey(event.date)}:${state.reminders.timing}`;
          if (`${dateKey(event.date)}:${state.reminders.timing}` === nowKey && !notifiedRef.current.has(key)) {
            new Notification(event.title, { body: event.description, tag: key });
            notifiedRef.current.add(key);
          }
        });
      }
    }
    checkNotifications();
    const timer = window.setInterval(checkNotifications, 30000);
    return () => window.clearInterval(timer);
  }, [reminders, state.reminders, upcomingEvents]);

  function selectDate(date) {
    setSelected(date);
    const hijri = gregorianToHijri(date, state.adjustment);
    setHijriMonth({ year: hijri.year, month: hijri.month });

  }

  function navigateCalendar(direction) {
    if (view === "week") {
      const next = addDays(selected, direction * 7);
      setSelected(next);
      const hijri = gregorianToHijri(next, state.adjustment);
      setHijriMonth({ year: hijri.year, month: hijri.month });
    } else {
      setHijriMonth((value) => shiftHijriMonth(value, direction));
    }
  }

  function openReminder(item = null) {
    if (item) {
      setEditing(item.id);
      setForm({ title: item.title, date: item.date, time: item.time, description: item.description || "" });
    } else {
      setEditing(null);
      setForm({ title: "", date: dateKey(selected), time: "09:00", description: "" });
    }
    document.getElementById("calendarReminderDialog")?.showModal();
  }

  function saveReminder(event) {
    event.preventDefault();
    const clean = { ...form, title: form.title.trim() };
    if (!clean.title) return;
    if (editing) {
      setReminders((items) => items.map((item) => item.id === editing ? { ...item, ...clean } : item));
    } else {
      setReminders((items) => [...items, { id: crypto.randomUUID(), ...clean }]);
    }
    document.getElementById("calendarReminderDialog")?.close();
  }

  function removeReminder(id) {
    setReminders((items) => items.filter((item) => item.id !== id));
  }

  function toggleRamadanCheck(key) {
    setState((current) => ({
      ...current,
      ramadanGoals: {
        ...current.ramadanGoals,
        checklist: { ...current.ramadanGoals.checklist, [key]: !current.ramadanGoals.checklist[key] },
      },
    }));
  }

  function toggleDailyGoal(key) {
    const goalKey = `${dateKey(selected)}:${key}`;
    setState((current) => ({
      ...current,
      dailyGoals: { ...current.dailyGoals, [goalKey]: !current.dailyGoals[goalKey] },
    }));
  }

  const calendarCells = view === "week"
    ? getWeekCells(selected)
    : getHijriMonthCells(hijriMonth, state.adjustment);
  const ramadanChecklist = [
    ["sehri", "Prepare for Sehri"],
    ["prayer", "Pray Fajr on time"],
    ["quran", "Read Quran"],
    ["dhikr", "Complete daily dhikr"],
    ["iftar", "Prepare for Iftar"],
    ["taraweeh", "Pray Taraweeh"],
  ];

  return (
    <div className="calendar-page">
      <section className="calendar-hero">
        <div className="calendar-hero-copy">
          <p className="eyebrow">YOUR PERSONAL ISLAMIC CALENDAR</p>
          <h1>{formatHijriMonth(hijriMonth)}</h1>
          <p>Roohi Calendar · Plan each day around the Hijri calendar, important occasions, worship goals and personal moments.</p>
        </div>
        <div className="calendar-hero-dates">
          <div className="calendar-hero-hijri"><span>Today · Hijri</span><strong>{formatHijri(todayHijri)}</strong></div>
          <div className="calendar-hero-gregorian"><span>Today · Gregorian</span><strong>{formatGregorian(today)}</strong></div>
        </div>
      </section>

      <section className="calendar-section calendar-planner">
        <div className="calendar-section-heading">
          <div><p className="eyebrow">PLAN YOUR DAYS</p><h2>Islamic planner</h2></div>
          <div className="calendar-view-tabs" aria-label="Planner view">
            {["today", "week", "month"].map((item) => (
              <button type="button" key={item} className={view === item ? "active" : ""} onClick={() => setView(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {view !== "today" && (
          <div className="calendar-nav">
            <button type="button" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => navigateCalendar(-1)}>‹</button>
            <div><strong>{view === "week" ? `${formatShortDate(getWeekCells(selected)[0])} – ${formatShortDate(getWeekCells(selected)[6])}` : formatHijriMonth(hijriMonth)}</strong><small>Islamic month navigation · Gregorian dates are supporting information</small></div>
            <button type="button" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => navigateCalendar(1)}>›</button>
          </div>
        )}

        {view === "today" ? (
          <div className="calendar-today-card">
            <div className="calendar-today-date"><span>{todayHijri.monthName}</span><strong>{todayHijri.day}</strong><small>{todayHijri.year} AH</small></div>
            <div><p>{formatGregorian(today)}</p><span>Gregorian support date · {today.toLocaleDateString(undefined, { weekday: "long" })}</span></div>
          </div>
        ) : (
          <>
            <div className="calendar-weekdays">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
            <div className={`calendar-grid ${view === "week" ? "week-grid" : ""}`}>
              {calendarCells.map((date) => {
                const hijri = gregorianToHijri(date, state.adjustment);
                const events = getIslamicEvents(hijri);
                const isToday = dateKey(date) === dateKey(today);
                const isSelected = dateKey(date) === dateKey(selected);
                const inMonth = hijri.year === hijriMonth.year && hijri.month === hijriMonth.month;
                return (
                  <button type="button" key={dateKey(date)} onClick={() => selectDate(date)}
                    className={`calendar-day${isToday ? " today" : ""}${isSelected ? " selected" : ""}${!inMonth && view === "month" ? " outside" : ""}`}>
                    <span className="hijri-day">{hijri.day}</span>
                    <span className="gregorian-day">{date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                    {events.length > 0 && <i aria-label={events[0].title} />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="calendar-selected-detail">
          <div className="calendar-selected-heading">
            <div><span>SELECTED HIJRI DATE</span><strong>{formatHijri(selectedHijri)}</strong><small>{formatGregorian(selected)} · Gregorian support date</small></div>
            <button type="button" className="primary-button" onClick={() => openReminder()}><Icon name="reminder" /> Add reminder</button>
          </div>
          <div className="calendar-day-items">
            {selectedEvents.map((event) => <article key={event.title}><Icon name="event" /><div><strong>{event.title}</strong><p>{event.description}</p><small>Estimated · confirm with local moon sighting</small></div></article>)}
            {selectedFasting.map((item) => <article key={item.id}><Icon name="fast" /><div><strong>{item.title}</strong><p>{item.description}</p><small>Optional Sunnah reminder</small></div></article>)}
            {selectedReminders.map((item) => <article key={item.id}><Icon name="bell" /><div><strong>{item.title}</strong><p>{item.time}{item.description ? ` · ${item.description}` : ""}</p><button type="button" onClick={() => openReminder(item)}>Edit</button><button type="button" onClick={() => removeReminder(item.id)}>Delete</button></div></article>)}
            {!selectedEvents.length && !selectedFasting.length && !selectedReminders.length && <p className="calendar-empty">Nothing scheduled for this date. Add a personal reminder to begin.</p>}
          </div>
          <div className="calendar-daily-goals">
            <span>DAILY WORSHIP GOALS</span>
            {[["quran", "Read Quran"], ["prayer", "Pray on time"], ["dhikr", "Complete dhikr"]].map(([key, label]) =>
              <button type="button" key={key} className={state.dailyGoals[`${dateKey(selected)}:${key}`] ? "done" : ""} onClick={() => toggleDailyGoal(key)}><Icon name="check" /> {label}</button>
            )}
          </div>
        </div>
      </section>

      <section className="calendar-section">
        <div className="calendar-section-heading"><div><p className="eyebrow">UPCOMING OCCASIONS</p><h2>Islamic events</h2></div></div>
        <div className="calendar-event-list">
          {upcomingEvents.map((event) => (
            <article key={`${event.title}-${dateKey(event.date)}`}>
              <div className="calendar-event-date"><strong>{event.date.getDate()}</strong><span>{event.date.toLocaleDateString(undefined, { month: "short" })}</span></div>
              <div><strong>{event.title}</strong><p>{event.description}</p><small>{formatShortDate(event.date)} · {countdownText(event.date)}</small></div>
            </article>
          ))}
        </div>
        <p className="calendar-disclaimer">Islamic dates are calculated estimates. Confirm Ramadan, Eid, Hajj and other dates with your local mosque or moon-sighting authority.</p>
      </section>

      {isRamadan && (
        <section className="calendar-section ramadan-section">
          <div className="calendar-section-heading"><div><p className="eyebrow">RAMADAN EXPERIENCE</p><h2>Ramadan · Day {ramadanDay}</h2></div></div>
          <div className="ramadan-grid">
            <article><span>SEHRI</span><strong>{prayerTimes?.Fajr || "—"}</strong><small>Fajr prayer time</small></article>
            <article><span>IFTAR</span><strong>{prayerTimes?.Maghrib || "—"}</strong><small>Maghrib prayer time</small></article>
            <article><span>FASTING PROGRESS</span><strong>{Math.max(0, Math.round((currentTime.getTime() - new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), 5).getTime()) / 3600000))} hrs</strong><small>Local estimate</small></article>
          </div>
          {prayerStatus === "error" && <p className="calendar-disclaimer">Prayer timings could not be loaded. Check your connection and prayer location settings.</p>}
          <div className="ramadan-goals">
            <Field label="Daily Quran goal (pages)">
              <input type="number" min="1" max="50" value={state.ramadanGoals.quranPages} onChange={(event) => setState((current) => ({ ...current, ramadanGoals: { ...current.ramadanGoals, quranPages: Number(event.target.value) } }))} />
            </Field>
            <div className="ramadan-checklist">{ramadanChecklist.map(([key, label]) => <button type="button" key={key} className={state.ramadanGoals.checklist[key] ? "done" : ""} onClick={() => toggleRamadanCheck(key)}><Icon name="check" /> {label}</button>)}</div>
          </div>
        </section>
      )}

      <section className="calendar-section">
        <div className="calendar-section-heading"><div><p className="eyebrow">PERSONAL REMINDERS</p><h2>Upcoming</h2></div><button type="button" className="outline-button" onClick={() => openReminder()}><Icon name="reminder" /> New</button></div>
        <div className="calendar-reminder-list">
          {upcomingReminders.slice(0, 8).map((item) => <article key={item.id}><div><strong>{item.title}</strong><p>{parseDateKey(item.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {item.time}</p>{item.description && <small>{item.description}</small>}</div><button type="button" onClick={() => openReminder(item)}>Edit</button><button type="button" onClick={() => removeReminder(item.id)}>Delete</button></article>)}
          {!upcomingReminders.length && <p className="calendar-empty">No upcoming personal reminders.</p>}
        </div>
      </section>

      <dialog id="calendarReminderDialog" className="calendar-dialog">
        <form onSubmit={saveReminder}>
          <div className="calendar-dialog-heading"><div><p className="eyebrow">{editing ? "EDIT REMINDER" : "NEW REMINDER"}</p><h2>{editing ? "Update your plan" : "Add a personal reminder"}</h2></div><button type="button" aria-label="Close" onClick={() => document.getElementById("calendarReminderDialog")?.close()}>×</button></div>
          <Field label="Title"><input required maxLength="80" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Quran class, lecture, family occasion…" /></Field>
          <div className="calendar-form-row"><Field label="Date"><input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></Field><Field label="Time"><input required type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></Field></div>
          <Field label="Description (optional)"><textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></Field>
          <div className="calendar-dialog-actions"><button type="button" className="outline-button" onClick={() => document.getElementById("calendarReminderDialog")?.close()}>Cancel</button><button type="submit" className="primary-button">Save reminder</button></div>
        </form>
      </dialog>
    </div>
  );
}
