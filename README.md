# 🌟 Planner - Ultimate Task Management App

[![CI](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Walker7071/my-planner-app/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![Spring Boot](https://img.shields.io/badge/spring%20boot-%236DB33F.svg?style=for-the-badge&logo=spring&logoColor=white)
![Spring Security](https://img.shields.io/badge/Spring%20Security-6DB33F?style=for-the-badge&logo=Spring-Security&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens)
![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)

A modern, comprehensive, and visually stunning Task Management and Productivity application built with **React** and **Spring Boot**. Featuring a beautiful **Glassmorphism** UI, this application functions as a full SaaS product with secure JWT authentication or as a standalone desktop-like application.

---

## 📸 Screenshots

| Dashboard & Analytics | Kanban Board |
| :---: | :---: |
| ![Dashboard Screenshot](screenshots/dashboard.png) | ![Kanban Screenshot](screenshots/kanban.png) |

| JWT Authentication | Dark/Cyberpunk Themes |
| :---: | :---: |
| ![Auth Screenshot](screenshots/login.png) | ![Theme Screenshot](screenshots/theme.png) |

---

## ✨ Key Features

* **🔐 Secure Authentication:** Full user registration and login system protected by Spring Security, BCrypt password hashing, and JWT (JSON Web Tokens).
* **📊 Interactive Dashboard:** Real-time progress tracking with dynamic Donut Charts (Recharts) and priority radars.
* **📋 Kanban Board:** Drag-and-drop (or click-to-move) task management across multiple columns (To Do, In Progress, Done).
* **🍅 Pomodoro Timer:** Built-in productivity timer with customizable work/break intervals.
* **📅 Calendar View:** Keep track of your deadlines and upcoming events.
* **🎨 Dynamic Theming:** Switch between beautiful Glassmorphism themes (Default, Forest, Cyberpunk, Sunset) on the fly.
* **🌍 Internationalization (i18n):** Seamlessly toggle between English and Polish UI.
* **📦 Standalone Mode:** Capable of running as a fully self-contained desktop application with an embedded H2 database.

---

## 🛠️ Technology Stack

### Frontend
* **React 19** (Functional Components, Hooks)
* **Vite** (Next-generation frontend tooling)
* **Recharts** (Declarative charting library)
* **i18next** (Internationalization)
* **React Router** (Client-side routing)
* **CSS3** (Glassmorphism, CSS Variables, Animations)

### Backend
* **Java 21**
* **Spring Boot 4** (Web, Data JPA, Security)
* **Spring Security & JWT** (Stateless authentication)
* **H2 Database / PostgreSQL** (Data persistence)
* **Maven** (Dependency management)

---

## 🚀 How to Run (Development Mode)

If you want to run the frontend and backend separately for active development:

### 1. Backend (Spring Boot)
1. Navigate to the `backend` directory.
2. Ensure you have Java and Maven installed.
3. Run the application:
   ```bash
   mvn spring-boot:run
   ```
   *The backend will start on `http://localhost:8080`.*

### 2. Frontend (React/Vite)
1. Navigate to the `frontend` directory.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   *The frontend will be available at `http://localhost:5173`.*

---

## 💻 How to Run (Standalone "Desktop" Mode)

The application has been configured to serve the React frontend directly from the Spring Boot backend and uses an embedded H2 database, making it fully portable.

1. Build the frontend:
   ```bash
   cd frontend
   npm run build
   ```
2. Copy the contents of `frontend/dist` to `backend/src/main/resources/static`.
3. Package the Java application:
   ```bash
   cd backend
   mvn clean package
   ```
4. Run the generated `.jar` file using the provided `Start.vbs` script (Windows) or execute it directly:
   ```bash
   java -jar target/backend-0.0.1-SNAPSHOT.jar
   ```
   *Navigate to `http://localhost:8080` in your browser. The embedded database creates a local file automatically.*

---

## ⚙️ Configuration

| Variable | Description |
| :--- | :--- |
| `JWT_SECRET` | Base64 key (at least 256 bits) used to sign JWT tokens, for example generated with `openssl rand -base64 32`. **Set it for any real deployment.** If it is missing, the app generates a random key on every start, so it still works, but everyone has to log in again after a restart. |

The embedded H2 database file (`szklany_planer_db.mv.db`) is created next to the application and is listed in `.gitignore`, so user data is never committed.

---

## 🔒 API Endpoints Overview

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user | ❌ No |
| `POST` | `/api/auth/login` | Login & receive JWT | ❌ No |
| `GET` | `/api/tasks` | Get all tasks for current user | ✅ Yes (JWT) |
| `POST` | `/api/tasks` | Create a new task | ✅ Yes (JWT) |
| `PUT` | `/api/tasks/{id}` | Update an existing task | ✅ Yes (JWT) |
| `DELETE` | `/api/tasks/{id}` | Delete a task | ✅ Yes (JWT) |
| `POST` | `/api/shutdown` | Gracefully shut down the server | ✅ Yes (JWT) |

---

## 🛠️ Troubleshooting

### Only the background loads, no windows are visible
This used to happen when the saved authentication token had expired. The app now clears a rejected token automatically and shows the login screen.
If you still see only the background, clear the site data manually: press **F12**, open **Application → Local Storage → `http://localhost:8080`**, choose **Clear** and refresh the page (**F5**).
