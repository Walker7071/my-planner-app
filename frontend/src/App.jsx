import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import TasksPage from './pages/TasksPage';
import DashboardPage from './pages/DashboardPage';
import KanbanPage from './pages/KanbanPage';
import CalendarPage from './pages/CalendarPage';
import PomodoroPage from './pages/PomodoroPage';
import AuthPage from './pages/AuthPage'; // <--- NOWY IMPORT
import './App.css';
import { fetchWithAuth } from './api';

function App() {
  const { t, i18n } = useTranslation();
  const [toast, setToast] = useState(null);

  // --- STAN AUTORYZACJI ---
  // Przy starcie aplikacji sprawdzamy, czy w pamięci przeglądarki jest już zapisany token
  const [token, setToken] = useState(localStorage.getItem('jwtToken') || null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => { setToast(null); }, 3000);
  };

  const toggleLanguage = () => {
    const newLang = i18n.language === 'pl' ? 'en' : 'pl';
    i18n.changeLanguage(newLang);
    showToast(newLang === 'pl' ? 'Zmieniono język na polski! 🇵🇱' : 'Language changed to English! 🇬🇧', 'info');
  };

  // --- FUNKCJE LOGOWANIA I WYLOGOWANIA ---
  const handleLoginSuccess = (newToken) => {
    localStorage.setItem('jwtToken', newToken); // Zapisujemy token w przeglądarce
    setToken(newToken); // Aktualizujemy stan, co odblokuje aplikację
  };

  const handleLogout = () => {
    localStorage.removeItem('jwtToken'); // Usuwamy token
    setToken(null); // Blokujemy aplikację
    showToast('Wylogowano pomyślnie. Do zobaczenia! 👋', 'info');
  };

  const handleExitApp = () => {
      showToast('Wyłączanie programu...', 'info');

      fetchWithAuth('/api/shutdown', { method: 'POST' })
        .then(() => {
          // Czekamy sekundę, by serwer zdążył odesłać odpowiedź, zanim się ubije
          setTimeout(() => {
            // Próbujemy zamknąć okno
            window.close();

            // Jeśli przeglądarka zablokuje zamknięcie, podmieniamy cały ekran na komunikat
            document.body.innerHTML = `
              <div style="display:flex; justify-content:center; align-items:center; height:100vh; background-color:#0f172a; color:white; font-family:sans-serif; flex-direction:column;">
                <h1>Serwer wyłączony 🔌</h1>
                <p style="opacity: 0.7;">Możesz teraz bezpiecznie zamknąć to okno klikając 'X'.</p>
              </div>
            `;
          }, 800);
        })
        .catch(() => {
          showToast('Serwer został już wyłączony lub wystąpił błąd.', 'error');
        });
    };

  // --- BLOKADA DOSTĘPU ---
  // Jeśli użytkownik nie ma tokena, widzi TYLKO ekran logowania
  if (!token) {
    return (
      <div className="app-container">
        <AuthPage onLoginSuccess={handleLoginSuccess} showToast={showToast} />
        {toast && <div className={`glass-toast ${toast.type}`}>{toast.message}</div>}
      </div>
    );
  }

  // --- GŁÓWNA APLIKACJA (Dostępna po zalogowaniu) ---
  return (
    <Router>
      <div className="app-container">

        <nav className="glass-sidebar">
          <h2>{t('menu.title')}</h2>

          <div className="nav-links">
            <NavLink to="/" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              {t('menu.dashboard')}
            </NavLink>
            <NavLink to="/tasks" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              {t('menu.tasks')}
            </NavLink>
            <NavLink to="/kanban" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              {t('menu.kanban')}
            </NavLink>
            <NavLink to="/calendar" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              {t('menu.calendar')}
            </NavLink>
            <NavLink to="/pomodoro" className={({isActive}) => isActive ? "nav-item active" : "nav-item"}>
              {t('menu.pomodoro')}
            </NavLink>
          </div>

          <div className="theme-selector">
            <p>{t('menu.theme')}</p>
            <div className="theme-buttons">
              <button onClick={() => { document.body.className = ''; showToast('Motyw domyślny 🌌', 'info'); }} title="Domyślny" className="theme-btn default"></button>
              <button onClick={() => { document.body.className = 'theme-forest'; showToast('Motyw: Mroczny Las 🌲', 'info'); }} title="Mroczny Las" className="theme-btn forest"></button>
              <button onClick={() => { document.body.className = 'theme-cyberpunk'; showToast('Motyw: Cyberpunk ⚡', 'info'); }} title="Cyberpunk" className="theme-btn cyberpunk"></button>
              <button onClick={() => { document.body.className = 'theme-sunset'; showToast('Motyw: Złoty Zachód ☀️', 'info'); }} title="Złoty Zachód" className="theme-btn sunset"></button>
            </div>

            <button onClick={toggleLanguage} className="glass-button-small" style={{ marginTop: '20px', width: '100%', fontSize: '0.85rem' }}>
              {t('menu.langToggle')}
            </button>

            {/* --- NOWOŚĆ: Guzik wylogowywania --- */}
            <button
              onClick={handleLogout}
              className="glass-button-small"
              style={{ marginTop: '10px', width: '100%', fontSize: '0.85rem', borderColor: 'rgba(239, 68, 68, 0.4)', color: '#ef4444' }}
            >
              Wyloguj się
            </button>
            <button
              onClick={handleExitApp}
              className="glass-button-small"
              style={{ marginTop: '10px', width: '100%', fontSize: '0.85rem', backgroundColor: 'rgba(239, 68, 68, 0.2)', borderColor: '#ef4444', color: '#ef4444' }}
            >
              Wyłącz program
            </button>
          </div>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/tasks" element={<TasksPage showToast={showToast} />} />
            <Route path="/kanban" element={<KanbanPage showToast={showToast} />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/pomodoro" element={<PomodoroPage showToast={showToast} />} />
          </Routes>
        </main>

        {toast && (
          <div className={`glass-toast ${toast.type}`}>
            {toast.message}
          </div>
        )}

      </div>
    </Router>
  );
}

export default App;