import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next'; // <--- DODANY IMPORT
import TasksPage from './pages/TasksPage';
import DashboardPage from './pages/DashboardPage';
import KanbanPage from './pages/KanbanPage';
import CalendarPage from './pages/CalendarPage';
import PomodoroPage from './pages/PomodoroPage';
import './App.css';

function App() {
  // Wyciągamy funkcję 't' do tłumaczeń i obiekt 'i18n' do zmiany języka
  const { t, i18n } = useTranslation();

  // Funkcja przełączająca język
  const toggleLanguage = () => {
    const newLang = i18n.language === 'pl' ? 'en' : 'pl';
    i18n.changeLanguage(newLang);
  };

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
              <button onClick={() => document.body.className = ''} title="Domyślny" className="theme-btn default"></button>
              <button onClick={() => document.body.className = 'theme-forest'} title="Mroczny Las" className="theme-btn forest"></button>
              <button onClick={() => document.body.className = 'theme-cyberpunk'} title="Cyberpunk" className="theme-btn cyberpunk"></button>
              <button onClick={() => document.body.className = 'theme-sunset'} title="Złoty Zachód" className="theme-btn sunset"></button>
            </div>

            {/* --- NOWOŚĆ: Przycisk zmiany języka --- */}
            <button
              onClick={toggleLanguage}
              className="glass-button-small"
              style={{ marginTop: '20px', width: '100%', fontSize: '0.85rem' }}
            >
              {t('menu.langToggle')}
            </button>
          </div>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/kanban" element={<KanbanPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/pomodoro" element={<PomodoroPage />} />
          </Routes>
        </main>

      </div>
    </Router>
  );
}

export default App;