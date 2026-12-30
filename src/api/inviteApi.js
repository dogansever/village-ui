const BASE_URL = process.env.REACT_APP_API_URL || "";

async function request(path, body, token) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(BASE_URL + path, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const failure = new Error(data?.message || "Davet işlemi tamamlanamadı.");
    failure.status = response.status;
    throw failure;
  }
  return data;
}

export const getRoomInvite = (roomId, rotate = false) =>
  request("/api/rooms/" + encodeURIComponent(roomId) + "/invite", { rotate }, localStorage.getItem("token"));

export const getInviteInfo = token => request("/api/invites/info", { token });

export const joinInvite = (token, username, sessionToken) =>
  request("/api/invites/join", { token, username }, sessionToken);
