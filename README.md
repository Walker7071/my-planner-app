# My Planner

[![CI](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml)

A personal planner that keeps tasks, studies, training and body weight in one place. It runs on your own computer, needs no account or login, and can import workouts from Strava.

![The Today page: the time of day with the next events, goal rings, a week at a glance, and tasks, studies, habits and weight for the chosen day](screenshots/today.png)

| Weight | Statistics |
| :---: | :---: |
| ![Weight curve, weekly averages and the way to the goal](screenshots/weight.png) | ![A year of training and weekly charts](screenshots/stats.png) |
| **Gym** | **Running** |
| ![Workout plans, history and progress](screenshots/gym.png) | ![Weekly distance, pace and best times](screenshots/running.png) |
| **Studies** | **Habits** |
| ![Timetable, grades and exams](screenshots/studies.png) | ![Habits day by day and the share of targets met](screenshots/habits.png) |

The screenshots show example data.

## What it does

- **Today:** a clock with what comes next, rings that fill up with your goals, the whole week on one sheet, and everything about the chosen day below it.
- **Tasks and calendar:** list or board, priorities, categories, repeating tasks.
- **Studies:** timetable with odd and even weeks or imported from a CSV file, exams with a countdown, grades, averages weighted by ECTS, absences.
- **Focus and habits:** a work and break timer, habits with streaks.
- **Gym:** workout plans, set-by-set logging with last time's weights, records, estimated one-rep max, sets per muscle group.
- **Running:** weekly distance, pace, best times and race predictions.
- **Weight:** one number a day, a 7-day average that evens out daily swings, weekly changes, and the date you reach your goal at the current pace.
- **Statistics:** all of the above over 4 weeks to a year.

There is a black and a white theme, and every area has its own colour, the same in the menu, the calendar and the charts. The layout grows with the window up to full screen on a large monitor, and also fits a phone-sized window.

## Install on Windows

You need [Node.js](https://nodejs.org/) 22 or newer and a JDK 21 to build the program. The finished program needs neither. In PowerShell, from the project folder:

```powershell
$env:JAVA_HOME = "C:\path\to\jdk-21"
powershell -ExecutionPolicy Bypass -File .\build-app.ps1
```

Then start `dist\My Planner\My Planner.exe`. The folder can be moved anywhere. The app opens in its own window if Chrome or Edge is installed, otherwise in your default browser.

Closing the window leaves the program running in the background, so it can keep importing data. To stop it, choose **Settings → Turn the program off**. When you start a newer version, it turns the older one off and takes over its data.

## Strava

Create an app at [strava.com/settings/api](https://www.strava.com/settings/api) with `localhost` as the authorization callback domain, then enter its client ID and client secret in **Settings**. Strava requires a paid subscription for API access.

New activities are imported every hour while the program runs. A run you already typed in by hand is completed with the Strava data instead of being added twice.

You can also put the keys in `integrations.properties` in the data folder (see below) and restart the program:

```properties
strava.clientId=
strava.clientSecret=
```

## Timetable from a CSV file

If your university exports the timetable as CSV, choose **Studies → Import timetable**. You see what is in the file before anything is saved, and every class lands on its own date, so odd weeks, moved days and holidays come out right. Import a newer file at any time: classes are replaced, while grades, absences and exams stay.

The first line of the file names the columns. These are read:

| Column | Contents |
| :--- | :--- |
| `nazwa_przedmiotu` | subject (required) |
| `data` | date, `2026-10-01` or `01.10.2026` (required) |
| `poczatek`, `koniec` | start and end, `9:45` (required) |
| `rodzaj_zajec` | type of class: `wykład`, `ćwiczenia laboratoryjne`, `ćwiczenia projektowe`, `lektorat` and so on |
| `prowadzacy` | lecturer |
| `budynek`, `nr_sali` | building and room |

## Your data

Everything is stored in the `.my-planner` folder in your user directory:

| File | Contents |
| :--- | :--- |
| `planner.mv.db` | the database |
| `integrations.properties` | Strava keys; not included in backups |
| `window` | settings of the app window |

To make a backup, choose **Settings → Download a backup**. To restore it, turn the program off and unpack the zip into `.my-planner`, replacing `planner.mv.db`.

The server only accepts connections from the same computer, and only the Strava import uses the internet.

## Development

```bash
cd backend && ./mvnw spring-boot:run     # API on http://127.0.0.1:8765
cd frontend && npm install && npm run dev # pages on http://localhost:5173
```

| Command | Where | What it does |
| :--- | :--- | :--- |
| `./mvnw test` | `backend` | API and import tests; Strava is replaced by a local stand-in |
| `npm test` | `frontend` | tests of the calculations |
| `npm run lint` | `frontend` | ESLint |
| `npm run build` | `frontend` | builds the pages into the backend, which then serves them itself |

`PLANNER_PORT` changes the port and `PLANNER_DATA_DIR` the data folder.

Built with React 19, Vite, React Router and TanStack Query on Spring Boot 4, Java 21 and H2.
