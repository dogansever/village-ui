import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the username-only Village login', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /Vampire Village/i })).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/Kullanıcı adınızı girin/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Giriş Yap/i })).toBeInTheDocument();
});
