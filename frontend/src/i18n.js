import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  pl: {
    translation: {
      menu: {
        title: "Planer", dashboard: "📊 Pulpit", tasks: "📝 Moje Zadania",
        kanban: "📋 Tablica Kanban", calendar: "📅 Kalendarz", pomodoro: "🍅 Skupienie",
        theme: "Wybierz motyw", langToggle: "🇬🇧 English"
      },
      dashboard: {
        morning: "Dzień dobry", evening: "Dobry wieczór",
        subtitle: "Oto Twój raport produktywności na dzisiaj.",
        today: "Na dzisiaj", pending: "Pozostało", completed: "Ukończone",
        progress: "Postęp ogólny", radar: "RADAR PRIORYTETÓW (DO ZROBIENIA)",
        high: "Wysoki", medium: "Średni", low: "Niski",
        upcoming: "Najbliższe akcje na dziś",
        emptyUpcoming: "Wszystko zrobione! Możesz iść na kawę. ☕", allDay: "Cały dzień",
        chartTitle: "Wizualizacja zadań (Dzisiaj)",
        chartTodo: "Do zrobienia",
        chartProgress: "W trakcie",
        chartDone: "Ukończone"
      },
      tasks: {
        title: "📝 Moje Zadania", inputTitle: "Tytuł zadania...", inputDesc: "Opis...",
        catWork: "💼 Praca", catSchool: "🎓 Uczelnia", catHome: "🏠 Dom", catOther: "📌 Inne",
        prioHigh: "🔥 Wysoki", prioMedium: "⚡ Średni", prioLow: "💤 Niski",
        addBtn: "Dodaj", filterLabel: "Filtruj listę:",
        filterCatAll: "Wszystkie kategorie", filterCatWork: "Tylko Praca", filterCatSchool: "Tylko Uczelnia", filterCatHome: "Tylko Dom", filterCatOther: "Tylko Inne",
        filterPrioAll: "Wszystkie priorytety", filterPrioHigh: "Tylko Wysoki 🔥", filterPrioMedium: "Tylko Średni ⚡", filterPrioLow: "Tylko Niski 💤",
        emptyList: "Brak zadań spełniających kryteria. Czas coś zaplanować!"
      },
      kanban: {
        title: "📋 Tablica Kanban", subtitle: "Zarządzaj swoim przepływem pracy.",
        btnToday: "Dzisiaj", btnAll: "Wszystkie",
        colTodo: "⏳ Do zrobienia", colInProgress: "🚀 W trakcie", colDone: "✅ Ukończone"
      },
      calendar: {
        weekDays: ['Pon', 'Wto', 'Śro', 'Czw', 'Pią', 'Sob', 'Nie'],
        tasksOn: "Zadania na:", emptyDay: "Brak zadań w tym dniu. Odpoczywaj!"
      },
      pomodoro: {
        title: "🍅 Tryb Głębokiego Skupienia", subtitle: "Wybierz zadanie, wycisz telefon i zróbmy to.",
        selectPlaceholder: "-- Wybierz zadanie do pracy --",
        workMode: "Praca (25m)", breakMode: "Przerwa (5m)",
        start: "▶️ Start", pause: "⏸️ Pauza", reset: "🔄 Reset",
        alertWorkDone: "Czas minął! Pora na 5 minut przerwy. ☕",
        alertBreakDone: "Przerwa zakończona. Wracamy do pracy! 🚀"
      },
      toasts: {
        added: "Zadanie zostało dodane! 🚀",
        deleted: "Zadanie usunięte. 🗑️",
        statusDone: "Brawo! Zadanie ukończone. 🎉",
        statusTodo: "Zadanie przywrócone do zrobienia. ⏳",
        kanbanTodo: "Zadanie przeniesione do zrobienia. ⏳",
        kanbanProgress: "Zadanie w toku! Do dzieła. 🚀",
        kanbanDone: "Świetnie! Zadanie wylądowało w ukończonych. 🎉"
      }
    }
  },
  en: {
    translation: {
      menu: {
        title: "Planner", dashboard: "📊 Dashboard", tasks: "📝 My Tasks",
        kanban: "📋 Kanban Board", calendar: "📅 Calendar", pomodoro: "🍅 Focus Mode",
        theme: "Choose theme", langToggle: "🇵🇱 Polski"
      },
      dashboard: {
        morning: "Good morning", evening: "Good evening",
        subtitle: "Here is your productivity report for today.",
        today: "For today", pending: "Pending", completed: "Completed",
        progress: "Overall progress", radar: "PRIORITY RADAR (TO DO)",
        high: "High", medium: "Medium", low: "Low",
        upcoming: "Upcoming actions for today",
        emptyUpcoming: "All done! You can go grab a coffee. ☕", allDay: "All day",
        chartTitle: "Task Visualization (Today)",
        chartTodo: "To Do",
        chartProgress: "In Progress",
        chartDone: "Done"
      },
      tasks: {
        title: "📝 My Tasks", inputTitle: "Task title...", inputDesc: "Description...",
        catWork: "💼 Work", catSchool: "🎓 School", catHome: "🏠 Home", catOther: "📌 Other",
        prioHigh: "🔥 High", prioMedium: "⚡ Medium", prioLow: "💤 Low",
        addBtn: "Add", filterLabel: "Filter list:",
        filterCatAll: "All categories", filterCatWork: "Only Work", filterCatSchool: "Only School", filterCatHome: "Only Home", filterCatOther: "Only Other",
        filterPrioAll: "All priorities", filterPrioHigh: "Only High 🔥", filterPrioMedium: "Only Medium ⚡", filterPrioLow: "Only Low 💤",
        emptyList: "No tasks match the criteria. Time to plan something!"
      },
      kanban: {
        title: "📋 Kanban Board", subtitle: "Manage your workflow.",
        btnToday: "Today", btnAll: "All",
        colTodo: "⏳ To Do", colInProgress: "🚀 In Progress", colDone: "✅ Done"
      },
      calendar: {
        weekDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        tasksOn: "Tasks for:", emptyDay: "No tasks on this day. Take a rest!"
      },
      pomodoro: {
        title: "🍅 Deep Focus Mode", subtitle: "Select a task, mute your phone, and let's do this.",
        selectPlaceholder: "-- Select a task to work on --",
        workMode: "Work (25m)", breakMode: "Break (5m)",
        start: "▶️ Start", pause: "⏸️ Pause", reset: "🔄 Reset",
        alertWorkDone: "Time's up! Time for a 5-minute break. ☕",
        alertBreakDone: "Break is over. Back to work! 🚀"
      },
      toasts: {
        added: "Task added successfully! 🚀",
        deleted: "Task deleted. 🗑️",
        statusDone: "Great job! Task completed. 🎉",
        statusTodo: "Task moved back to To Do. ⏳",
        kanbanTodo: "Task moved back to To Do. ⏳",
        kanbanProgress: "Task is now in progress! Let's do this. 🚀",
        kanbanDone: "Awesome! Task moved to Completed. 🎉"
      }
    }
  }
};

i18n.use(initReactI18next).init({
  resources,
  lng: "pl",
  fallbackLng: "en",
  interpolation: { escapeValue: false }
});

export default i18n;