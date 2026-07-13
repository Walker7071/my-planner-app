# 🌟 Planner - Ultimate Task Management App

![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![Spring Boot](https://img.shields.io/badge/spring%20boot-%236DB33F.svg?style=for-the-badge&logo=spring&logoColor=white)
![Spring Security](https://img.shields.io/badge/Spring%20Security-6DB33F?style=for-the-badge&logo=Spring-Security&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-black?style=for-the-badge&logo=JSON%20web%20tokens)
![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white)

A modern, comprehensive, and visually stunning Task Management and Productivity application built with **React** and **Spring Boot**. Featuring a beautiful **Glassmorphism** UI, this application functions as a full SaaS product with secure JWT authentication or as a standalone desktop-like application.

---

## 📸 Screenshots

*(Replace the links below with paths to your actual screenshots)*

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
* **React 18** (Functional Components, Hooks)
* **Vite** (Next-generation frontend tooling)
* **Recharts** (Declarative charting library)
* **i18next** (Internationalization)
* **React Router** (Client-side routing)
* **CSS3** (Glassmorphism, CSS Variables, Animations)

### Backend
* **Java 17+**
* **Spring Boot 3** (Web, Data JPA, Security)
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

### Issue: Only the background loads, no windows are visible
If you haven't used the app for a few days and see only the background after launching, your authentication token has likely expired, causing a client-side interruption.

**How to fix it:**
1. While on the blank background page, press **F12** to open Developer Tools.
2. Go to the **Application** tab (you might need to click `>>` to find it).
3. On the left sidebar, expand **Local Storage** and click on `http://localhost:8080`.
4. Right-click on it and select **Clear**.
5. Refresh the page (**F5**). The login screen will appear normally!
