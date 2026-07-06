import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
// --- NOWOŚĆ: IMPORT ELEMENTÓW WYKRESU ---
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import '../App.css';
import { fetchWithAuth } from '../api';

function DashboardPage() {
  const { t, i18n } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    fetchWithAuth('http://localhost:8080/api/tasks')
      .then(response => response.json())
      .then(data => setTasks(data))
      .catch(error => console.error(error));
    return () => clearInterval(timer);
  }, []);

  const isTodayOrOverdue = (dateString, status) => {
    if (!dateString) return false;
    const taskDate = new Date(dateString);
    const today = new Date();
    taskDate.setHours(0, 0, 0, 0); today.setHours(0, 0, 0, 0);

    if (taskDate.getTime() === today.getTime()) return true;
    if (taskDate < today && status !== 'DONE') return true;
    return false;
  };

  const todaysTasks = tasks.filter(task => isTodayOrOverdue(task.dueDate, task.status));
  const totalTasks = todaysTasks.length;
  const completedTasks = todaysTasks.filter(task => task.status === 'DONE').length;
  const pendingTasks = totalTasks - completedTasks;
  const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const pendingList = todaysTasks.filter(t => t.status !== 'DONE');
  const highCount = pendingList.filter(t => t.priority === 'HIGH').length;
  const mediumCount = pendingList.filter(t => t.priority === 'MEDIUM').length;
  const lowCount = pendingList.filter(t => t.priority === 'LOW').length;

  const upcomingTasks = [...pendingList]
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 3);

  // --- NOWOŚĆ: PRZYGOTOWANIE DANYCH DLA WYKRESU KOŁOWEGO ---
  const todoCount = todaysTasks.filter(t => t.status === 'TODO').length;
  const inProgressCount = todaysTasks.filter(t => t.status === 'IN_PROGRESS').length;
  const doneCount = todaysTasks.filter(t => t.status === 'DONE').length;

  const chartData = [
    { name: t('dashboard.chartTodo'), value: todoCount, color: '#f87171' },        // Czerwony/Koralowy
    { name: t('dashboard.chartProgress'), value: inProgressCount, color: '#fbbf24' }, // Żółty/Pomarańczowy
    { name: t('dashboard.chartDone'), value: doneCount, color: '#34d399' }         // Zielony
  ].filter(item => item.value > 0); // Wyświetlamy tylko statusy, które mają jakieś zadania

  const hour = currentTime.getHours();
  const greeting = hour < 17 ? t('dashboard.morning') : t('dashboard.evening');

  const locale = i18n.language === 'pl' ? 'pl-PL' : 'en-US';
  const timeString = currentTime.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const dateString = currentTime.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

  // Customowy styl podpowiedzi po najechaniu myszką na wykres (żeby pasował do stylu glass)
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-chart-tooltip">
          <p className="label">{`${payload[0].name} : ${payload[0].value}`}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-panel dashboard-container">
      <div className="dash-header">
        <div>
          <h1 style={{ margin: 0 }}>{greeting}! 👋</h1>
          <p style={{ margin: '5px 0 0 0', opacity: 0.8 }}>{t('dashboard.subtitle')}</p>
        </div>
        <div className="dash-clock-widget">
          <div className="dash-time">{timeString}</div>
          <div className="dash-date" style={{ textTransform: 'capitalize' }}>{dateString}</div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <h3>{t('dashboard.today')}</h3>
          <div className="stat-number">{totalTasks}</div>
        </div>
        <div className="stat-card">
          <h3>{t('dashboard.pending')}</h3>
          <div className="stat-number text-blue">{pendingTasks}</div>
        </div>
        <div className="stat-card">
          <h3>{t('dashboard.completed')}</h3>
          <div className="stat-number text-green">{completedTasks}</div>
        </div>
      </div>

      <div className="dashboard-columns">
        <div className="dash-section">
          <h3>{t('dashboard.progress')}: {progress}%</h3>
          <div className="progress-bar-bg" style={{ marginBottom: '20px' }}>
            <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
          </div>

          <h3 style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.6)', marginBottom: '10px' }}>{t('dashboard.radar')}</h3>
          <div className="priority-stats" style={{ marginBottom: '25px' }}>
            <div className="priority-box box-high">
              <span className="p-icon">🔥</span><span className="p-count">{highCount}</span><span className="p-label">{t('dashboard.high')}</span>
            </div>
            <div className="priority-box box-medium">
              <span className="p-icon">⚡</span><span className="p-count">{mediumCount}</span><span className="p-label">{t('dashboard.medium')}</span>
            </div>
            <div className="priority-box box-low">
              <span className="p-icon">💤</span><span className="p-count">{lowCount}</span><span className="p-label">{t('dashboard.low')}</span>
            </div>
          </div>

          {/* --- NOWOŚĆ: SEKCJA WYKRESU --- */}
          <h3 style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.6)', marginBottom: '10px' }}>{t('dashboard.chartTitle')}</h3>
          <div className="chart-wrapper" style={{ width: '100%', height: 200, flex: 1 }}>
            {chartData.length === 0 ? (
              <p style={{ opacity: 0.5, fontSize: '0.9rem', textAlign: 'center', marginTop: '40px' }}>Brak danych do wykresu</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}  // Donut chart effect (pierścień zamiast pełnego koła)
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} style={{ outline: 'none' }} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '0.85rem' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="dash-section">
          <h3>{t('dashboard.upcoming')}</h3>
          {upcomingTasks.length === 0 ? (
            <p style={{ opacity: 0.6, textAlign: 'center', marginTop: '30px' }}>{t('dashboard.emptyUpcoming')}</p>
          ) : (
            <div className="upcoming-list">
              {upcomingTasks.map(task => (
                <div key={task.id} className="upcoming-item">
                  <div className="up-info">
                    <h4>{task.title}</h4>
                    <span className="up-time">
                      {task.dueDate ? new Date(task.dueDate).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : t('dashboard.allDay')}
                    </span>
                  </div>
                  <span className={`badge priority-${task.priority?.toLowerCase() || 'medium'}`} style={{ fontSize: '0.6rem' }}>
                    {task.priority === 'HIGH' ? '🔥' : task.priority === 'MEDIUM' ? '⚡' : '💤'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;