import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { clearSession, currentSession } from "../api/authApi";

export default function PrivateRoute({ children }) {
  const token = localStorage.getItem("token");
  const [state, setState] = useState(token ? "checking" : "invalid");

  useEffect(() => {
    if (!token) return;
    let active = true;
    currentSession(token).then(() => {
      if (active) setState("valid");
    }).catch(error => {
      if (!active) return;
      if (error.status === 401 || error.status === 403) {
        clearSession();
        setState("invalid");
      } else setState("unavailable");
    });
    return () => { active = false; };
  }, [token]);

  if (!token || state === "invalid") return <Navigate to="/" replace />;
  if (state === "checking") return <p role="status">Oturum kontrol ediliyor…</p>;
  if (state === "unavailable") return <p role="alert">Sunucuya ulaşılamadı. <button onClick={() => window.location.reload()}>Tekrar dene</button></p>;
  return children;
}
