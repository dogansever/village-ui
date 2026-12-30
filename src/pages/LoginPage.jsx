import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { authRequest, clearSession, currentSession, saveSession } from "../api/authApi";
import "./LoginPage.css";

const titles = {
  login: "Giriş yap",
  guest: "Misafir olarak oyna",
  register: "Hesap oluştur",
  recover: "Şifremi unuttum",
  upgrade: "Hesabını kalıcı yap",
};

function SecretField({ id, label, value, onChange, autoComplete = "new-password" }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-secret">
        <input id={id} type={visible ? "text" : "password"} value={value}
          onChange={event => onChange(event.target.value)} autoComplete={autoComplete}
          minLength={8} maxLength={72} required />
        <button type="button" className="auth-reveal" aria-label={label + (visible ? " gizle" : " göster")}
          aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? "Gizle" : "Göster"}</button>
      </div>
    </div>
  );
}

export default function LoginPage({ initialMode = "login" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const invite = location.state?.inviteToken;
  const returnRoom = location.state?.returnRoom;
  const destination = typeof invite === "string" && /^[A-Za-z0-9_-]{43}$/.test(invite) ? "/invite/" + invite
    : initialMode === "upgrade" && typeof returnRoom === "string" && /^[a-f0-9-]{36}$/i.test(returnRoom) ? "/game/" + returnRoom : "/lobby";
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState(initialMode === "upgrade" ? localStorage.getItem("username") || "" : "");
  const [password, setPassword] = useState("");
  const [recoveryHint, setRecoveryHint] = useState("");
  const [recoveryAnswer, setRecoveryAnswer] = useState("");
  const [shownHint, setShownHint] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(initialMode === "login" && Boolean(localStorage.getItem("token")));

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (initialMode !== "login" || !token) return;
    let active = true;
    currentSession(token).then(() => {
      if (active) navigate(destination, { replace: true });
    }).catch(error => {
      if (!active) return;
      if (error.status === 401 || error.status === 403) clearSession();
      else setError("Oturum kontrol edilemedi. Tekrar deneyin.");
    }).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [initialMode, navigate, destination]);

  function changeMode(next) {
    setMode(next);
    setPassword("");
    setRecoveryAnswer("");
    setRecoveryHint("");
    setShownHint(null);
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const name = username.trim();
      if (mode === "recover" && shownHint === null) {
        const result = await authRequest("recovery/hint", { username: name });
        setShownHint(result.hint);
        return;
      }
      if ((newAccount || mode === "recover") && password === recoveryAnswer) {
        setError("Parola ve kurtarma cevabı farklı olmalı.");
        return;
      }
      const path = mode === "recover" ? "recovery/reset" : mode;
      const result = await authRequest(path, {
        username: name, password, recoveryHint, recoveryPassword: recoveryAnswer,
      }, mode === "upgrade" ? localStorage.getItem("token") : undefined);
      saveSession(result);
      navigate(destination, { replace: true });
    } catch (failure) {
      setError(failure.message || "İşlem tamamlanamadı.");
    } finally {
      setBusy(false);
    }
  }

  const newAccount = mode === "register" || mode === "upgrade";
  return (
    <main className="auth-screen">
      <section className="auth-card" aria-label={titles[mode]}>
        <header className="auth-heading">
          <div className="auth-mark" aria-hidden="true"><img src={(process.env.PUBLIC_URL || "") + "/logo192.png?v=2"} alt="" /></div>
          <h1>Vampire Village</h1>
          <h2>{titles[mode]}</h2>
        </header>
        {checking ? <p className="auth-muted" role="status">Oturum kontrol ediliyor…</p> : (
          <>
            <form className="auth-form" onSubmit={submit}>
              <div className="auth-field">
                <label htmlFor="auth-name">{mode === "guest" ? "Oyuncu adı" : "Kullanıcı adı"}</label>
                <input id="auth-name" value={username} autoComplete="username" maxLength={40}
                  placeholder="Kullanıcı adınızı girin" required readOnly={mode === "upgrade" || shownHint !== null}
                  onChange={event => setUsername(event.target.value)} />
              </div>
              {mode === "guest" && <small className="auth-muted">Misafir hesabını daha sonra kalıcı yapabilirsin.</small>}
              {(mode === "login" || newAccount || (mode === "recover" && shownHint !== null)) && (
                <>
                  {mode === "recover" && <p className="auth-hint"><small>Kurtarma ipucun</small><strong>{shownHint}</strong></p>}
                  <SecretField key={mode + "-password"} id="auth-password" label={mode === "recover" ? "Yeni parola" : "Parola"}
                    value={password} onChange={setPassword} autoComplete={mode === "login" ? "current-password" : "new-password"} />
                  {newAccount && <div className="auth-field">
                    <label htmlFor="auth-hint">Kurtarma ipucu</label>
                    <input id="auth-hint" value={recoveryHint} onChange={event => setRecoveryHint(event.target.value)}
                      placeholder="Örn. İlk arabam" maxLength={160} required autoComplete="off" />
                  </div>}
                  {(newAccount || mode === "recover") && <div className="auth-field">
                    <label htmlFor="auth-recovery-answer">Kurtarma cevabı</label>
                    <input key={mode + "-answer"} id="auth-recovery-answer" name="recovery-answer" type="text"
                      value={recoveryAnswer} onChange={event => setRecoveryAnswer(event.target.value)}
                      autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                      data-lpignore="true" data-1p-ignore="true" minLength={8} maxLength={72} required
                      placeholder="İpucunun cevabını yaz" />
                  </div>}
                </>
              )}
              {newAccount && <small className="auth-muted">Parola ve kurtarma cevabı en az 8 karakter ve birbirinden farklı olmalı.</small>}
              {error && <p role="alert" className="auth-error">{error}</p>}
              <button type="submit" className="auth-primary" disabled={busy}>
                {busy ? "Bekle…" : mode === "recover" ? (shownHint === null ? "İpucunu göster" : "Yeni parolayı kaydet") : titles[mode]}
              </button>
            </form>
            {mode === "login" ? <div className="auth-other">
              <button type="button" className="auth-text-button" disabled={busy} onClick={() => changeMode("recover")}>Şifremi unuttum</button>
              {invite ? <button type="button" className="auth-text-button" onClick={() => navigate(destination)}>← Davete dön</button> :
              <div className="auth-options">
                <button type="button" disabled={busy} onClick={() => changeMode("guest")}>⚡ Misafir olarak oyna</button>
                <button type="button" disabled={busy} onClick={() => changeMode("register")}>＋ Hesap oluştur</button>
              </div>}
            </div> : <button type="button" className="auth-text-button auth-back" disabled={busy}
              onClick={() => initialMode === "upgrade" ? navigate(destination) : initialMode === "register" ? navigate("/") : changeMode("login")}>
              ← {mode === "upgrade" ? "Lobiye dön" : "Girişe dön"}
            </button>}
          </>
        )}
      </section>
    </main>
  );
}
