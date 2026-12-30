import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import LobbyPage from "./LobbyPage";
import CreateRoomPage from "./CreateRoomPage";
import GamePage from "./GamePage";

const owner = { id: "u1", username: "Dogan" };
const other = { id: "u2", username: "Akın" };
const roster = [
  { id: "p1", user: owner, alive: true, role: "HUNTER", voted: false, messages: ["Rolün avcı"], messagesOld: [] },
  { id: "p2", user: other, alive: true, role: null, voted: false },
  { id: "p3", user: { id: "u3", username: "Eren" }, alive: false, role: "VAMPIRE" },
];
const room = { id: "room-1", name: "Karanlık Köy", owner, maxPlayers: 8, currentPhase: "NIGHT", players: roster, messages: ["Gece başladı"], messagesOld: [] };
const response = value => ({ ok: true, status: 200, json: async () => value });

beforeEach(() => {
  localStorage.setItem("token", "test-token");
  localStorage.setItem("username", "Dogan");
  localStorage.setItem("guest", "false");
});
afterEach(() => { jest.restoreAllMocks(); localStorage.clear(); });

test("room cards show capacity, locked join controls, and owner actions", async () => {
  const foreign = { ...room, id: "foreign", name: "Orman", locked: true, owner: other, currentPhase: "WAITING", players: [roster[1]] };
  const fetch = jest.fn().mockResolvedValue(response([room, foreign]));
  global.fetch = fetch;
  render(<MemoryRouter><LobbyPage /></MemoryRouter>);
  expect(await screen.findByRole("heading", { name: "Karanlık Köy" })).toBeInTheDocument();
  expect(screen.getAllByRole("progressbar")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Karanlık Köy odasını sil" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Orman odasını sil" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Orman odasına katıl" }));
  fireEvent.change(screen.getByLabelText("Oda anahtarı"), { target: { value: "a+b" } });
  fireEvent.click(screen.getByRole("button", { name: "Katıl", exact: true }));
  await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/join?key=a%2Bb"), expect.objectContaining({ method: "POST" })));
});

test("compact room creation keeps the chosen capacity and key", async () => {
  global.fetch = jest.fn().mockResolvedValue(response({ id: "new-room" }));
  render(<MemoryRouter initialEntries={["/create-room"]}><Routes>
    <Route path="/create-room" element={<CreateRoomPage />} />
    <Route path="/game/:roomId" element={<div>Oda açıldı</div>} />
  </Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Oda adı"), { target: { value: "Yeni köy" } });
  fireEvent.click(screen.getByRole("button", { name: "12", exact: true }));
  fireEvent.click(screen.getByRole("button", { name: "Oyuncu sayısını artır" }));
  fireEvent.change(screen.getByLabelText(/Oda anahtarı/), { target: { value: "private" } });
  fireEvent.click(screen.getByRole("button", { name: /Oda oluştur/i }));
  await screen.findByText("Oda açıldı");
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/api/rooms"), expect.objectContaining({
    body: JSON.stringify({ name: "Yeni köy", maxPlayers: 13, joinKey: "private" }),
  }));
});

test("night action uses selected player and shows the personal and public messages", async () => {
  global.fetch = jest.fn((url, options) => Promise.resolve(response(url.endsWith("/action")
    ? { ...room, players: [{ ...roster[0], voted: true }, ...roster.slice(1)] }
    : room)));
  render(<MemoryRouter initialEntries={["/game/room-1"]}><Routes>
    <Route path="/game/:roomId" element={<GamePage />} />
  </Routes></MemoryRouter>);
  await screen.findByRole("heading", { name: "Karanlık Köy" });
  expect(screen.getByRole("button", { name: "Geceyi bitir" })).toBeInTheDocument();
  const actions = screen.getByRole("region", { name: "Oyun aksiyonları" });
  expect(within(actions).getByRole("button", { name: "Koru" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Akın oyuncusunu seç" }));
  expect(within(actions).getByRole("button", { name: "Koru" })).toBeEnabled();
  fireEvent.click(within(actions).getByRole("button", { name: "Koru" }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/action"), expect.objectContaining({
    body: JSON.stringify({ action: "protect", targetUsername: "Akın" }),
  })));
  expect(await screen.findByText("Aksiyonun kaydedildi", { exact: false })).toBeInTheDocument();
  expect(screen.getByText("Rolün avcı")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: /Genel/ }));
  expect(screen.getByText("Gece başladı")).toBeInTheDocument();
});
