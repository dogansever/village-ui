import React, { useEffect, useRef } from "react";
import "./VillageUI.css";

export function VillageFrame({ children, className = "", phase }) {
  return <main className={"village-screen " + className} data-phase={phase}>
    <div className="village-shell">{children}</div>
  </main>;
}

export function IconButton({ label, children, className = "", ...props }) {
  return <button type="button" className={"v-icon-button " + className}
    aria-label={label} title={label} {...props}>{children}</button>;
}

export function VillageDialog({ title, children, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="v-dialog" aria-label={title}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="v-dialog-content">
      <div className="v-dialog-heading">
        <h2>{title}</h2>
        <IconButton label="Kapat" onClick={onClose}>×</IconButton>
      </div>
      {children}
    </div>
  </dialog>;
}

export function VillageLoading() {
  return <VillageFrame><div className="v-loading" role="status">🧛 Yükleniyor…</div></VillageFrame>;
}
