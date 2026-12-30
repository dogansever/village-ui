const BASE_URL = process.env.REACT_APP_API_URL || "";

export async function authRequest(path, body, token) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(BASE_URL + "/api/auth/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message || data?.error || "İşlem tamamlanamadı.");
    error.status = response.status;
    throw error;
  }
  return data;
}

export function saveSession(session) {
  if (session.token) localStorage.setItem("token", session.token);
  localStorage.setItem("username", session.username);
  localStorage.setItem("guest", String(session.guest));
  localStorage.setItem("superAdmin", String(session.superAdmin === true));
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  localStorage.removeItem("guest");
  localStorage.removeItem("superAdmin");
}

export async function currentSession(token) {
  const session = await authRequest("me", undefined, token);
  saveSession(session);
  return session;
}

export async function logoutApi() {
  const token = localStorage.getItem("token");
  if (token) await authRequest("logout", {}, token);
  clearSession();
}

export async function loginApi(username, password) {
  return (await authRequest("login", { username, password })).token;
}

export async function registerApi(username, email, password, recoveryHint, recoveryPassword) {
  return authRequest("register", { username, email, password, recoveryHint, recoveryPassword });
}
