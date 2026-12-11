import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '../App.css';
import { fetchWithAuth } from '../api';

function PomodoroPage({showToast}) {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState('WORK');

  useEffect(() => {
    fetchWithAuth('http://localhost:8080/api/tasks')
      .then(res => res.json())
      .then(data => setTasks(data.filter(task => task.status !== 'DONE')));
  }, []);

  useEffect(() => {
    let interval = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0) {
      clearInterval(interval);
      // The end of a countdown is a deliberate state transition (work <-> break), so setting state here is intended.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsActive(false);
      if (mode === 'WORK') {
        showToast(t('pomodoro.alertWorkDone'), 'success');
        setMode('BREAK'); setTimeLeft(5 * 60);
      } else {
        showToast(t('pomodoro.alertBreakDone'), 'info');
        setMode('WORK'); setTimeLeft(25 * 60);
      }
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, mode, t, showToast]);

  const toggleTimer = () => setIsActive(!isActive);
  const resetTimer = () => { setIsActive(false); setTimeLeft(mode === 'WORK' ? 25 * 60 : 5 * 60); };
  const switchMode = (newMode) => { setIsActive(false); setMode(newMode); setTimeLeft(newMode === 'WORK' ? 25 * 60 : 5 * 60); };
  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="glass-panel pomodoro-container">
      <div className="pomodoro-header">
        <h1>{t('pomodoro.title')}</h1>
        <p>{t('pomodoro.subtitle')}</p>
      </div>

      <div className="task-selector">
        <select className="glass-select" value={selectedTaskId} onChange={(e) => setSelectedTaskId(e.target.value)}>
          <option value="" disabled>{t('pomodoro.selectPlaceholder')}</option>
          {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
        </select>
      </div>

      <div className="timer-wrapper">
        <div className="mode-switches">
          <button className={`mode-btn ${mode === 'WORK' ? 'active-work' : ''}`} onClick={() => switchMode('WORK')}>{t('pomodoro.workMode')}</button>
          <button className={`mode-btn ${mode === 'BREAK' ? 'active-break' : ''}`} onClick={() => switchMode('BREAK')}>{t('pomodoro.breakMode')}</button>
        </div>
        <div className={`timer-circle ${mode.toLowerCase()} ${isActive ? 'pulsing' : ''}`}>
          {formatTime(timeLeft)}
        </div>
        <div className="timer-controls">
          <button className="glass-button play-btn" onClick={toggleTimer}>
            {isActive ? t('pomodoro.pause') : t('pomodoro.start')}
          </button>
          <button className="glass-button reset-btn" onClick={resetTimer}>
            {t('pomodoro.reset')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PomodoroPage;