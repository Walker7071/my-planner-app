import { useEffect, useState, useSyncExternalStore } from 'react';
import { useQueries } from '@tanstack/react-query';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, ChartColumn, Contrast, Ellipsis, Flame, Maximize, Minimize, Plus, Search, Settings, Sun, Timer, Trophy } from 'lucide-react';
import { Button, Tile, Toast } from './components/ui';
import ErrorBoundary from './components/ErrorBoundary';
import LevelUp from './components/LevelUp';
import Palette from './components/Palette';
import PhoneBar from './components/PhoneBar';
import QuickAdd from './components/QuickAdd';
import ReminderSync from './components/ReminderSync';
import RestTimer from './components/RestTimer';
import { LISTS, listQuery } from './lib/api';
import { AWAY } from './lib/phone';
import { clock } from './lib/format';
import { FocusProvider } from './components/FocusProvider';
import { useFocusTimer } from './lib/focus';
import { MODULES } from './lib/modules';
import { setTheme, useTheme } from './lib/theme';
import { toast } from './lib/toast';
import { usePhone } from './lib/usePhone';
import TodayPage from './pages/TodayPage';
import TasksPage from './pages/TasksPage';
import CalendarPage from './pages/CalendarPage';
import FocusPage from './pages/FocusPage';
import RunPage from './pages/RunPage';
import WeightPage from './pages/WeightPage';
import HabitsPage from './pages/HabitsPage';
import LevelPage from './pages/LevelPage';
import StudyPage from './pages/StudyPage';
import StatsPage from './pages/StatsPage';
import TrainingPage from './pages/TrainingPage';
import SettingsPage from './pages/SettingsPage';

// `tab` pages are always in reach on a phone, the rest is behind "More". `words` find the page in the search.
const PAGES = [
  { path: '/', label: 'Today', icon: Sun, tone: 'yellow', words: 'day mood note goals', page: TodayPage, tab: true },
  { path: '/tasks', ...MODULES.plan, words: 'to do list board', page: TasksPage, tab: true },
  { path: '/calendar', label: 'Calendar', icon: CalendarDays, tone: 'red', words: 'week month schedule hours', page: CalendarPage },
  { path: '/study', ...MODULES.study, words: 'timetable classes subjects grades exams import csv', page: StudyPage },
  { path: '/focus', label: 'Focus', icon: Timer, tone: 'indigo', words: 'timer pomodoro', page: FocusPage },
  { path: '/habits', ...MODULES.mind, words: 'streak', page: HabitsPage },
  { path: '/training', label: 'Training', icon: Flame, tone: 'orange', words: 'gym workout plan sets records time off holiday illness', page: TrainingPage, tab: true, gap: true },
  { path: '/running', ...MODULES.run, words: 'runs activities strava pace', page: RunPage },
  { path: '/weight', ...MODULES.body, words: 'body bmi goal', page: WeightPage, tab: true },
  { path: '/level', label: 'Level', icon: Trophy, tone: 'yellow', words: 'points xp badges medals rank achievements game', page: LevelPage, gap: true },
  { path: '/stats', label: 'Statistics', icon: ChartColumn, tone: 'mint', words: 'charts year week in review', page: StatsPage },
  { path: '/settings', label: 'Settings', icon: Settings, tone: 'gray', words: 'goals theme strava backup restore reminders notifications start with windows phone android iphone tailscale', page: SettingsPage },
];

// The page has the colour of its icon, apart from these, whose icons would make dull, glaring or alarming buttons.
const ACCENTS = { '/': 'blue', '/settings': 'blue' };

const OUT_OF_REACH = {
  program: { title: 'Cannot reach the program', text: 'Start My Planner again, then reload this window.' },
  away: { title: 'Cannot reach the computer', text: 'For the first time the phone needs it: turn on Tailscale here and My Planner there. Later it works without a connection too.' },
  refused: { title: 'The computer does not let this phone in', text: 'On the computer open Settings, Phone, and turn it on. Both devices have to use the same Tailscale account.' },
};

export default function App() {
  const lists = useQueries({ queries: LISTS.map(listQuery) });
  const failed = lists.find((q) => q.isError && !q.data);

  if (failed) {
    const { title, text } = OUT_OF_REACH[failed.error.message] ?? OUT_OF_REACH.program;
    return (
      <div className="boot">
        <h1>{title}</h1>
        <p>{text}</p>
        <Button primary onClick={() => lists.forEach((q) => q.refetch())}>Try again</Button>
      </div>
    );
  }
  if (lists.some((q) => q.isPending)) return <div className="boot" aria-busy="true" />;
  return <FocusProvider><Shell /></FocusProvider>;
}

function Shell() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(null); // 'add' or 'find'
  const phone = usePhone();
  const [menuFor, setMenuFor] = useState(null); // the path on which the phone menu was opened; navigating closes it
  const menuOpen = menuFor === pathname;
  const close = () => setOpen(null);
  const current = PAGES.find((p) => p.path === pathname);

  useEffect(() => {
    document.title = current ? `${current.label} · My Planner` : 'My Planner';
    window.scrollTo(0, 0);
  }, [current]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault(); // the browser would put the cursor into its address
        if (!document.querySelector('dialog[open]')) setOpen('find');
        return;
      }
      const typing = e.target.closest?.('input, textarea, select, dialog');
      if (e.key === 'n' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setOpen('add');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="shell" data-tone={ACCENTS[pathname] ?? current?.tone}>
      <nav className={menuOpen ? 'nav open' : 'nav'} aria-label="Menu">
        <div className="brand"><img src="/favicon.svg" alt="" />My Planner</div>
        <Button primary className="nav-add" onClick={() => setOpen('add')} title="Shortcut: N key"><Plus />Add</Button>
        <div className="nav-links">
          <button type="button" className="nav-link find" onClick={() => setOpen('find')}><Tile icon={Search} tone="gray" /><span>Search</span><kbd>Ctrl K</kbd></button>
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
        {!phone && <div className="nav-live"><RestTimer /><FocusBadge /></div>}
      </nav>
      <main>
        {AWAY && <PhoneBar />}
        <ErrorBoundary key={pathname}>
          <Routes>
            {PAGES.map(({ path, page: Page }) => <Route key={path} path={path} element={<Page />} />)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <button type="button" className="fab" aria-label="Add" onClick={() => setOpen('add')}><Plus /></button>
      {open && (
        <ErrorBoundary onError={() => { toast('This window has stopped working. Try again.', { error: true }); close(); }}>
          {open === 'add' ? <QuickAdd onClose={close} /> : <Palette pages={PAGES} onClose={close} />}
        </ErrorBoundary>
      )}
      {phone && <RestTimer />}
      <ErrorBoundary onError={() => {}}><ReminderSync /></ErrorBoundary>
      <ErrorBoundary onError={() => {}}><LevelUp /></ErrorBoundary>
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
