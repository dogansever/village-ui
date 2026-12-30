import React, { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { clearSession } from "../api/authApi";
import { IconButton, VillageDialog, VillageFrame, VillageLoading } from "../components/VillageUI";
import "./AdminPage.css";

const phases = { WAITING: "Bekliyor", DAY: "Gündüz", NIGHT: "Gece", ENDED: "Tamamlandı" };
const phaseIcons = { WAITING: "◷", DAY: "☀", NIGHT: "☾", ENDED: "✓" };

export default function AdminPage() {
  const navigate = useNavigate();
  const allowed = localStorage.getItem("superAdmin") === "true";
  const token = localStorage.getItem("token");
  const [overview, setOverview] = useState(null);
  const [tab, setTab] = useState("rooms");
  const [query, setQuery] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const request = useCallback(async (path, method = "GET") => {
    const result = await fetch((process.env.REACT_APP_API_URL || "") + "/api/admin/" + path, {
      method, headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (result.status === 401) {
      clearSession();
      navigate("/", { replace: true });
      throw new Error("Oturum sona erdi.");
    }
    if (result.status === 403 && path === "overview") {
      localStorage.setItem("superAdmin", "false");
      navigate("/lobby", { replace: true });
      throw new Error("Yönetim yetkisi gerekiyor.");
    }
    if (!result.ok) {
      const details = await result.json().catch(() => null);
      throw new Error(details?.message || "İşlem tamamlanamadı.");
    }
    return result.status === 204 ? null : result.json();
  }, [token, navigate]);

  const load = useCallback(async () => {
    try {
      setOverview(await request("overview"));
      setError("");
    } catch (failure) { setError(failure.message); }
  }, [request]);

  useEffect(() => { if (allowed) load(); }, [allowed, load]);

  async function confirmAction() {
    if (!confirmation || busy) return;
    setBusy(true); setError("");
    try {
      await request(confirmation.path, confirmation.method || "DELETE");
      setConfirmation(null);
      await load();
    } catch (failure) {
      setConfirmation(null);
      setError(failure.message);
    } finally { setBusy(false); }
  }

  if (!allowed) return <Navigate to="/lobby" replace />;
  if (!overview && !error) return <VillageLoading />;
  const players = overview?.players || [];
  const rooms = overview?.rooms || [];
  const running = rooms.filter(room => room.phase === "DAY" || room.phase === "NIGHT").length;
  const visiblePlayers = players.filter(player => player.username.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));

  return <VillageFrame className="v-admin-view">
    <header className="v-header">
      <IconButton label="Lobiye dön" onClick={() => navigate("/lobby")}>←</IconButton>
      <div className="v-header-text"><h1>Yönetim</h1><small>{localStorage.getItem("username")}</small></div>
      <IconButton label="Yenile" onClick={load} disabled={busy}>↻</IconButton>
    </header>
    <div className="v-admin-overview">
      <div className="v-panel"><strong>{players.length}</strong><small>Oyuncu</small></div>
      <div className="v-panel"><strong>{rooms.length}</strong><small>Oda</small></div>
      <div className="v-panel"><strong>{running}</strong><small>Aktif oyun</small></div>
    </div>
    <div className="v-admin-tabs" role="group" aria-label="Yönetim bölümleri">
      <button className="v-secondary" aria-pressed={tab === "rooms"} onClick={() => setTab("rooms")}>Odalar</button>
      <button className="v-secondary" aria-pressed={tab === "players"} onClick={() => setTab("players")}>Oyuncular</button>
    </div>
    {error && <p className="v-error" role="alert">{error}</p>}
    {tab === "rooms" ? <div className="v-panel v-admin-list">
      {!rooms.length && <p className="v-empty">Açık oda yok.</p>}
      {rooms.map(room => <article key={room.id} className="v-admin-row">
        <div className="v-admin-text"><strong>{room.name}</strong>
          <small>{room.owner} · {room.players}/{room.capacity} oyuncu</small></div>
        <span className="v-phase" data-phase={room.phase}>{phaseIcons[room.phase]} {phases[room.phase] || room.phase}</span>
        <IconButton label={room.name + " odasını kapat"} className="v-danger" disabled={busy}
          onClick={() => setConfirmation({
            title: "Odayı kapat", body: room.name + " odasını kapatmak istediğine emin misin? " +
              (["DAY","NIGHT"].includes(room.phase) ? "Devam eden oyun sona erecek." : "Oyuncular artık bu odaya giremeyecek."),
            path: "rooms/" + room.id, label: "Kapat",
          })}>×</IconButton>
      </article>)}
    </div> : <>
      <input className="v-admin-search" aria-label="Oyuncu ara" placeholder="Oyuncu ara" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="v-panel v-admin-list">
        {!visiblePlayers.length && <p className="v-empty">Oyuncu bulunamadı.</p>}
        {visiblePlayers.map(player => <article key={player.id} className="v-admin-row">
          <div className="v-admin-text"><strong>{player.username}</strong>
            <small>{player.superAdmin ? "Süper yönetici" : player.guest ? "Misafir" : "Kayıtlı"}
              {" · "}{player.plays} oyun{player.wins > 0 && " · " + player.wins + " galibiyet"}{player.rooms > 0 && " · " + player.rooms + " oda"}</small>
          </div>
          {!player.superAdmin && <>
            <IconButton label={player.username + " oturumlarını kapat"} disabled={busy || player.sessions === 0}
              onClick={() => setConfirmation({ title: "Oturumları kapat", body: player.username + (player.guest ? " misafir hesabına tekrar erişemeyecek. Emin misin?" : " yeniden giriş yapmak zorunda kalacak. Emin misin?"), path: "users/" + player.id + "/revoke-sessions", method: "POST", label: "Kapat" })}>⏻</IconButton>
            <IconButton label={player.username + " hesabını sil"} className="v-danger" disabled={busy || player.rooms > 0}
              title={player.rooms > 0 ? "Önce oyuncunun odasını kapat veya oyuncuyu çıkar" : "Hesabı sil"}
              onClick={() => setConfirmation({ title: "Hesabı sil", body: player.username + " hesabının giriş ve kişisel bilgileri kaldırılacak. Geçmiş oyun kayıtları anonim kalacak. Emin misin?", path: "users/" + player.id, label: "Sil" })}>⌫</IconButton>
          </>}
        </article>)}
      </div>
    </>}
    {confirmation && <VillageDialog title={confirmation.title} onClose={() => !busy && setConfirmation(null)}>
      <p>{confirmation.body}</p>
      <div className="v-dialog-actions"><button className="v-secondary" disabled={busy} onClick={() => setConfirmation(null)}>Vazgeç</button>
        <button className="v-primary" disabled={busy} onClick={confirmAction}>{busy ? "Bekle…" : confirmation.label}</button></div>
    </VillageDialog>}
  </VillageFrame>;
}
