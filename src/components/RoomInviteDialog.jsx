import React, { useEffect, useState } from "react";
import { VillageDialog, IconButton } from "./VillageUI";
import { QRCodeBox } from "./QRCode";
import { getRoomInvite } from "../api/inviteApi";

export default function RoomInviteDialog({ roomId, onClose }) {
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    getRoomInvite(roomId).then(result => {
      if (active) setInvite(result);
    }).catch(failure => {
      if (active) setError(failure.message);
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [roomId]);

  const link = invite ? window.location.origin + "/#/invite/" + invite.token : "";

  async function rotate() {
    setBusy(true);
    setError("");
    setConfirmRotate(false);
    setCopied(false);
    try { setInvite(await getRoomInvite(roomId, true)); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Bağlantıyı aşağıdaki alandan kopyalayabilirsin.");
    }
  }

  return <VillageDialog title="Odaya davet" onClose={onClose}>
    {error && <p role="alert" className="v-error">{error}</p>}
    {busy && !invite && <p role="status">Davet hazırlanıyor…</p>}
    {invite && <>
      <div className="room-invite-qr"><QRCodeBox url={link} size={210} /></div>
      <div className="room-invite-link">
        <input aria-label="Davet bağlantısı" readOnly value={link} onFocus={event => event.target.select()} />
        <IconButton label="Davet bağlantısını kopyala" onClick={copyLink} disabled={busy}>{copied ? "✓" : "⧉"}</IconButton>
        <a className="v-icon-button" href={"https://wa.me/?text=" + encodeURIComponent("Village odama katıl: " + link)}
          target="_blank" rel="noopener noreferrer" title="WhatsApp'ta paylaş" aria-label="WhatsApp'ta paylaş">↗</a>
      </div>
      {copied && <small role="status">Bağlantı kopyalandı.</small>}
      {invite.canRotate && (confirmRotate ? <div className="room-invite-rotate">
        <p>Yeni QR oluşturulduğunda eski bağlantı geçersiz olur.</p>
        <div className="v-dialog-actions">
          <button className="v-secondary" onClick={() => setConfirmRotate(false)}>Vazgeç</button>
          <button className="v-primary" onClick={rotate}>Yenile</button>
        </div>
      </div> : <button className="v-secondary room-invite-refresh" disabled={busy} onClick={() => setConfirmRotate(true)}>↻ Daveti yenile</button>)}
    </>}
  </VillageDialog>;
}
