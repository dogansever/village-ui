import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import InvitePage from "./InvitePage";
import RoomInviteDialog from "../components/RoomInviteDialog";

jest.mock("../components/QRCode", () => ({
  QRCodeBox: ({ url }) => <div aria-label="QR code">{url}</div>,
}));

const invite = "a".repeat(43);
const response = value => ({ ok: true, status: 200, json: async () => value });

function renderInvite() {
  return render(<MemoryRouter initialEntries={["/invite/" + invite]}><Routes>
    <Route path="/invite/:inviteToken" element={<InvitePage />} />
    <Route path="/game/:roomId" element={<div>Doğrudan oyun</div>} />
  </Routes></MemoryRouter>);
}

beforeEach(() => { localStorage.clear(); });
afterEach(() => { localStorage.clear(); jest.restoreAllMocks(); });

test("guest QR landing needs only a name and goes straight to the game", async () => {
  global.fetch = jest.fn().mockResolvedValueOnce(response({ roomName: "Karanlık Köy", canJoin: true }))
    .mockResolvedValueOnce(response({ roomId: "room-1", username: "Doğan", guest: true, token: "new-guest-token" }));
  renderInvite();
  expect(await screen.findByRole("heading", { name: "Karanlık Köy" })).toBeInTheDocument();
  expect(screen.queryByLabelText(/parola|anahtar/i)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Oyuncu adı"), { target: { value: "Doğan" } });
  fireEvent.click(screen.getByRole("button", { name: "Oyuna katıl" }));
  expect(await screen.findByText("Doğrudan oyun")).toBeInTheDocument();
  expect(localStorage.getItem("token")).toBe("new-guest-token");
  expect(global.fetch).toHaveBeenLastCalledWith(expect.stringContaining("/api/invites/join"), expect.objectContaining({
    body: JSON.stringify({ token: invite, username: "Doğan" }),
  }));
});

test("authenticated QR landing joins without name, key, or lobby", async () => {
  localStorage.setItem("token", "existing-token");
  global.fetch = jest.fn().mockResolvedValue(response({ roomId: "room-1", username: "Doğan", guest: false, token: null }));
  renderInvite();
  expect(await screen.findByText("Doğrudan oyun")).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/api/invites/join"), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer existing-token" }),
  }));
  expect(localStorage.getItem("token")).toBe("existing-token");
});

test("room owner can display and rotate the direct invitation QR", async () => {
  const dialog = window.HTMLDialogElement.prototype;
  dialog.showModal = function () { this.setAttribute("open", ""); };
  dialog.close = function () { this.removeAttribute("open"); };
  localStorage.setItem("token", "owner-token");
  const rotated = "b".repeat(43);
  global.fetch = jest.fn().mockResolvedValueOnce(response({ token: invite, canRotate: true }))
    .mockResolvedValueOnce(response({ token: rotated, canRotate: true }));
  render(<RoomInviteDialog roomId="room-1" onClose={() => {}} />);
  const link = await screen.findByLabelText("Davet bağlantısı");
  expect(link.value).toContain("/#/invite/" + invite);
  fireEvent.click(screen.getByRole("button", { name: /Daveti yenile/ }));
  fireEvent.click(screen.getByRole("button", { name: "Yenile", exact: true }));
  await waitFor(() => expect(link.value).toContain("/#/invite/" + rotated));
  expect(global.fetch).toHaveBeenLastCalledWith(expect.stringContaining("/invite"), expect.objectContaining({
    body: JSON.stringify({ rotate: true }),
  }));
});
