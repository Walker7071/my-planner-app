# My Planner

[![CI](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml)

A personal planner that keeps tasks, studies, training and body weight in one place. It runs on your own computer, opens on your phone too, needs no login, and can import workouts from Strava.

**[Download for Windows](https://github.com/Walker7071/my-planner-app/releases/latest)** · [how to install it](#install-on-windows) · [how to use it on a phone](#on-your-phone)

![The Today page: the time of day with the next events, goal rings, the day hour by hour, and tasks, training, exams, habits and weight beside it](screenshots/today.png)

| Weight | Statistics |
| :---: | :---: |
| ![Weight curve, weekly averages and the way to the goal](screenshots/weight.png) | ![A year of training and weekly charts](screenshots/stats.png) |
| **Training plan** | **Calendar** |
| ![A week of planned and finished training above the gym workouts](screenshots/training.png) | ![A week hour by hour with classes, tasks, exams and training, and the chosen day written out](screenshots/calendar.png) |
| **Gym progress** | **Running** |
| ![Workout history, estimated one-rep max, weekly volume, sets per muscle group and records](screenshots/gym.png) | ![Weekly distance, pace and best times](screenshots/running.png) |
| **Studies** | **Habits** |
| ![Timetable, grades and exams](screenshots/studies.png) | ![Habits day by day and the share of targets met](screenshots/habits.png) |
| **Workout in progress** | **Week in review** |
| ![Exercises with last time's sets, the weight for today and the rest timer](screenshots/workout.png) | ![The plan against what was done, records and the week ahead](screenshots/week.png) |
| **A run on the map** | **Level** |
| ![The route of a run on a street map, its kilometres, and charts of pace, heart rate and elevation](screenshots/run.png) | ![The level with its rank, points for every part of life, and badges](screenshots/level.png) |

The screenshots show example data.

## What it does

![The search window over the Today page: "Dentist on Friday 15:30 for 45 min !" is read as an important task on Friday at 15:30 for 45 minutes](screenshots/add.png)

- **Quick adding and search:** Ctrl+K on any page. Type `Buy groceries tomorrow 17:00`, `exam Databases 9 Jan 9:00` or `81.4 kg` and press Enter, or a few letters to find a task, a subject, a workout or a page.
- **Reminders:** Windows notifications before classes, training, exams and tasks with an hour, and the evening before an exam. They also come when the window is closed. How long before is up to you.
- **Today:** a clock with what comes next, rings that fill up with your goals, the day hour by hour, and everything else about it beside. The arrows go one day back or forward.
- **Calendar:** a week with hours or a whole month. Drag a task, a planned workout or an exam to another hour or day, or to the strip on top when the hour does not matter; pull the lower edge of a task or a workout to make it longer. The cross on an entry takes it off that day. Whatever repeats, such as a workout, a class or a daily task, changes that one time only, and every change can be undone.
- **Clashes:** when a workout meets a class or an exam, or leaves no time to get there, the calendar says so and offers the nearest free hour at a press. The Training page looks four weeks ahead.
- **Tasks:** list or board, priorities, categories, repeating tasks.
- **Studies:** timetable with odd and even weeks or imported from a CSV file, exams with a countdown, grades, averages weighted by ECTS, absences.
- **Focus and habits:** a work and break timer, habits with streaks.
- **Training:** your week of gym sessions and runs, repeated in the calendar and on Today. It ticks itself off when you save a workout or a run arrives from Strava, also a day late. Gym plans have sets, rep ranges, tempo, reps in reserve and rest; workouts are logged set by set, exercises such as the plank in seconds, and the progress view shows records, estimated one-rep max and sets per muscle group.
- **Weights and rest:** the weight for today is filled in from your last sets and the rep range of the plan: more once every set reached the top of the range, less when none reached the bottom. One press on the number of a set ticks it off as planned. After each set a timer counts the rest the plan asks for. Press the suggested weight to choose the steps in which it goes up, so that it is one your gym has. An exercise done with one arm or leg at a time, or with a dumbbell in each hand, can be marked once, and its weight counts twice in the kilograms lifted.
- **Time off:** a holiday, an illness or exam weeks. Workouts planned for those days are skipped without counting as missed, or moved to free days of the same week.
- **Running:** weekly distance, pace, best times and race predictions. A run from Strava opens with its route on a map, the pace of every kilometre or lap, and charts of pace, heart rate and elevation; point at a chart to see the place on the map.
- **Weight:** one number a day, a 7-day average that evens out daily swings, weekly changes, and the date you reach your goal at the current pace.
- **Level:** workouts, kilometres, finished tasks, habits, focus and weighings give points. They lift you from Couch Escapee to Legend at level 50 through ten ranks, with a level of its own for every part, and there are forty badges to earn, from the first five kilometres to 400 tonnes in the gym. A day of rest takes nothing away.
- **Statistics:** all of the above over 4 weeks to a year, or one week in review: the plan against what was done, the figures next to the week before, new records and what comes next.

There is a black and a white theme, and every area has its own colour, the same in the menu, the calendar and the charts. The layout grows with the window up to full screen on a large monitor, and has its own arrangement for a phone.

## Install on Windows

1. Download the zip file from the [latest release](https://github.com/Walker7071/my-planner-app/releases/latest) and unpack it wherever you like. There is nothing else to install.
2. Start `My Planner.exe` in the unpacked folder.
3. The program is not signed, so Windows may say that it protected your PC. Choose **More info → Run anyway**.

The app opens in its own window if Chrome or Edge is installed, otherwise in your default browser.

Closing the window leaves the program running in the background, so it can remind you and import workouts. Its icon beside the clock opens the window again or turns the program off. **Settings → Start with Windows** starts it quietly when you sign in.

To update, unpack the newer version and start it: it turns the older one off and takes over its data.

## On your phone

![The planner on a phone: the Today page, a workout with its sets ticked off and the rest timer running, and the training week](screenshots/phone.png)

The phone shows the same planner with the same data, as an app on the home screen. It keeps a copy, so it also works in a gym without reception or while the computer is off: you see everything, log workouts, weight, tasks and habits, and the changes go to the computer the next time you open the planner and both are online. If you changed the same thing in both places, the later change stays.

The connection goes through [Tailscale](https://tailscale.com), a private network between your own devices that is free for personal use. To set it up once:

1. Install Tailscale on the computer and on the phone, and sign in to the same account on both.
2. In the Tailscale console give the computer a neutral name under [Machines](https://login.tailscale.com/admin/machines), for example `planner`. The next step puts this name into a public list of certificates.
3. Press **Enable HTTPS** under [DNS](https://login.tailscale.com/admin/dns).
4. In the planner on the computer turn on **Settings → Phone** and scan the code with the phone.
5. Open the page in Chrome (Android) or Safari (iPhone) and press **Install**, or **Add to Home screen** in the menu of the browser.

Tailscale stays on on the phone; without it the planner works on its copy. The phone reaches only your plans and records. Backups, Strava keys and the program itself stay at the computer, which is also the one that shows the reminders.

## Strava

Create an app at [strava.com/settings/api](https://www.strava.com/settings/api) with `localhost` as the authorization callback domain, then enter its client ID and client secret in **Settings**. Strava requires a paid subscription for API access.

New activities are imported every hour while the program runs. A run you already typed in by hand is completed with the Strava data instead of being added twice. The route, the laps and the charts of a run are fetched when you open it and not stored, so they need the internet.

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
| `backups` | one copy of the database a day, made while the program runs |
| `integrations.properties` | Strava keys; not included in backups |
| `phone.properties` | the Tailscale account that is let in from the phone; only while **Settings → Phone** is on |
| `window` | settings of the app window |

The copies of the last two weeks stay, and one a month for a year. **Settings → Backups** makes one at once and can send every copy to a second folder as well, for example on another disk. **Restore** brings back any of them, or a file from another place, and first copies what you have now, so that can be undone too.

The server listens only on the computer it runs on. If you turn the phone on, Tailscale passes encrypted requests on to it, and it answers only those that come from your own Tailscale account. Nothing is stored in a cloud. Apart from that only Strava and the map below a run use the internet. The map comes from [OpenStreetMap](https://www.openstreetmap.org/copyright), which therefore learns which area you look at.

## Development

You need [Node.js](https://nodejs.org/) 22 or newer and a JDK 21.

```bash
cd backend && ./mvnw spring-boot:run     # API on http://127.0.0.1:8765
cd frontend && npm install && npm run dev # pages on http://localhost:5173
```

| Command | Where | What it does |
| :--- | :--- | :--- |
| `./mvnw test` | `backend` | tests of the API, the import and the backups; Strava and the map are replaced by a local stand-in |
| `npm test` | `frontend` | tests of the calculations |
| `npm run lint` | `frontend` | ESLint |
| `npm run build` | `frontend` | builds the pages into the backend, which then serves them itself |
| `npm run e2e` | `frontend` | tests in Chrome on invented data, against the packaged server, also as a phone that loses its connection: run `npm run build` and `./mvnw package` first |

All of these run on GitHub after every change.

To build the Windows program, run this in PowerShell from the project folder. It ends up in `dist\My Planner`.

```powershell
$env:JAVA_HOME = "C:\path\to\jdk-21"
powershell -ExecutionPolicy Bypass -File .\build-app.ps1
```

`PLANNER_PORT` changes the port, `PLANNER_DATA_DIR` the data folder and `PLANNER_TAILSCALE` the path of the Tailscale command.

The phone works on its copy first: `frontend/src/lib/phone.js` keeps and sends the changes, `frontend/sw.js` keeps the pages, and `Changes.java` on the server sees to it that nothing is stored twice and that the later change wins.

Built with React 19, Vite, React Router and TanStack Query on Spring Boot 4, Java 21 and H2.

## License

[MIT](LICENSE)
