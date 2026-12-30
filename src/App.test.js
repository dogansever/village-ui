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
  const answer = screen.getByLabelText('Kurtarma cevabı', { exact: true });
  expect(answer).toHaveAttribute('type', 'text');
  expect(answer).toHaveAttribute('autocomplete', 'off');
  expect(answer).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Parola', { exact: true }), { target: { value: 'example-password' } });
  expect(answer).toHaveValue('');
});

test('shows the saved recovery hint before asking for the recovery answer', async () => {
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
    expect(screen.getByLabelText('Kurtarma cevabı', { exact: true })).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Kurtarma cevabı', { exact: true })).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Yeni parola', { exact: true })).toBeInTheDocument();
  } finally { global.fetch = previous; }
});

test('rejects the account password as the recovery answer', () => {
  const previous = global.fetch;
  global.fetch = jest.fn();
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Hesap oluştur/ }));
    fireEvent.change(screen.getByLabelText('Kullanıcı adı'), { target: { value: 'Dogan' } });
    fireEvent.change(screen.getByLabelText('Parola', { exact: true }), { target: { value: 'same-password' } });
    fireEvent.change(screen.getByLabelText('Kurtarma ipucu'), { target: { value: 'İlk arabam' } });
    fireEvent.change(screen.getByLabelText('Kurtarma cevabı'), { target: { value: 'same-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hesap oluştur', exact: true }));
    expect(screen.getByRole('alert')).toHaveTextContent('Parola ve kurtarma cevabı farklı olmalı.');
    expect(global.fetch).not.toHaveBeenCalled();
  } finally { global.fetch = previous; }
});
