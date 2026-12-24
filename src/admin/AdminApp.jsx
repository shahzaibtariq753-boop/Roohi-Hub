import { useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { adminApi } from "./adminApi.js";
import AdminDashboard from "./AdminDashboard.jsx";
import "./admin.css";

function OwnerLogin({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await adminApi.login(email, password);
      onLogin(result.owner);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function recover(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi.recover(email, recoveryCode, newPassword);
      setRecovery(false);
      setPassword("");
      setRecoveryCode("");
      setNewPassword("");
      setError("Password recovered. Sign in with your new password.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="owner-login-page">
      <section className="owner-login-card">
        <div className="owner-login-mark" aria-hidden="true">☾</div>
        <p className="owner-login-kicker">ROOHI-HUB OWNER</p>
        <h1>Private Administration</h1>
        <p className="owner-login-copy">
          This panel is restricted to the configured Roohi-Hub owner account.
        </p>
        <form onSubmit={recovery ? recover : login}>
          <label>
            <span>Owner email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {!recovery ? (
            <label>
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
          ) : (
            <>
              <label>
                <span>Recovery code</span>
                <input
                  type="password"
                  autoComplete="off"
                  required
                  value={recoveryCode}
                  onChange={(event) => setRecoveryCode(event.target.value)}
                />
              </label>
              <label>
                <span>New password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength="12"
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </label>
            </>
          )}
          {error && <p className="owner-login-error" role="alert">{error}</p>}
          <button className="owner-primary-button" type="submit" disabled={busy}>
            {busy ? "Please wait…" : recovery ? "Recover password" : "Sign in"}
          </button>
        </form>
        <button
          type="button"
          className="owner-link-button"
          onClick={() => {
            setRecovery((value) => !value);
            setError("");
          }}
        >
          {recovery ? "Back to owner login" : "Secure account recovery"}
        </button>
        <small>No public registration or additional administrator accounts are available.</small>
      </section>
    </main>
  );
}

export default function AdminApp() {
  const [owner, setOwner] = useState(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    adminApi.me()
      .then((result) => {
        if (!active) return;
        setOwner(result.owner);
      })
      .catch(() => {
        if (!active) return;
        setOwner(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (checking) return;
    const isLogin = location.pathname === "/owner/login";
    if (!owner && !isLogin) navigate("/owner/login", { replace: true });
    if (owner && isLogin) navigate("/owner/panel/overview", { replace: true });
  }, [checking, owner, location.pathname, navigate]);

  function handleLogin(value) {
    setOwner(value);
    navigate("/owner/panel/overview", { replace: true });
  }

  if (checking) {
    return <main className="owner-loading">Checking secure owner session…</main>;
  }

  return (
    <Routes>
      <Route path="login" element={<OwnerLogin onLogin={handleLogin} />} />
      <Route path="panel/*" element={owner ? <AdminDashboard owner={owner} onLogout={() => setOwner(null)} /> : null} />
    </Routes>
  );
}
