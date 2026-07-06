import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import '../App.css';
import { fetchWithAuth } from '../api';

const getCurrentDateTimeLocal = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};

// --- ZMIANA: Przyjmujemy showToast w parametrach ---
function TasksPage({ showToast }) {
  const { t, i18n } = useTranslation();
  const [tasks, setTasks] = useState([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(getCurrentDateTimeLocal());
  const [category, setCategory] = useState('Inne');
  const [priority, setPriority] = useState('MEDIUM');

  const [filterCategory, setFilterCategory] = useState('Wszystkie');
  const [filterPriority, setFilterPriority] = useState('Wszystkie');

  useEffect(() => {
    fetchWithAuth('http://localhost:8080/api/tasks')
      .then(res => res.json())
      .then(data => setTasks(data))
      .catch(err => console.error(err));
  }, []);

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newTask = { title, description, status: "TODO", dueDate: dueDate ? dueDate : null, category, priority };

    fetchWithAuth('http://localhost:8080/api/tasks', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newTask),
    })
      .then(res => res.json())
      .then(savedTask => {
        setTasks([...tasks, savedTask]);
        setTitle(''); setDescription(''); setDueDate(getCurrentDateTimeLocal()); setCategory('Inne'); setPriority('MEDIUM');
        // --- NOWOŚĆ: Toast po dodaniu ---
        showToast(t('toasts.added'), 'success');
      });
  };

  const handleToggleStatus = (task) => {
    const newStatus = task.status === "TODO" ? "DONE" : "TODO";
    fetchWithAuth(`http://localhost:8080/api/tasks/${task.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...task, status: newStatus }),
    })
      .then(res => res.json())
      .then(updatedTask => {
        setTasks(tasks.map(t => t.id === task.id ? updatedTask : t));
        // --- NOWOŚĆ: Toast w zależności od nowego statusu ---
        if (newStatus === 'DONE') {
          showToast(t('toasts.statusDone'), 'success');
        } else {
          showToast(t('toasts.statusTodo'), 'info');
        }
      });
  };

  const handleDeleteTask = (id) => {
    fetchWithAuth(`http://localhost:8080/api/tasks/${id}`, { method: 'DELETE' })
      .then(() => {
        setTasks(tasks.filter(task => task.id !== id));
        // --- NOWOŚĆ: Toast po usunięciu ---
        showToast(t('toasts.deleted'), 'info');
      });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return null;
    const locale = i18n.language === 'pl' ? 'pl-PL' : 'en-US';
    return new Date(dateString).toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const processedTasks = [...tasks]
    .filter(task => (filterCategory === 'Wszystkie' || task.category === filterCategory) && (filterPriority === 'Wszystkie' || task.priority === filterPriority))
    .sort((a, b) => {
      if (!a.dueDate) return 1; if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });

  const priorityIcons = { HIGH: t('tasks.prioHigh'), MEDIUM: t('tasks.prioMedium'), LOW: t('tasks.prioLow') };
  const categoryNames = { "Praca": t('tasks.catWork'), "Uczelnia": t('tasks.catSchool'), "Dom": t('tasks.catHome'), "Inne": t('tasks.catOther') };

  return (
    <div className="glass-panel">
      <h1>{t('tasks.title')}</h1>

      <form className="add-task-form" onSubmit={handleAddTask} style={{ flexWrap: 'wrap' }}>
        <input type="text" placeholder={t('tasks.inputTitle')} value={title} onChange={(e) => setTitle(e.target.value)} className="glass-input" style={{ minWidth: '200px' }}/>
        <input type="text" placeholder={t('tasks.inputDesc')} value={description} onChange={(e) => setDescription(e.target.value)} className="glass-input" style={{ minWidth: '150px' }}/>
        <input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="glass-input date-input" />
        <select className="glass-input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="Praca">{t('tasks.catWork')}</option>
          <option value="Uczelnia">{t('tasks.catSchool')}</option>
          <option value="Dom">{t('tasks.catHome')}</option>
          <option value="Inne">{t('tasks.catOther')}</option>
        </select>
        <select className="glass-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="HIGH">{t('tasks.prioHigh')}</option>
          <option value="MEDIUM">{t('tasks.prioMedium')}</option>
          <option value="LOW">{t('tasks.prioLow')}</option>
        </select>
        <button type="submit" className="glass-button">{t('tasks.addBtn')}</button>
      </form>

      <div className="filters-bar">
        <span className="filters-label">{t('tasks.filterLabel')}</span>
        <select className="glass-select-small" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
          <option value="Wszystkie">{t('tasks.filterCatAll')}</option>
          <option value="Praca">{t('tasks.filterCatWork')}</option>
          <option value="Uczelnia">{t('tasks.filterCatSchool')}</option>
          <option value="Dom">{t('tasks.filterCatHome')}</option>
          <option value="Inne">{t('tasks.filterCatOther')}</option>
        </select>
        <select className="glass-select-small" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
          <option value="Wszystkie">{t('tasks.filterPrioAll')}</option>
          <option value="HIGH">{t('tasks.filterPrioHigh')}</option>
          <option value="MEDIUM">{t('tasks.filterPrioMedium')}</option>
          <option value="LOW">{t('tasks.filterPrioLow')}</option>
        </select>
      </div>

      <div className="task-list">
        {processedTasks.length === 0 ? (
          <p>{t('tasks.emptyList')}</p>
        ) : (
          processedTasks.map(task => (
            <div key={task.id} className={`task-item ${task.priority === 'HIGH' ? 'high-priority-border' : ''}`}>
              <div className="task-info">
                <div className="task-badges">
                  {task.category && <span className="badge category-badge">{categoryNames[task.category] || task.category}</span>}
                  {task.priority && <span className={`badge priority-${task.priority.toLowerCase()}`}>{priorityIcons[task.priority] || task.priority}</span>}
                </div>
                <h3>{task.title}</h3>
                <p>{task.description}</p>
                {task.dueDate && <span className="task-date">🗓️ {formatDateTime(task.dueDate)}</span>}
              </div>
              <div className="task-actions">
                {/* Kliknięcie w status zmienia stan i odpala toast */}
                <span className={`status ${task.status.toLowerCase()}`} onClick={() => handleToggleStatus(task)} title="Kliknij, aby zmienić status">{task.status}</span>
                <button className="delete-btn" onClick={() => handleDeleteTask(task.id)}>✕</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default TasksPage;