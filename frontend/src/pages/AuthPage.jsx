import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import '../App.css';

function AuthPage({ onLoginSuccess, showToast }) {
  const { t } = useTranslation();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;

    setLoading(true);
    const endpoint = isLoginMode ? '/api/auth/login' : '/api/auth/register';

    fetch(`http://localhost:8080${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
      .then(res => {
        if (!res.ok) throw new Error(isLoginMode ? 'Błędne dane logowania' : 'Użytkownik już istnieje');
        return res.json();
      })
      .then(data => {
        if (data.token) {
          // Przekazujemy token wyżej do App.jsx
          onLoginSuccess(data.token);
          showToast(isLoginMode ? 'Zalogowano pomyślnie! 👋' : 'Konto utworzone i zalogowane! 🎉', 'success');
        }
      })
      .catch(err => {
        showToast(err.message, 'error');
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="auth-container">
      <div className="glass-panel auth-card">
        <h2>{isLoginMode ? '✨ Witaj Ponownie' : '🚀 Stwórz Konto'}</h2>
        <p className="auth-subtitle">
          {isLoginMode ? 'Zaloguj się do swojego szklanego planera' : 'Dołącz do nas i zacznij planować mądrze'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <input
              type="text"
              placeholder="Nazwa użytkownika (login)..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="glass-input"
              required
            />
          </div>
          <div className="input-group">
            <input
              type="password"
              placeholder="Hasło..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="glass-input"
              required
            />
          </div>

          <button type="submit" className="glass-button auth-submit-btn" disabled={loading}>
            {loading ? '...Czekaj...' : (isLoginMode ? 'Zaloguj się' : 'Zarejestruj się')}
          </button>
        </form>

        <div className="auth-switch">
          <button onClick={() => setIsLoginMode(!isLoginMode)} className="switch-link-btn">
            {isLoginMode ? 'Nie masz konta? Zarejestruj się' : 'Masz już konto? Zaloguj się'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;