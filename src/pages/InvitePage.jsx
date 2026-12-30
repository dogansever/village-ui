import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { clearSession, saveSession } from "../api/authApi";
import { getInviteInfo, joinInvite } from "../api/inviteApi";
import "./LoginPage.css";

export default function InvitePage() {
  const { inviteToken } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [name, setName] = useState("");
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(Boolean(localStorage.getItem("token")));

  useEffect(() => {
    let active = true;
    async function open() {
      setChecking(true);
      setRoom(null);
      setError("");
      const session = localStorage.getItem("token");
      if (session) {
        try {
          const result = await joinInvite(inviteToken, undefined, session);
          if (active) {
            saveSession(result);
            navigate("/game/" + result.roomId, { replace: true });
          }
          return;
        } catch (failure) {
          if (!active) return;
          if (failure.status === 401) {
            clearSession();
            setSignedIn(false);
          } else {
            setError(failure.message);
            if (failure.status === 404) return;
          }
        } finally {
          if (active) setChecking(false);
        }
      }
      try {
        const details = await getInviteInfo(inviteToken);
        if (active) setRoom(details);
      } catch (failure) {
        if (active) setError(failure.message);
      } finally {
        if (active) setChecking(false);
      }
    }
    void open();
    return () => { active = false; };
  }, [inviteToken, navigate]);

  async function submit(event) {
    event.preventDefault();
    if (busy || !room?.canJoin || signedIn) return;
    setBusy(true);
    setError("");
    try {
      const result = await joinInvite(inviteToken, name.trim());
      saveSession(result);
      navigate("/game/" + result.roomId, { replace: true });
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 404 || failure.status === 409) {
        try { setRoom(await getInviteInfo(inviteToken)); }
        catch { setRoom(null); }
      }
    } finally { setBusy(false); }
  }

  return <main className="auth-screen">
    <section className="auth-card" aria-label="Oda daveti">
      <header className="auth-heading">
        <div className="auth-mark" aria-hidden="true"><img src={(process.env.PUBLIC_URL || "") + "/logo192.png?v=2"} alt="" /></div>
        <h1>Vampire Village</h1>
        <h2>{room?.roomName || "Oda daveti"}</h2>
      </header>
      {checking ? <p role="status" className="auth-muted">Davet kontrol ediliyor…</p> : <>
        {error && <p role="alert" className="auth-error">{error}</p>}
        {room?.canJoin && !signedIn && <form className="auth-form invite-guest-form" onSubmit={submit}>
          <div className="auth-field">
            <label htmlFor="invite-name">Oyuncu adı</label>
            <input id="invite-name" autoComplete="nickname" maxLength={40} required autoFocus
              value={name} onChange={event => setName(event.target.value)} placeholder="Adını gir" />
          </div>
          <button className="auth-primary" disabled={busy}>{busy ? "Katılıyor…" : "Oyuna katıl"}</button>
        </form>}
        {room && !room.canJoin && !error && <p className="auth-muted">Oda dolu veya oyun başladı.</p>}
        {!signedIn && room && <button className="auth-text-button auth-back" onClick={() => navigate("/", { state: { inviteToken } })}>Hesabımla giriş yap</button>}
        {signedIn && error && <button className="auth-text-button auth-back" onClick={() => navigate("/lobby")}>← Lobiye dön</button>}
        {!room && <button className="auth-text-button auth-back" onClick={() => navigate("/")}>← Girişe dön</button>}
      </>}
    </section>
  </main>;
}
