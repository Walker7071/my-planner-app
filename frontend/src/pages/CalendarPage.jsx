import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '../App.css';
import { fetchWithAuth } from '../api';

function CalendarPage() {
  const { t, i18n } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTasks, setSelectedTasks] = useState([]);

  useEffect(() => {
    fetchWithAuth('http://localhost:8080/api/tasks').then(res => res.json()).then(data => setTasks(data));
  }, []);

  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let firstDay = new Date(year, month, 1).getDay();
  firstDay = firstDay === 0 ? 6 : firstDay - 1;

  // Dni tygodnia brane ze słownika
  const weekDays = t('calendar.weekDays', { returnObjects: true });
  const locale = i18n.language === 'pl' ? 'pl-PL' : 'en-US';
  const monthName = currentDate.toLocaleString(locale, { month: 'long', year: 'numeric' });

  const getTasksForDay = (day) => {
    return tasks.filter(task => {
      if (!task.dueDate) return false;
      const taskDate = new Date(task.dueDate);
      return taskDate.getDate() === day && taskDate.getMonth() === month && taskDate.getFullYear() === year;
    });
  };

  const handleDayClick = (day, dayTasks) => {
    setSelectedDate(new Date(year, month, day));
    setSelectedTasks(dayTasks);
  };

  const closeModal = () => { setSelectedDate(null); setSelectedTasks([]); };

  return (
    <div className="glass-panel calendar-container">
      <div className="calendar-header">
        <button onClick={prevMonth} className="glass-button-small">◀</button>
        <h1 style={{ margin: 0, textTransform: 'capitalize' }}>🗓️ {monthName}</h1>
        <button onClick={nextMonth} className="glass-button-small">▶</button>
      </div>

      <div className="calendar-grid">
        {weekDays.map(day => <div key={day} className="calendar-weekday">{day}</div>)}
        {Array.from({ length: firstDay }).map((_, i) => <div key={`blank-${i}`} className="calendar-day empty"></div>)}

        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dayTasks = getTasksForDay(day);
          const pendingCount = dayTasks.filter(t => t.status !== 'DONE').length;
          const doneCount = dayTasks.filter(t => t.status === 'DONE').length;
          const isToday = new Date().getDate() === day && new Date().getMonth() === month && new Date().getFullYear() === year;

          return (
            <div key={day} className={`calendar-day clickable ${isToday ? 'today' : ''}`} onClick={() => handleDayClick(day, dayTasks)}>
              <span className="day-number">{day}</span>
              <div className="task-dots">
                {Array.from({ length: pendingCount }).map((_, idx) => <span key={`pending-${idx}`} className="dot dot-pending"></span>)}
                {Array.from({ length: doneCount }).map((_, idx) => <span key={`done-${idx}`} className="dot dot-done"></span>)}
              </div>
            </div>
          );
        })}
      </div>

      {selectedDate && (
        <div className="glass-modal-overlay" onClick={closeModal}>
          <div className="glass-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="close-modal-btn" onClick={closeModal}>✕</button>
            <h2 style={{ marginTop: 0, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '15px' }}>
              {t('calendar.tasksOn')} {selectedDate.toLocaleDateString(locale)}
            </h2>
            {selectedTasks.length === 0 ? (
              <p style={{ textAlign: 'center', opacity: 0.6 }}>{t('calendar.emptyDay')}</p>
            ) : (
              <div className="task-list" style={{ maxHeight: '400px' }}>
                {selectedTasks.map(task => (
                  <div key={task.id} className="task-item">
                    <div className="task-info">
                      <h3>{task.title}</h3>
                      {task.description && <p>{task.description}</p>}
                    </div>
                    <span className={`status ${task.status.toLowerCase()}`}>{task.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CalendarPage;