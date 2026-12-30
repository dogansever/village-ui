import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#/';
});

test('offers password login, guest play and account creation', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /Vampire Village/i })).toBeInTheDocument();
  expect(screen.getByLabelText('Kullanıcı adı')).toBeInTheDocument();
  expect(screen.getByLabelText('Parola', { exact: true })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Giriş yap', exact: true })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Misafir olarak oyna/ }));
  expect(screen.getByLabelText('Oyuncu adı')).toBeInTheDocument();
  expect(screen.queryByLabelText('Parola', { exact: true })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Girişe dön/ }));
  fireEvent.click(screen.getByRole('button', { name: /Hesap oluştur/ }));
  expect(screen.getByLabelText('Kurtarma ipucu')).toBeInTheDocument();
  expect(screen.getByLabelText('Kurtarma parolası', { exact: true })).toBeInTheDocument();
});

test('shows the saved recovery hint before asking for the recovery password', async () => {
  const previous = global.fetch;
  global.fetch = jest.fn().mockResolvedValue({
    ok: true, json: async () => ({ hint: 'İlk arabam' }),
  });
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Şifremi unuttum' }));
    fireEvent.change(screen.getByLabelText('Kullanıcı adı'), { target: { value: 'Dogan' } });
    fireEvent.click(screen.getByRole('button', { name: 'İpucunu göster' }));
    expect(await screen.findByText('İlk arabam')).toBeInTheDocument();
    expect(screen.getByLabelText('Kurtarma parolası', { exact: true })).toBeInTheDocument();
    expect(screen.getByLabelText('Yeni parola', { exact: true })).toBeInTheDocument();
  } finally { global.fetch = previous; }
});
