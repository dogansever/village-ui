import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { clearSession } from "../api/authApi";
import { VillageFrame, VillageDialog, VillageLoading, IconButton } from "../components/VillageUI";
import RoomInviteDialog from "../components/RoomInviteDialog";
import "./GamePage.css";

const roles = {
  VAMPIRE: { name: "Vampir", icon: "🧛" },
  VILLAGER: { name: "Köylü", icon: "🌾" },
  SEER: { name: "Kahin", icon: "🔮" },
  WITCH: { name: "Cadı", icon: "🧪" },
  HUNTER: { name: "Avcı", icon: "🏹" },
  DOCTOR: { name: "Doktor", icon: "✚" },
};
const phases = {
  WAITING: { name: "Oyuncular bekleniyor", icon: "◷" },
  NIGHT: { name: "Gece", icon: "☾" },
  DAY: { name: "Gündüz", icon: "☀" },
  ENDED: { name: "Oyun tamamlandı", icon: "✓" },
};
const phaseControls = {
  WAITING: { action: "start-game", label: "Oyunu başlat", icon: "▶", question: "Yeni oyun başlatmak istediğine emin misin?" },
  NIGHT: { action: "end-night", label: "Geceyi bitir", icon: "☀", question: "Geceyi bitirmek istediğine emin misin?" },
  DAY: { action: "end-day", label: "Gündüzü bitir", icon: "☾", question: "Gündüzü bitirmek istediğine emin misin?" },
  ENDED: { action: "start-game", label: "Yeni oyun", icon: "↻", question: "Yeni oyun başlatmak istediğine emin misin?" },
};

function actionsFor(phase, role) {
  if (phase === "DAY") return [{ action: "vote", label: "Suçla", icon: "✓" }];
  if (phase !== "NIGHT") return [];
  if (role === "HUNTER") return [
    { action: "protect", label: "Koru", icon: "🛡" },
    { action: "hunt", label: "Avla", icon: "🏹" },
  ];
  if (role === "VAMPIRE") return [{ action: "kill", label: "Öldür", icon: "🗡" }];
  const available = [];
  if (role === "SEER") available.push({ action: "inspect", label: "Sorgula", icon: "🔮" });
  available.push({ action: "watch", label: "İzle", icon: "◉" });
  if (role === "WITCH") available.push({ action: "poison", label: "Zehirle", icon: "🧪" });
  return available;
}

function RoleBadge({ role }) {
  if (!role) return null;
  const info = roles[role] || { name: role, icon: "◈" };
  return <span className="game-role-badge" data-role={role}><span aria-hidden="true">{info.icon}</span> {info.name}</span>;
}

function PlayerTile({ player, self, selected, selectable, onSelect, onKick, reveal }) {
  const username = player.user?.username || "Oyuncu";
  const avatar = username.trim().slice(0, 1).toLocaleUpperCase("tr") || "?";
  return <article className={"game-player-tile" + (self ? " is-self" : "") + (selected ? " is-target" : "") + (!player.alive ? " is-eliminated" : "")}>
    <button type="button" className="game-player-select" aria-label={selectable ? username + " oyuncusunu seç" : username}
      aria-pressed={selectable ? selected : undefined} disabled={!selectable} onClick={onSelect}>
      <span className="game-avatar" aria-hidden="true">{!player.alive ? "†" : avatar}</span>
      <span className="game-player-copy">
        <strong title={username}>{username}</strong>
        {reveal && player.role ? <RoleBadge role={player.role} /> :
          <small>{!player.alive ? "Oyun dışı" : self ? "Sen" : player.voted ? "Oyladı" : "Oyuncu"}</small>}
      </span>
      <span className={"game-player-status" + (player.voted ? " is-voted" : "")}
        title={!player.alive ? "Oyun dışı" : player.voted ? "Oyladı" : "Oylamadı"} aria-hidden="true">
        {!player.alive ? "×" : player.voted ? "✓" : selected ? "●" : "·"}
      </span>
    </button>
    {onKick && <IconButton label={username + " oyuncusunu çıkar"} className="game-kick v-danger" onClick={onKick}>×</IconButton>}
  </article>;
}

function GameMessages({ player, room }) {
  const [tab, setTab] = useState("private");
  const sets = {
    private: { title: "Kişisel", now: player.messages || [], old: player.messagesOld || [] },
    public: { title: "Genel", now: room.messages || [], old: room.messagesOld || [] },
  };
  const active = sets[tab];
  return <section className="v-panel game-messages" aria-label="Mesajlar">
    <div className="game-message-tabs" role="tablist" aria-label="Mesajlar">
      {Object.entries(sets).map(([id, item]) => <button type="button" role="tab" key={id}
        aria-selected={tab === id} aria-controls="game-message-panel" onClick={() => setTab(id)}>
        {id === "private" ? "🔒" : "◫"} {item.title} {(item.now.length + item.old.length) > 0 && <span>{item.now.length + item.old.length}</span>}
      </button>)}
    </div>
    <div className="game-message-list" role="tabpanel" id="game-message-panel" aria-label={active.title}>
      {active.now.length === 0 && active.old.length === 0 ? <p className="v-empty">Henüz mesaj yok</p> : <>
        {active.now.slice().reverse().map((message, index) => <p key={"new-" + index}>{message}</p>)}
        {active.old.slice().reverse().map((message, index) => <p key={"old-" + index} className="game-old-message">{message}</p>)}
      </>}
    </div>
  </section>;
}

export default function GamePage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [room, setRoom] = useState(null);
  const [player, setPlayer] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [phaseBusy, setPhaseBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [showInvite, setShowInvite] = useState(false);
  const [notification, setNotification] = useState(null);
  const [timer, setTimer] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const token = localStorage.getItem("token");
  const username = localStorage.getItem("username");
  const base = process.env.REACT_APP_API_URL || "";
  const players = room?.players || [];
  const isAdmin = room?.owner?.username === username;
  const phase = room?.currentPhase;
  const actions = actionsFor(phase, player.role);
  const activeGame = phase === "DAY" || phase === "NIGHT";
  const canChoose = activeGame && player.alive && !player.voted && !actionBusy;
  const selectedTarget = players.find(item => item.id === selectedId && item.alive && item.id !== player.id);

  const showNotification = (message, type = "info") => setNotification({ message, type });
  useEffect(() => {
    if (!notification) return;
    const timeout = setTimeout(() => setNotification(null), 4000);
    return () => clearTimeout(timeout);
  }, [notification]);
  useEffect(() => {
    if (!timerActive || timer <= 0) return;
    const interval = setTimeout(() => {
      setTimer(timer - 1);
      if (timer === 1) setTimerActive(false);
    }, 1000);
    return () => clearTimeout(interval);
  }, [timer, timerActive]);
  useEffect(() => { setSelectedId(null); }, [phase]);
  useEffect(() => { if (player.voted) setSelectedId(null); }, [player.voted]);

  function startTimer(seconds = 60) {
    setTimer(seconds);
    setTimerActive(true);
    showNotification(seconds + " saniye düşünme süresi başladı.");
  }
  function stopTimer() { setTimerActive(false); setTimer(0); }
  function updateRoom(data) {
    setRoom(data);
    setPlayer(data.players?.find(item => item.user.username === username) || {});
  }

  const fetchRoom = useCallback(async () => {
    try {
      const response = await fetch(base + "/api/rooms/" + roomId, { headers: { Authorization: "Bearer " + token } });
      if (response.status === 401) { clearSession(); navigate("/", { replace: true }); return; }
      if (response.status === 403 || response.status === 404) { navigate("/lobby", { replace: true }); return; }
      if (!response.ok) throw new Error("Oda bilgisi alınamadı");
      const data = await response.json();
      setRoom(data);
      const self = data.players?.find(item => item.user.username === username);
      if (!self) navigate("/lobby", { replace: true });
      setPlayer(self || {});
      setError("");
    } catch (failure) { setError(failure.message); }
    finally { setLoading(false); }
  }, [token, roomId, base, navigate, username]);
  useEffect(() => {
    if (!token) { navigate("/", { replace: true }); return; }
    fetchRoom();
    const interval = setInterval(fetchRoom, 2000);
    return () => clearInterval(interval);
  }, [token, navigate, fetchRoom]);

  async function handleAction(action) {
    if (!canChoose || !selectedTarget) return;
    setActionBusy(true);
    try {
      const response = await fetch(base + "/api/rooms/" + roomId + "/action", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ action, targetUsername: selectedTarget.user.username }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.message || "Aksiyon başarısız oldu.");
      }
      updateRoom(await response.json());
      setSelectedId(null);
      showNotification("Aksiyon kaydedildi.", "success");
    } catch (failure) { showNotification(failure.message || "Sunucuya bağlanılamadı.", "error"); }
    finally { setActionBusy(false); }
  }

  async function handlePhase(action) {
    if (phaseBusy) return;
    setPhaseBusy(true);
    try {
      const response = await fetch(base + "/api/rooms/" + roomId + "/phase", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ phase: action }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.message || "Faz değiştirilemedi.");
      }
      const data = await response.json();
      updateRoom(data);
      setSelectedId(null);
      if (data.currentPhase === "ENDED") stopTimer();
      else if (["start-game", "end-night", "end-day"].includes(action)) startTimer(60);
    } catch (failure) { showNotification(failure.message || "Sunucuya bağlanılamadı.", "error"); }
    finally { setPhaseBusy(false); }
  }

  async function handleKickPlayer(name) {
    try {
      const response = await fetch(base + "/api/rooms/" + roomId + "/kick/" + encodeURIComponent(name), {
        method: "DELETE", headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.message || "Oyuncu çıkarılamadı.");
      }
      showNotification(name + " odadan çıkarıldı.", "success");
      fetchRoom();
    } catch (failure) { showNotification(failure.message, "error"); }
  }

  if (loading) return <VillageLoading />;
  if (!room) return <VillageFrame><p className="v-error" role="alert">{error || "Oda bulunamadı."}</p>
    <button className="v-secondary" onClick={() => navigate("/lobby")}>← Lobiye dön</button></VillageFrame>;

  const phaseInfo = phases[phase] || { name: phase, icon: "◷" };
  const phaseControl = phaseControls[phase];
  const aliveCount = players.filter(item => item.alive).length;
  const showActions = activeGame && player.alive && actions.length > 0;
  const time = String(Math.floor(timer / 60)).padStart(2, "0") + ":" + String(timer % 60).padStart(2, "0");

  return (
    <VillageFrame className={"game-view" + (showActions ? " game-has-actions" : "")} phase={phase}>
      <header className="v-header game-top">
        <IconButton label="Lobiye dön" onClick={() => navigate("/lobby")}>←</IconButton>
        <div className="v-header-text"><h1 title={room.name}>{room.name}</h1><span className="v-phase" data-phase={phase}>{phaseInfo.icon} {phaseInfo.name}</span></div>
        {timerActive && <span className={"game-timer" + (timer <= 10 ? " timer-warning" : "")} aria-label="Kalan süre">{time}</span>}
        <IconButton label="Oda davet QR kodu" onClick={() => setShowInvite(true)}>▦</IconButton>
        {player.user?.guest === true && <IconButton label="Hesap oluştur" onClick={() => navigate("/upgrade", { state: { returnRoom: roomId } })}>＋</IconButton>}
      </header>

      {isAdmin && <section className="v-panel game-admin" aria-label="Yönetici kontrolleri">
        <span className="game-admin-label" title="Yönetici kontrolleri" aria-hidden="true">♛</span>
        {phaseControl && <IconButton label={phaseControl.label} className="v-primary" disabled={phaseBusy}
          onClick={() => setConfirmation({ title: phaseControl.label, message: phaseControl.question, action: () => handlePhase(phaseControl.action) })}>{phaseControl.icon}</IconButton>}
        {phase !== "ENDED" && <IconButton label="Oyunu bitir" className="v-danger" disabled={phaseBusy}
          onClick={() => setConfirmation({ title: "Oyunu bitir", message: "Oyunu bitirmek istediğine emin misin?", action: () => handlePhase("end-game") })}>■</IconButton>}
        <span className="game-tool-divider" aria-hidden="true" />
        <IconButton label="60 saniye başlat" disabled={timerActive} onClick={() => startTimer(60)}>60″</IconButton>
        <IconButton label="30 saniye başlat" disabled={timerActive} onClick={() => startTimer(30)}>30″</IconButton>
        <IconButton label="Zamanlayıcıyı durdur" disabled={!timerActive} onClick={stopTimer}>Ⅱ</IconButton>
      </section>}
      {isAdmin && location.state?.roomKey && <p className="game-key v-muted">🔒 Oda anahtarı: <strong>{location.state.roomKey}</strong></p>}
      {error && <p className="v-error" role="alert">{error}</p>}

      {phase !== "WAITING" && player.role && <div className="v-panel game-own-role">
        <span className="v-muted">Rolün</span>
        <RoleBadge role={player.role} />
        <span className={"game-own-status" + (!player.alive ? " eliminated" : "")}>
          {!player.alive ? "Oyun dışı" : player.voted ? "✓ Oy kullandın" : activeGame ? "Hayattasın" : ""}
        </span>
      </div>}

      <section className="game-players" aria-label="Oyuncular">
        <div className="v-section-heading"><h2>Oyuncular <span className="v-muted">· {players.length}/{room.maxPlayers}</span></h2>
          {activeGame && <span className="v-muted">{aliveCount} hayatta</span>}
        </div>
        <div className="game-player-grid">
          {players.map(item => {
            const self = item.id === player.id;
            return <PlayerTile key={item.id} player={item} self={self} selected={item.id === selectedTarget?.id}
              reveal={phase !== "WAITING" && (!item.alive || self || phase === "ENDED")}
              selectable={canChoose && item.alive && !self}
              onSelect={() => setSelectedId(selectedId === item.id ? null : item.id)}
              onKick={isAdmin && !self ? () => setConfirmation({
                title: "Oyuncuyu çıkar", message: item.user.username + " adlı oyuncuyu çıkarmak istediğine emin misin?",
                action: () => handleKickPlayer(item.user.username),
              }) : undefined} />;
          })}
        </div>
      </section>

      <GameMessages player={player} room={room} />

      {showActions && <div className="game-action-dock" role="region" aria-label="Oyun aksiyonları">
        <div className="game-action-inner">
          {player.voted ? <div className="game-voted-message" role="status">✓ Aksiyonun kaydedildi</div> : <>
            <div className="game-target-label">{selectedTarget ? <><small>Hedef</small><strong>{selectedTarget.user.username}</strong></> : <strong>Oyuncu seç</strong>}</div>
            <div className="game-action-buttons">
              {actions.map(action => <button key={action.action} type="button" className="v-primary game-action-button"
                aria-label={action.label} disabled={!selectedTarget || actionBusy} onClick={() => handleAction(action.action)}>
                <span aria-hidden="true">{action.icon}</span><span>{action.label}</span>
              </button>)}
            </div>
          </>}
        </div>
      </div>}
      {notification && <div className={"game-toast " + notification.type} role={notification.type === "error" ? "alert" : "status"}>{notification.message}</div>}
      {showInvite && <RoomInviteDialog roomId={roomId} onClose={() => setShowInvite(false)} />}
      {confirmation && <VillageDialog title={confirmation.title} onClose={() => setConfirmation(null)}>
        <p>{confirmation.message}</p>
        <div className="v-dialog-actions"><button className="v-secondary" onClick={() => setConfirmation(null)}>Vazgeç</button>
          <button className="v-primary" onClick={() => { const action = confirmation.action; setConfirmation(null); action(); }}>Onayla</button>
        </div>
      </VillageDialog>}
    </VillageFrame>
  );
}
