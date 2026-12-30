import React from "react";
import { QRCodeCanvas } from "qrcode.react";

export function QRCodeBox({ url, size = 120 }) {
  if (!url) return null;
  return (
    <div style={{ textAlign: "center", marginTop: 10 }}>
      <QRCodeCanvas value={url} size={size} />
    </div>
  );
}