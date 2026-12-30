import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { clearSession, logoutApi } from "../api/authApi";
import { QRCodeBox } from "../components/QRCode";
import { VillageFrame, VillageDialog, VillageLoading, IconButton } from "../components/VillageUI";
import "./LobbyPage.css";

const RULES = [
  {
    title: "Oyun Kuralları",
    content: `\
1. Oyun, köylüler ve vampirler arasında geçer.\n2. Her oyuncunun bir rolü vardır.\n3. Gündüzleri oyuncular tartışır ve oylama ile birini suçlar.\n4. Geceleri özel roller (vampir, kahin, cadı, avcı) aksiyon alır.\n5. Köylüler tüm vampirleri bulursa kazanır. Vampirler çoğunluk olursa kazanır.`
  },
  {
    title: "Roller",
  content: `\
Vampir: Her gece birini öldürmeye çalışır. Eğer gece avcıya saldırırsa vampir kaybeder.\nKöylü: Vampirleri bulmaya çalışır.\nKahin: Sadece bir kez, bir oyuncunun rolünü öğrenebilir.\nCadı: Sadece bir kez, bir oyuncuyu zehirleyebilir.\nAvcı: Birini koruyabilir veya avlayabilir.`
  }
];

export default function LobbyPage() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const token = localStorage.getItem("token");
  const [joinKeys, setJoinKeys] = useState({}); // roomId -> key mapping
  const [showRules, setShowRules] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [activeJoin, setActiveJoin] = useState(null);
  const [joining, setJoining] = useState(null);
  const [deleteRoom, setDeleteRoom] = useState(null);
  const username = localStorage.getItem("username");
  const superAdmin = localStorage.getItem("superAdmin") === "true";
  const BASE_URL = process.env.REACT_APP_API_URL;

  const phaseTranslations = {
    WAITING: "Bekliyor",
    NIGHT: "Gece",
    DAY: "Gündüz",
    ENDED: "Tamamlandı",
  };

  const getPhaseName = (phase) => {
    return phaseTranslations[phase] || phase || "Bilinmiyor";
  };

  const fetchRooms = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/rooms`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) { clearSession(); navigate("/", { replace: true }); return; }
      if (!res.ok) throw new Error("Oda listesi alınamadı");
      const data = await res.json();
      setRooms(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, BASE_URL, navigate]);

  useEffect(() => {
    if (!token) {
      navigate("/");
      return;
    }
    fetchRooms();
    const interval = setInterval(fetchRooms, 5000);
    return () => clearInterval(interval);
  }, [token, navigate, fetchRooms]);

  const handleDeleteRoom = async (roomId) => {
    setDeleteRoom(null);
    setError("");
    try {
      const res = await fetch(`${BASE_URL}/api/rooms/${roomId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) fetchRooms(); // odaları yeniden yükle
      else {
        const error = await res.json();
        setError(error.message || "Oda silinemedi.");
      }
    } catch (err) {
      setError("Oda silinirken hata oluştu.");
    }
  };

  const handleJoin = async (roomId) => {
    if (joining) return;
    setJoining(roomId);
    setError("");
    try {
      const key = joinKeys[roomId] || "";
      const url = `${BASE_URL}/api/rooms/${roomId}/join?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.ok) {
        navigate(`/game/${roomId}`);
      } else {
        const error = await res.json();
        setError(error.message || "Odaya katılım başarısız oldu.");
      }
    } catch (err) {
      setError("Sunucuya bağlanılamadı.");
    } finally { setJoining(null); }
  };

  const handleLogout = async () => {
    try {
      await logoutApi();
      navigate("/", { replace: true });
    } catch (failure) { setError(failure.message); }
  };

  if (loading) return <VillageLoading />;

  const phaseIcon = { WAITING: "◷", DAY: "☀", NIGHT: "☾", ENDED: "✓" };
  const isGlobalAdmin = rooms.some(room => room.players?.some(player => player.user?.username === username && player.user?.isAdmin));
  return (
    <VillageFrame className="lobby-view">
      <header className="v-header">
        <span className="v-brand-mark" aria-hidden="true"><img src={(process.env.PUBLIC_URL || "") + "/logo192.png?v=2"} alt="" /></span>
        <div className="v-header-text">
          <h1>Vampire Village</h1>
          <small>{username}</small>
        </div>
        <div className="v-header-tools">
          {superAdmin && <IconButton label="Yönetim" onClick={() => navigate("/admin")}>🛡</IconButton>}
          <IconButton label="Oyun kuralları" onClick={() => setShowRules(true)}>?</IconButton>
          <IconButton label="Giriş QR kodu" onClick={() => setShowQR(true)}>▦</IconButton>
          <IconButton label="Çıkış yap" onClick={handleLogout}>⏻</IconButton>
        </div>
      </header>

      {localStorage.getItem("guest") === "true" && <button className="lobby-upgrade v-secondary" onClick={() => navigate("/upgrade")}>
        <span>Misafir hesabı</span><strong>Hesap oluştur →</strong>
      </button>}

      <div className="v-section-heading lobby-section-heading">
        <h2>Odalar <span className="v-muted">· {rooms.length}</span></h2>
        <button className="v-primary lobby-create" onClick={() => navigate("/create-room")}>＋ Yeni oda</button>
      </div>
      {error && <p className="v-error" role="alert">{error}</p>}
      {rooms.length === 0 ? <div className="v-panel v-empty">Henüz oda yok. İlk odayı sen oluşturabilirsin.</div> :
        <div className="lobby-room-list">
          {rooms.map(room => {
            const count = room.players?.length || 0;
            const capacity = room.maxPlayers || 10;
            const member = room.players?.some(player => player.user?.username === username);
            const open = room.currentPhase === "WAITING" || room.currentPhase === "ENDED";
            const unavailable = !member && (!open || count >= capacity);
            const needsKey = room.locked && !member;
            return <article key={room.id} className="v-panel lobby-room">
              <div className="lobby-room-main">
                <div className="lobby-room-info">
                  <h3 title={room.name}>{room.locked && <span aria-label="Kilitli oda" className="lobby-lock">🔒</span>}{room.name}</h3>
                  <small className="v-muted">{room.owner?.username || "Bilinmiyor"}</small>
                </div>
                <span className="v-phase" data-phase={room.currentPhase}>{phaseIcon[room.currentPhase]} {getPhaseName(room.currentPhase)}</span>
              </div>
              <div className="lobby-room-bottom">
                <div className="lobby-occupancy" aria-label={count + " / " + capacity + " oyuncu"}>
                  <span className="lobby-capacity">{count}<small>/{capacity}</small></span>
                  <span role="progressbar" aria-label="Oda doluluğu" aria-valuemin={0} aria-valuemax={capacity} aria-valuenow={Math.min(count, capacity)}
                    className="lobby-progress"><i style={{ width: Math.min(100, count * 100 / capacity) + "%" }} /></span>
                </div>
                {(room.owner?.username === username || isGlobalAdmin) && <IconButton label={room.name + " odasını sil"} className="v-danger" onClick={() => setDeleteRoom(room)}>×</IconButton>}
                <IconButton label={member ? room.name + " odasına dön" : room.name + " odasına katıl"} className="v-primary"
                  disabled={unavailable || joining !== null}
                  onClick={() => member ? navigate("/game/" + room.id) : needsKey ? setActiveJoin(current => current === room.id ? null : room.id) : handleJoin(room.id)}>→</IconButton>
              </div>
              {activeJoin === room.id && needsKey && <form className="lobby-key-form" onSubmit={event => { event.preventDefault(); handleJoin(room.id); }}>
                <input aria-label="Oda anahtarı" autoFocus placeholder="Oda anahtarı" value={joinKeys[room.id] || ""} required
                  onChange={event => setJoinKeys(current => ({ ...current, [room.id]: event.target.value }))} />
                <button className="v-primary" disabled={joining !== null}>Katıl</button>
              </form>}
            </article>;
          })}
        </div>}

      {showQR && <VillageDialog title="Giriş QR kodu" onClose={() => setShowQR(false)}>
        <div className="lobby-qr"><QRCodeBox url={window.location.origin} /></div>
      </VillageDialog>}
      {showRules && <VillageDialog title="Oyun kuralları" onClose={() => setShowRules(false)}>
        {RULES.map(rule => <section key={rule.title} className="lobby-rule"><h3>{rule.title}</h3><p>{rule.content}</p></section>)}
      </VillageDialog>}
      {deleteRoom && <VillageDialog title="Odayı sil" onClose={() => setDeleteRoom(null)}>
        <p>{deleteRoom.name} odasını silmek istediğine emin misin?</p>
        <div className="v-dialog-actions"><button className="v-secondary" onClick={() => setDeleteRoom(null)}>Vazgeç</button>
          <button className="v-primary" onClick={() => handleDeleteRoom(deleteRoom.id)}>Sil</button></div>
      </VillageDialog>}
    </VillageFrame>
  );
}
