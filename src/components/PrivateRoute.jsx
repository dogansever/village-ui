import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { clearSession, currentSession } from "../api/authApi";
import { VillageFrame, VillageLoading } from "./VillageUI";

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
  if (state === "checking") return <VillageLoading />;
  if (state === "unavailable") return <VillageFrame><p className="v-error" role="alert">Sunucuya ulaşılamadı.</p><button className="v-secondary" onClick={() => window.location.reload()}>Tekrar dene</button></VillageFrame>;
  return children;
}
