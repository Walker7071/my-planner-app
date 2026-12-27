import { useEffect, useState, useSyncExternalStore } from 'react';
import { useQueries } from '@tanstack/react-query';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, ChartColumn, Contrast, Ellipsis, Flame, Maximize, Minimize, Plus, Settings, Sun, Timer } from 'lucide-react';
import { Button, Tile, Toast } from './components/ui';
import QuickAdd from './components/QuickAdd';
import RestTimer from './components/RestTimer';
import { LISTS, listQuery } from './lib/api';
import { clock } from './lib/format';
import { FocusProvider } from './components/FocusProvider';
import { useFocusTimer } from './lib/focus';
import { MODULES } from './lib/modules';
import { setTheme, useTheme } from './lib/theme';
import TodayPage from './pages/TodayPage';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import FocusPage from './pages/FocusPage';
import RunPage from './pages/RunPage';
import WeightPage from './pages/WeightPage';
import HabitsPage from './pages/HabitsPage';
import StudyPage from './pages/StudyPage';
import StatsPage from './pages/StatsPage';
import TrainingPage from './pages/TrainingPage';
import SettingsPage from './pages/SettingsPage';

// `tab` pages are always in reach on a phone, the rest is behind "More".
const PAGES = [
  { path: '/', label: 'Today', icon: Sun, tone: 'yellow', page: TodayPage, tab: true },
  { path: '/tasks', ...MODULES.plan, page: TasksPage, tab: true },
  { path: '/calendar', label: 'Calendar', icon: CalendarDays, tone: 'red', page: CalendarPage },
  { path: '/study', ...MODULES.study, page: StudyPage },
  { path: '/focus', label: 'Focus', icon: Timer, tone: 'indigo', page: FocusPage },
  { path: '/habits', ...MODULES.mind, page: HabitsPage },
  { path: '/training', label: 'Training', icon: Flame, tone: 'orange', page: TrainingPage, tab: true, gap: true },
  { path: '/running', ...MODULES.run, page: RunPage },
  { path: '/weight', ...MODULES.body, page: WeightPage, tab: true },
  { path: '/stats', label: 'Statistics', icon: ChartColumn, tone: 'mint', page: StatsPage, gap: true },
  { path: '/settings', label: 'Settings', icon: Settings, tone: 'gray', page: SettingsPage },
];

// The page has the colour of its icon, apart from these, whose icons would make dull, glaring or alarming buttons.
const ACCENTS = { '/': 'blue', '/settings': 'blue' };

export default function App() {
  const lists = useQueries({ queries: LISTS.map(listQuery) });
  const failed = lists.some((q) => q.isError && !q.data);

  if (failed) {
    return (
      <div className="boot">
        <h1>Cannot reach the program</h1>
        <p>Start My Planner again, then reload this window.</p>
        <Button primary onClick={() => lists.forEach((q) => q.refetch())}>Try again</Button>
      </div>
    );
  }
  if (lists.some((q) => q.isPending)) return <div className="boot" aria-busy="true" />;
  return <FocusProvider><Shell /></FocusProvider>;
}

function Shell() {
  const { pathname } = useLocation();
  const [adding, setAdding] = useState(false);
  const [menuFor, setMenuFor] = useState(null); // the path on which the phone menu was opened; navigating closes it
  const menuOpen = menuFor === pathname;
  const current = PAGES.find((p) => p.path === pathname);

  useEffect(() => {
    document.title = current ? `${current.label} · My Planner` : 'My Planner';
    window.scrollTo(0, 0);
  }, [current]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = e.target.closest?.('input, textarea, select, dialog');
      if (e.key === 'n' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setAdding(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shell" data-tone={ACCENTS[pathname] ?? current?.tone}>
      <nav className={menuOpen ? 'nav open' : 'nav'} aria-label="Menu">
        <div className="brand"><img src="/favicon.svg" alt="" />My Planner</div>
        <Button primary className="nav-add" onClick={() => setAdding(true)} title="Shortcut: N key"><Plus />Add</Button>
        <div className="nav-links">
          {PAGES.map(({ path, label, icon, tone, tab, gap }) => (
            <NavLink key={path} to={path} end className={`nav-link${tab ? ' tab' : ''}${gap ? ' gap' : ''}`}>
              <Tile icon={icon} tone={tone} /><span>{label}</span>
            </NavLink>
          ))}
          <ViewButtons />
          <button type="button" className="nav-link more" aria-expanded={menuOpen} onClick={() => setMenuFor(menuOpen ? null : pathname)}>
            <Tile icon={Ellipsis} tone="gray" /><span>More</span>
          </button>
        </div>
        <FocusBadge />
      </nav>
      <main>
        <Routes>
          {PAGES.map(({ path, page: Page }) => <Route key={path} path={path} element={<Page />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <button type="button" className="fab" aria-label="Add" onClick={() => setAdding(true)}><Plus /></button>
      {adding && <QuickAdd onClose={() => setAdding(false)} />}
      <RestTimer />
      <Toast />
    </div>
  );
}

const onFullscreen = (listener) => {
  document.addEventListener('fullscreenchange', listener);
  return () => document.removeEventListener('fullscreenchange', listener);
};

/** Black or white, and full screen. */
function ViewButtons() {
  const dark = useTheme() === 'dark';
  const full = useSyncExternalStore(onFullscreen, () => document.fullscreenElement !== null);
  return (
    <>
      <button type="button" className="nav-link gap" onClick={() => setTheme(dark ? 'light' : 'dark')}>
        <Tile icon={Contrast} tone="gray" /><span>{dark ? 'White theme' : 'Black theme'}</span>
      </button>
      <button type="button" className="nav-link wide-only" onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>
        <Tile icon={full ? Minimize : Maximize} tone="gray" /><span>{full ? 'Leave full screen' : 'Full screen'}</span>
      </button>
    </>
  );
}

/** Keeps a running focus timer in sight on every page. */
function FocusBadge() {
  const timer = useFocusTimer();
  if (!timer.running) return null;
  return (
    <NavLink to="/focus" className="focus-badge">
      <b>{clock(timer.left)}</b> {timer.mode === 'work' ? 'of focus' : 'of break'}
    </NavLink>
  );
}
