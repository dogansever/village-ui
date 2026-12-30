import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import AdminPage from "./AdminPage";

const overview = {
  players: [
    { id: "admin", username: "Dogan", superAdmin: true, guest: false, plays: 1, wins: 1, sessions: 1, rooms: 0 },
    { id: "player", username: "Oyuncu", superAdmin: false, guest: false, plays: 0, wins: 0, sessions: 1, rooms: 0 },
  ],
  rooms: [{ id: "room", name: "Köy", owner: "Oyuncu", phase: "DAY", players: 5, capacity: 8 }],
};
function renderAdmin() {
  return render(<MemoryRouter initialEntries={["/admin"]}><Routes>
    <Route path="/admin" element={<AdminPage />} />
    <Route path="/lobby" element={<div>Lobi</div>} />
  </Routes></MemoryRouter>);
}
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("token", "session-token");
  const dialog = window.HTMLDialogElement.prototype;
  dialog.showModal = function () { this.setAttribute("open", ""); };
  dialog.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { localStorage.clear(); jest.restoreAllMocks(); });

test("ordinary players cannot open the administration screen", async () => {
  global.fetch = jest.fn();
  renderAdmin();
  expect(await screen.findByText("Lobi")).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test("superadmin can review rooms and confirm removal of another account", async () => {
  localStorage.setItem("superAdmin", "true");
  localStorage.setItem("username", "Dogan");
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => overview })
    .mockResolvedValueOnce({ ok: true, status: 204 })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ...overview, players: [overview.players[0]] }) });
  renderAdmin();
  expect(await screen.findByText("Köy")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Oyuncular", exact: true }));
  expect(screen.queryByRole("button", { name: "Dogan hesabını sil" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Oyuncu hesabını sil" }));
  expect(screen.getByRole("dialog", { name: "Hesabı sil" })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Sil", exact: true }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Oyuncu hesabını sil" })).not.toBeInTheDocument());
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/api/admin/users/player"), expect.objectContaining({ method: "DELETE" }));
});
