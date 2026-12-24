import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { adminApi } from "./adminApi.js";

const NAVIGATION = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "analytics", label: "Analytics", icon: "⌁" },
  { id: "installations", label: "Installations", icon: "↓" },
  { id: "users", label: "Users", icon: "◎" },
  { id: "features", label: "Islamic Feature Usage", icon: "✦" },
  { id: "settings", label: "Application Management", icon: "⚙" },
  { id: "content", label: "Islamic Content", icon: "▤" },
  { id: "announcements", label: "Announcements", icon: "◉" },
  { id: "reports", label: "Reports", icon: "↗" },
  { id: "activity", label: "Activity Logs", icon: "≡" },
  { id: "owner", label: "Owner Settings", icon: "☾" },
];

function useData(loader, dependency = "") {
  const [state, setState] = useState({
    key: dependency,
    data: null,
    loading: true,
    error: "",
  });
  useEffect(() => {
    let active = true;
    loader()
      .then((result) => active && setState({
        key: dependency,
        data: result,
        loading: false,
        error: "",
      }))
      .catch((requestError) => active && setState({
        key: dependency,
        data: null,
        loading: false,
        error: requestError.message,
      }));
    return () => {
      active = false;
    };
  }, [loader, dependency]);
  if (state.key !== dependency) {
    return { data: null, loading: true, error: "" };
  }
  return state;
}

function Loader() {
  return <div className="owner-skeleton" aria-label="Loading data"><span /><span /><span /></div>;
}

function Empty({ children = "No data available." }) {
  return <div className="owner-empty">{children}</div>;
}

function ErrorState({ message }) {
  return <div className="owner-error" role="alert">{message}</div>;
}

function StatCard({ label, value, detail }) {
  return (
    <article className="owner-stat-card">
      <span>{label}</span>
      <strong>{value == null ? "0" : value}</strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

function BarChart({ items, labelKey = "date", valueKey = "visitors" }) {
  const maximum = Math.max(1, ...items.map((item) => Number(item[valueKey]) || 0));
  return (
    <div className="owner-chart" aria-label="Activity chart">
      {items.length ? items.map((item, index) => (
        <div className="owner-chart-column" key={`${item[labelKey]}-${index}`}>
          <span style={{ height: `${Math.max(4, ((Number(item[valueKey]) || 0) / maximum) * 100)}%` }} />
          <small>{item[labelKey]}</small>
        </div>
      )) : <Empty />}
    </div>
  );
}

function SectionHeader({ eyebrow, title, description }) {
  return (
    <header className="owner-section-header">
      <div><p>{eyebrow}</p><h1>{title}</h1>{description && <span>{description}</span>}</div>
    </header>
  );
}

function OverviewSection() {
  const loader = useMemo(() => () => adminApi.overview(), []);
  const { data, loading, error } = useData(loader);
  if (loading) return <Loader />;
  if (error) return <ErrorState message={error} />;
  const stats = data?.statistics || {};
  return (
    <>
      <SectionHeader eyebrow="OWNER OVERVIEW" title="Roohi-Hub at a glance" description="Real data from the configured analytics database." />
      <div className="owner-stat-grid">
        <StatCard label="Total Installations" value={stats.totalInstallations} />
        <StatCard label="Unique Visitors" value={stats.totalUniqueVisitors} />
        <StatCard label="Unique Devices" value={stats.totalUniqueDevices} />
        <StatCard label="Registered Users" value={stats.registeredUsers} detail="Only actual database accounts" />
        <StatCard label="DAU" value={stats.dau} />
        <StatCard label="WAU" value={stats.wau} />
        <StatCard label="MAU" value={stats.mau} />
        <StatCard label="New Users" value={stats.newUsers} />
        <StatCard label="Returning Users" value={stats.returningUsers} />
        <StatCard label="Total Sessions" value={stats.totalSessions} />
        <StatCard label="Feature Interactions" value={stats.featureInteractions} />
      </div>
      <div className="owner-grid-two">
        <article className="owner-panel">
          <h2>Daily activity</h2>
          <BarChart items={data?.daily || []} />
        </article>
        <article className="owner-panel">
          <h2>Monthly usage trends</h2>
          <BarChart items={data?.monthly || []} labelKey="month" valueKey="visitors" />
        </article>
        <article className="owner-panel">
          <h2>Most-used Islamic features</h2>
          {data?.featureRanking?.length ? (
            <ol className="owner-ranking">
              {data.featureRanking.map((item) => <li key={item.feature}><span>{item.feature}</span><strong>{item.count}</strong></li>)}
            </ol>
          ) : <Empty />}
        </article>
      </div>
      <article className="owner-panel">
        <h2>Recent application activity</h2>
        {data?.recentActivity?.length ? (
          <div className="owner-table-wrap"><table><thead><tr><th>Time</th><th>Type</th><th>Feature</th><th>Platform</th></tr></thead><tbody>
            {data.recentActivity.map((item, index) => <tr key={`${item.timestamp}-${index}`}><td>{new Date(item.timestamp).toLocaleString()}</td><td>{item.type}</td><td>{item.feature || "—"}</td><td>{item.platform || "Unavailable"}</td></tr>)}
          </tbody></table></div>
        ) : <Empty />}
      </article>
    </>
  );
}

function RangeSelector({ value, onChange }) {
  return (
    <select className="owner-select" value={value} onChange={(event) => onChange(event.target.value)} aria-label="Date range">
      <option value="today">Today</option>
      <option value="7d">Last 7 Days</option>
      <option value="30d">Last 30 Days</option>
      <option value="90d">Last 90 Days</option>
      <option value="all">All Time</option>
    </select>
  );
}

function AnalyticsSection() {
  const [range, setRange] = useState("30d");
  const loader = useMemo(() => () => adminApi.analytics(range), [range]);
  const { data, loading, error } = useData(loader, range);
  return (
    <>
      <SectionHeader eyebrow="USER ANALYTICS" title="Audience activity" description="Privacy-conscious anonymous visitor analytics." />
      <RangeSelector value={range} onChange={setRange} />
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : (
        <>
          <div className="owner-stat-grid">
            <StatCard label="Unique Visitors" value={data?.uniqueVisitors} />
            <StatCard label="New Visitors" value={data?.newVisitors} />
            <StatCard label="Returning Visitors" value={data?.returningVisitors} />
            <StatCard label="Sessions" value={data?.sessions} />
            <StatCard label="Session Frequency" value={data?.sessionFrequency} />
          </div>
          <div className="owner-grid-two">
            <article className="owner-panel"><h2>Daily activity</h2><BarChart items={data?.daily || []} /></article>
            <article className="owner-panel"><h2>Device categories</h2><SimpleList items={data?.deviceCategories || []} labelKey="category" /></article>
          </div>
          <article className="owner-panel"><h2>Platform categories</h2><SimpleList items={data?.platformCategories || []} labelKey="platform" /></article>
          <article className="owner-panel"><h2>Browser categories</h2><SimpleList items={data?.browserCategories || []} labelKey="browser" /></article>
          <p className="owner-note">First visit: {data?.firstVisitDate ? new Date(data.firstVisitDate).toLocaleString() : "No data"} · Last active: {data?.lastActiveDate ? new Date(data.lastActiveDate).toLocaleString() : "No data"}</p>
        </>
      )}
    </>
  );
}

function SimpleList({ items, labelKey }) {
  return items.length ? (
    <ul className="owner-simple-list">{items.map((item, index) => <li key={`${item[labelKey]}-${index}`}><span>{item[labelKey]}</span><strong>{item.count}</strong></li>)}</ul>
  ) : <Empty />;
}

function InstallationsSection() {
  const [range, setRange] = useState("30d");
  const loader = useMemo(() => () => adminApi.installations(range), [range]);
  const { data, loading, error } = useData(loader, range);
  return (
    <>
      <SectionHeader eyebrow="INSTALLATION ANALYTICS" title="Confirmed PWA installations" description="Only browser appinstalled events are counted." />
      <RangeSelector value={range} onChange={setRange} />
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : (
        <>
          <div className="owner-stat-grid">
            <StatCard label="Confirmed Installations" value={data?.confirmed} />
            <StatCard label="Today" value={data?.today} />
            <StatCard label="Last 7 Days" value={data?.last7} />
            <StatCard label="Last 30 Days" value={data?.last30} />
          </div>
          <article className="owner-panel"><h2>Monthly totals</h2><BarChart items={data?.monthly || []} labelKey="month" valueKey="count" /></article>
          <article className="owner-panel"><h2>Available platform information</h2><SimpleList items={data?.platforms || []} labelKey="platform" /></article>
          <p className="owner-note">Estimated installations: {data?.estimated || 0}. {data?.unavailable}</p>
        </>
      )}
    </>
  );
}

function UsersSection() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [refresh, setRefresh] = useState(0);
  const loader = useMemo(() => () => adminApi.users(search, status), [search, status]);
  const { data, loading, error } = useData(loader, `${search}-${status}-${refresh}`);
  async function action(id, userAction) {
    const confirm = userAction !== "delete" || window.confirm("Delete this registered account? This cannot be undone.");
    if (!confirm) return;
    try {
      await adminApi.userAction(id, userAction, true);
      setRefresh((value) => value + 1);
    } catch (requestError) {
      window.alert(requestError.message);
    }
  }
  return (
    <>
      <SectionHeader eyebrow="USER MANAGEMENT" title="Registered accounts" description="Anonymous visitors are shown separately. No passwords are exposed." />
      <div className="owner-toolbar">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search registered users" />
        <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
      </div>
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : (
        <>
          <p className="owner-note">Anonymous visitors: {data?.anonymousVisitors || 0}. Registration available: {data?.registrationAvailable ? "Yes" : "No"}.</p>
          {data?.registeredUsers?.length ? (
            <div className="owner-table-wrap"><table><thead><tr><th>Email</th><th>Status</th><th>Registered</th><th>Last active</th><th>Actions</th></tr></thead><tbody>
              {data.registeredUsers.map((user) => <tr key={user._id}><td>{user.email || "Unavailable"}</td><td>{user.status || "active"}</td><td>{user.createdAt ? new Date(user.createdAt).toLocaleString() : "Unavailable"}</td><td>{user.lastActiveAt ? new Date(user.lastActiveAt).toLocaleString() : "Unavailable"}</td><td><button type="button" onClick={() => action(user._id, user.status === "suspended" ? "restore" : "suspend")}>{user.status === "suspended" ? "Restore" : "Suspend"}</button><button type="button" className="owner-danger" onClick={() => action(user._id, "delete")}>Delete</button></td></tr>)}
            </tbody></table></div>
          ) : <Empty>No registered users are available in the database.</Empty>}
        </>
      )}
    </>
  );
}

function FeatureUsageSection() {
  const [range, setRange] = useState("30d");
  const loader = useMemo(() => () => adminApi.analytics(range), [range]);
  const { data, loading, error } = useData(loader, range);
  return (
    <>
      <SectionHeader eyebrow="ISLAMIC FEATURE USAGE" title="Feature analytics" description="Aggregate usage only. Individual religious behavior is not profiled." />
      <RangeSelector value={range} onChange={setRange} />
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : data?.featureUsage?.length ? (
        <article className="owner-panel"><h2>Popular Islamic features</h2><ol className="owner-ranking">{data.featureUsage.map((item) => <li key={item.feature}><span>{item.feature}</span><strong>{item.count}</strong></li>)}</ol></article>
      ) : <Empty />}
    </>
  );
}

function SettingsSection() {
  const loader = useMemo(() => () => adminApi.settings.get(), []);
  const { data, loading, error } = useData(loader);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState("");
  const form = draft || data;
  async function save(event) {
    event.preventDefault();
    setStatus("");
    try {
      await adminApi.settings.update(form);
      setStatus("Application settings saved.");
    } catch (requestError) {
      setStatus(requestError.message);
    }
  }
  if (loading) return <Loader />;
  if (error) return <ErrorState message={error} />;
  if (!form) return <Loader />;
  return (
    <>
      <SectionHeader eyebrow="APPLICATION MANAGEMENT" title="Application control" description="Settings are stored in the protected backend database." />
      <form className="owner-form owner-panel" onSubmit={save}>
        <label><span>Application name</span><input value={form.appName || ""} onChange={(event) => setDraft({ ...form, appName: event.target.value })} /></label>
        <label className="owner-check"><input type="checkbox" checked={form.maintenanceMode} onChange={(event) => setDraft({ ...form, maintenanceMode: event.target.checked })} /><span>Maintenance mode</span></label>
        <label><span>Maintenance message</span><textarea rows="3" value={form.maintenanceMessage || ""} onChange={(event) => setDraft({ ...form, maintenanceMessage: event.target.value })} /></label>
        <label><span>General user-facing message</span><textarea rows="3" value={form.announcementMessage || ""} onChange={(event) => setDraft({ ...form, announcementMessage: event.target.value })} /></label>
        <fieldset><legend>Feature visibility</legend>{Object.entries(form.featureVisibility || {}).map(([id, visible]) => <label className="owner-check" key={id}><input type="checkbox" checked={visible} onChange={(event) => setDraft({ ...form, featureVisibility: { ...form.featureVisibility, [id]: event.target.checked } })} /><span>{id}</span></label>)}</fieldset>
        <label className="owner-check"><input type="checkbox" checked={form.privacySettings?.analyticsEnabled !== false} onChange={(event) => setDraft({ ...form, privacySettings: { ...form.privacySettings, analyticsEnabled: event.target.checked } })} /><span>Analytics enabled</span></label>
        <label><span>Data retention (days)</span><select value={form.privacySettings?.retentionDays || 365} onChange={(event) => setDraft({ ...form, privacySettings: { ...form.privacySettings, retentionDays: Number(event.target.value) } })}><option value="30">30</option><option value="90">90</option><option value="180">180</option><option value="365">365</option></select></label>
        <p className="owner-note">Push notifications are unavailable until a server push provider is configured. No delivery is claimed.</p>
        <button className="owner-primary-button" type="submit">Save application settings</button>
        {status && <p role="status">{status}</p>}
      </form>
    </>
  );
}

function ContentSection() {
  const [refresh, setRefresh] = useState(0);
  const loader = useMemo(() => () => adminApi.content.list(), []);
  const { data, loading, error } = useData(loader, refresh);
  const [form, setForm] = useState({ type: "dua", title: "", text: "", sourceUrl: "", verified: false });
  async function save(event) {
    event.preventDefault();
    try {
      await adminApi.content.create(form);
      setForm({ type: "dua", title: "", text: "", sourceUrl: "", verified: false });
      setRefresh((value) => value + 1);
    } catch (requestError) {
      window.alert(requestError.message);
    }
  }
  async function remove(id) {
    if (!window.confirm("Delete this Islamic content item?")) return;
    await adminApi.content.delete(id);
    setRefresh((value) => value + 1);
  }
  return (
    <>
      <SectionHeader eyebrow="ISLAMIC CONTENT" title="Approved content management" description="Quranic Arabic and unverified religious text are never modified automatically." />
      <form className="owner-form owner-panel" onSubmit={save}>
        <label><span>Content type</span><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="dua">Dua</option><option value="azkar">Azkar</option><option value="translation">Translation</option><option value="calendar">Calendar information</option><option value="other">Other approved content</option></select></label>
        <label><span>Title</span><input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label><span>Approved text</span><textarea required rows="5" value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} /></label>
        <label><span>Reference URL</span><input type="url" value={form.sourceUrl} onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })} /></label>
        <label className="owner-check"><input type="checkbox" checked={form.verified} onChange={(event) => setForm({ ...form, verified: event.target.checked })} /><span>Verified by an appropriate source</span></label>
        <button className="owner-primary-button" type="submit">Add approved content</button>
      </form>
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : data?.content?.length ? (
        <div className="owner-table-wrap"><table><thead><tr><th>Type</th><th>Title</th><th>Verified</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{data.content.map((item) => <tr key={item._id}><td>{item.type}</td><td>{item.title}</td><td>{item.verified ? "Yes" : "No"}</td><td>{new Date(item.updatedAt).toLocaleString()}</td><td><button type="button" className="owner-danger" onClick={() => remove(item._id)}>Delete</button></td></tr>)}</tbody></table></div>
      ) : <Empty />}
    </>
  );
}

function AnnouncementsSection() {
  const [refresh, setRefresh] = useState(0);
  const loader = useMemo(() => () => adminApi.announcements.list(), []);
  const { data, loading, error } = useData(loader, refresh);
  const [form, setForm] = useState({ title: "", message: "", status: "draft", publishAt: "", expiresAt: "" });
  async function save(event) {
    event.preventDefault();
    try {
      await adminApi.announcements.create(form);
      setForm({ title: "", message: "", status: "draft", publishAt: "", expiresAt: "" });
      setRefresh((value) => value + 1);
    } catch (requestError) {
      window.alert(requestError.message);
    }
  }
  async function update(id, status) {
    await adminApi.announcements.update(id, { status });
    setRefresh((value) => value + 1);
  }
  async function remove(id) {
    if (!window.confirm("Delete this announcement?")) return;
    await adminApi.announcements.delete(id);
    setRefresh((value) => value + 1);
  }
  return (
    <>
      <SectionHeader eyebrow="ANNOUNCEMENTS" title="Application announcements" description="Published announcements are available to the public API." />
      <form className="owner-form owner-panel" onSubmit={save}>
        <label><span>Title</span><input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label><span>Message</span><textarea required rows="4" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label>
        <label><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="draft">Draft</option><option value="published">Published</option></select></label>
        <label><span>Publish at</span><input type="datetime-local" value={form.publishAt} onChange={(event) => setForm({ ...form, publishAt: event.target.value })} /></label>
        <label><span>Expires at</span><input type="datetime-local" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} /></label>
        <button className="owner-primary-button" type="submit">Create announcement</button>
      </form>
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : data?.announcements?.length ? (
        <div className="owner-table-wrap"><table><thead><tr><th>Title</th><th>Status</th><th>Publish</th><th>Expires</th><th>Actions</th></tr></thead><tbody>{data.announcements.map((item) => <tr key={item._id}><td>{item.title}</td><td>{item.status}</td><td>{item.publishAt ? new Date(item.publishAt).toLocaleString() : "Immediately"}</td><td>{item.expiresAt ? new Date(item.expiresAt).toLocaleString() : "No expiry"}</td><td><button type="button" onClick={() => update(item._id, item.status === "published" ? "draft" : "published")}>{item.status === "published" ? "Unpublish" : "Publish"}</button><button type="button" className="owner-danger" onClick={() => remove(item._id)}>Delete</button></td></tr>)}</tbody></table></div>
      ) : <Empty />}
    </>
  );
}

function ReportsSection() {
  const [range, setRange] = useState("30d");
  const loader = useMemo(() => () => adminApi.analytics(range), [range]);
  const { data, loading, error } = useData(loader, range);
  async function exportCsv() {
    try {
      await adminApi.exportCsv(range);
    } catch (requestError) {
      window.alert(requestError.message);
    }
  }
  return (
    <>
      <SectionHeader eyebrow="REPORTS" title="Analytics reports" description="Export only authorized database analytics." />
      <div className="owner-toolbar"><RangeSelector value={range} onChange={setRange} /><button className="owner-primary-button" type="button" onClick={exportCsv}>Export CSV</button></div>
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : (
        <>
          <div className="owner-stat-grid"><StatCard label="Unique Visitors" value={data?.uniqueVisitors} /><StatCard label="Sessions" value={data?.sessions} /><StatCard label="New Visitors" value={data?.newVisitors} /><StatCard label="Returning Visitors" value={data?.returningVisitors} /></div>
          <article className="owner-panel"><h2>Daily activity</h2><BarChart items={data?.daily || []} /></article>
        </>
      )}
    </>
  );
}

function ActivitySection() {
  const loader = useMemo(() => () => adminApi.activity(), []);
  const { data, loading, error } = useData(loader);
  return (
    <>
      <SectionHeader eyebrow="OWNER ACTIVITY LOG" title="Protected activity history" description="Actions performed through the configured owner account." />
      {loading ? <Loader /> : error ? <ErrorState message={error} /> : data?.activity?.length ? (
        <div className="owner-table-wrap"><table><thead><tr><th>Timestamp</th><th>Action</th><th>Description</th></tr></thead><tbody>{data.activity.map((item) => <tr key={item._id}><td>{new Date(item.timestamp).toLocaleString()}</td><td>{item.action}</td><td>{item.description}</td></tr>)}</tbody></table></div>
      ) : <Empty />}
    </>
  );
}

function OwnerSettingsSection({ owner }) {
  const [profile, setProfile] = useState({
    displayName: owner.displayName || "",
    preferences: {
      defaultRange: owner.preferences?.defaultRange || "30d",
      compactMode: owner.preferences?.compactMode === true,
    },
  });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "" });
  const [status, setStatus] = useState("");
  const sessionLoader = useMemo(() => () => adminApi.sessions.list(), []);
  const sessions = useData(sessionLoader);
  async function saveProfile(event) {
    event.preventDefault();
    try {
      await adminApi.owner.update(profile);
      setStatus("Owner preferences saved.");
    } catch (requestError) {
      setStatus(requestError.message);
    }
  }
  async function changePassword(event) {
    event.preventDefault();
    try {
      await adminApi.password(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordForm({ currentPassword: "", newPassword: "" });
      setStatus("Password changed.");
    } catch (requestError) {
      setStatus(requestError.message);
    }
  }
  async function revoke(id) {
    if (!window.confirm("Revoke this owner session?")) return;
    await adminApi.sessions.revoke(id);
    window.location.reload();
  }
  return (
    <>
      <SectionHeader eyebrow="OWNER SETTINGS" title="Owner account" description="The owner email is immutable and configured through server environment variables." />
      <article className="owner-panel"><h2>Configured identity</h2><p><strong>Email:</strong> {owner.email}</p><p><strong>Owner ID:</strong> {owner.ownerId}</p></article>
      <form className="owner-form owner-panel" onSubmit={saveProfile}>
        <label><span>Display name</span><input value={profile.displayName} onChange={(event) => setProfile({ ...profile, displayName: event.target.value })} /></label>
        <label><span>Default analytics date range</span><select value={profile.preferences.defaultRange} onChange={(event) => setProfile({ ...profile, preferences: { ...profile.preferences, defaultRange: event.target.value } })}><option value="today">Today</option><option value="7d">Last 7 Days</option><option value="30d">Last 30 Days</option><option value="90d">Last 90 Days</option><option value="all">All Time</option></select></label>
        <label className="owner-check"><input type="checkbox" checked={profile.preferences.compactMode} onChange={(event) => setProfile({ ...profile, preferences: { ...profile.preferences, compactMode: event.target.checked } })} /><span>Compact dashboard mode</span></label>
        <button className="owner-primary-button" type="submit">Save owner preferences</button>
      </form>
      <form className="owner-form owner-panel" onSubmit={changePassword}><h2>Change password</h2><label><span>Current password</span><input type="password" required value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label><label><span>New password</span><input type="password" required minLength="12" value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} /></label><button className="owner-primary-button" type="submit">Change password</button></form>
      <article className="owner-panel"><h2>Owner sessions</h2>{sessions.loading ? <Loader /> : sessions.error ? <ErrorState message={sessions.error} /> : sessions.data?.sessions?.length ? <div className="owner-session-list">{sessions.data.sessions.map((session) => <div key={session._id}><span>{session.userAgent}</span><small>{new Date(session.lastSeenAt).toLocaleString()} {session.current ? "· Current session" : ""}</small>{!session.current && <button type="button" onClick={() => revoke(session._id)}>Revoke</button>}</div>)}</div> : <Empty />}</article>
      {status && <p role="status">{status}</p>}
    </>
  );
}

function SectionView({ section, owner }) {
  switch (section) {
    case "analytics": return <AnalyticsSection />;
    case "installations": return <InstallationsSection />;
    case "users": return <UsersSection />;
    case "features": return <FeatureUsageSection />;
    case "settings": return <SettingsSection />;
    case "content": return <ContentSection />;
    case "announcements": return <AnnouncementsSection />;
    case "reports": return <ReportsSection />;
    case "activity": return <ActivitySection />;
    case "owner": return <OwnerSettingsSection owner={owner} />;
    default: return <OverviewSection />;
  }
}

export default function AdminDashboard({ owner, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const section = location.pathname.split("/").filter(Boolean)[2] || "overview";

  async function logout() {
    try {
      await adminApi.logout();
    } finally {
      onLogout();
      navigate("/owner/login", { replace: true });
    }
  }

  return (
    <main className="owner-dashboard">
      <aside className={`owner-sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="owner-sidebar-brand"><span>☾</span><div><small>ROOHI-HUB</small><strong>Owner Panel</strong></div></div>
        <nav aria-label="Owner panel navigation">{NAVIGATION.map((item) => <NavLink key={item.id} to={`/owner/panel/${item.id}`} onClick={() => setSidebarOpen(false)} className={({ isActive }) => isActive ? "active" : ""}><span>{item.icon}</span>{item.label}</NavLink>)}</nav>
        <button type="button" className="owner-sidebar-logout" onClick={logout}>Logout</button>
      </aside>
      <button type="button" className="owner-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />
      <section className="owner-content">
        <header className="owner-topbar"><button type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button><div><span>Single Owner Administration</span><strong>{owner.email}</strong></div></header>
        <div className="owner-section-view"><SectionView section={section} owner={owner} /></div>
      </section>
    </main>
  );
}
