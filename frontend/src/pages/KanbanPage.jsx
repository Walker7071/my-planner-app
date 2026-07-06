import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '../App.css';
import { fetchWithAuth } from '../api';

// --- ZMIANA: Przyjmujemy showToast w parametrach komponentu ---
function KanbanPage({ showToast }) {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [filterMode, setFilterMode] = useState('TODAY');

  const fetchTasks = () => {
    fetchWithAuth('http://localhost:8080/api/tasks').then(res => res.json()).then(data => setTasks(data));
  };

  useEffect(() => { fetchTasks(); }, []);

  const handleDragStart = (e, id) => e.dataTransfer.setData('text/plain', id);
  const handleDragOver = (e) => e.preventDefault();

  const handleDrop = (e, newStatus) => {
    const id = e.dataTransfer.getData('text/plain');
    const taskToUpdate = tasks.find(t => t.id === parseInt(id));
    if (!taskToUpdate) return;

    // Jeśli status się nie zmienił (użytkownik upuścił zadanie w tej samej kolumnie), nic nie robimy
    if (taskToUpdate.status === newStatus) return;

    fetchWithAuth(`http://localhost:8080/api/tasks/${taskToUpdate.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...taskToUpdate, status: newStatus }),
    }).then(() => {
      fetchTasks();

      // --- NOWOŚĆ: Wyświetlanie toasta zależnie od kolumny, do której wpada zadanie ---
      if (newStatus === 'TODO') {
        showToast(t('toasts.kanbanTodo'), 'info');
      } else if (newStatus === 'IN_PROGRESS') {
        showToast(t('toasts.kanbanProgress'), 'info');
      } else if (newStatus === 'DONE') {
        showToast(t('toasts.kanbanDone'), 'success');
      }
    });
  };

  const isTodayOrOverdue = (dateString, status) => {
    if (!dateString) return false;
    const taskDate = new Date(dateString); const today = new Date();
    taskDate.setHours(0, 0, 0, 0); today.setHours(0, 0, 0, 0);
    if (taskDate.getTime() === today.getTime()) return true;
    if (taskDate < today && status !== 'DONE') return true;
    return false;
  };

  const visibleTasks = filterMode === 'TODAY' ? tasks.filter(task => isTodayOrOverdue(task.dueDate, task.status)) : tasks;

  const columns = [
    { title: t('kanban.colTodo'), status: 'TODO' },
    { title: t('kanban.colInProgress'), status: 'IN_PROGRESS' },
    { title: t('kanban.colDone'), status: 'DONE' }
  ];

  return (
    <div className="glass-panel kanban-container">
      <div className="kanban-header">
        <div>
          <h1 style={{ margin: 0 }}>{t('kanban.title')}</h1>
          <p style={{ margin: '5px 0 0 0' }}>{t('kanban.subtitle')}</p>
        </div>
        <div className="glass-toggle">
          <button className={filterMode === 'TODAY' ? 'active' : ''} onClick={() => setFilterMode('TODAY')}>
            {t('kanban.btnToday')}
          </button>
          <button className={filterMode === 'ALL' ? 'active' : ''} onClick={() => setFilterMode('ALL')}>
            {t('kanban.btnAll')}
          </button>
        </div>
      </div>

      <div className="kanban-board">
        {columns.map(col => (
          <div key={col.status} className="kanban-column" onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, col.status)}>
            <h2>{col.title}</h2>
            <div className="kanban-task-list">
              {visibleTasks.filter(task => task.status === col.status).map(task => (
                <div key={task.id} className="kanban-task-card" draggable onDragStart={(e) => handleDragStart(e, task.id)}>
                  <h3>{task.title}</h3>
                  {task.description && <p>{task.description}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default KanbanPage;