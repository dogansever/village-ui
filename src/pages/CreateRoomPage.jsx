import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { VillageFrame, IconButton } from "../components/VillageUI";
import "./CreateRoomPage.css";

export default function CreateRoomPage() {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const token = localStorage.getItem("token");
  const [joinKey, setJoinKey] = useState("");
  const BASE_URL = process.env.REACT_APP_API_URL;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError("");

    if (!roomName.trim()) {
      setError("Oda adı boş olamaz.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`${BASE_URL}/api/rooms`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: roomName.trim(),
          maxPlayers,
          joinKey: joinKey.trim() || null,
        }),
      });

      if (res.ok) {
        const room = await res.json();
        navigate(`/game/${room.id}`, { state: { roomKey: joinKey.trim() } });
      } else {
        const errorData = await res.json();
        setError(errorData.message || "Oda oluşturulamadı.");
      }
    } catch (err) {
      setError("Sunucuya bağlanılamadı.");
    } finally { setBusy(false); }
  };

  return (
    <VillageFrame className="create-room-view">
      <header className="v-header">
        <IconButton label="Lobiye dön" onClick={() => navigate("/lobby")}>←</IconButton>
        <div className="v-header-text"><h1>Yeni oda</h1><small>Vampire Village</small></div>
      </header>
      <form className="v-panel create-village-form" onSubmit={handleCreate}>
        <div className="v-field">
          <label htmlFor="room-name">Oda adı</label>
          <input id="room-name" value={roomName} onChange={event => setRoomName(event.target.value)} placeholder="Karanlık Köy" required />
        </div>
        <div className="v-field">
          <label htmlFor="room-capacity">Oyuncu kapasitesi</label>
          <div className="capacity-control">
            <IconButton label="Oyuncu sayısını azalt" disabled={maxPlayers <= 5} onClick={() => setMaxPlayers(count => Math.max(5, count - 1))}>−</IconButton>
            <output id="room-capacity" aria-live="polite">{maxPlayers} <small>oyuncu</small></output>
            <IconButton label="Oyuncu sayısını artır" disabled={maxPlayers >= 20} onClick={() => setMaxPlayers(count => Math.min(20, count + 1))}>＋</IconButton>
          </div>
          <div className="capacity-options">{[5, 8, 10, 12, 16, 20].map(count =>
            <button key={count} type="button" aria-pressed={maxPlayers === count} onClick={() => setMaxPlayers(count)}>{count}</button>
          )}</div>
        </div>
        <div className="v-field">
          <label htmlFor="room-key">Oda anahtarı <span className="v-muted">(isteğe bağlı)</span></label>
          <input id="room-key" value={joinKey} onChange={event => setJoinKey(event.target.value)} placeholder="Açık oda için boş bırak" autoComplete="off" />
        </div>
        {error && <p className="v-error" role="alert">{error}</p>}
        <button className="v-primary" type="submit" disabled={busy}>{busy ? "Oluşturuluyor…" : "＋ Oda oluştur"}</button>
      </form>
    </VillageFrame>
  );
}
