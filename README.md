<div align="center">

<img src="assets/logo.png" alt="LearnMate logo" width="120" />

# LearnMate

**Turn educational YouTube videos into structured learning notes and downloadable PDFs.**

An AI-powered Chrome Extension (Manifest V3) backed by a Spring Boot REST API.

![Java](https://img.shields.io/badge/Java-21%2B-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Chrome MV3](https://img.shields.io/badge/Chrome-Manifest_V3-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)

[Quick Start](#-quick-start) •
[Structure](#-project-structure) •
[Categories](#-learning-categories) •
[Documentation](#-documentation) •
[Scope](#-phase-1-scope)

</div>

---

> [!NOTE]
> This repository currently contains the **Phase 1 Foundation**. AI transcript analysis and note generation arrive in **Phase 2**.

## ✅ What's Included

| Component | Highlights |
| :--- | :--- |
| 🧩 **Chrome extension** | Side Panel UI, live video detection, category selection, local library (IndexedDB), PDF export foundation |
| ☕ **Backend API** | Health check, centralized error handling, CORS configuration |
| 📚 **Documentation** | Technical docs in Microsoft Word (`.docx`) format |

```mermaid
flowchart LR
    YT([YouTube video]) --> EXT[Chrome Extension<br/>Side Panel]
    EXT --> DB[(IndexedDB and<br/>chrome.storage.local)]
    EXT --> PDF[PDF export]
    EXT <-->|REST| API[Spring Boot API]
```

---

## 🚀 Quick Start

### Prerequisites

| Tool | Version | Notes |
| :--- | :--- | :--- |
| **Node.js** | 20+ | With **npm** 10+ |
| **Java JDK** | 21+ | Compiled with `--release 21`, tested on JDK 27 |
| **Google Chrome** | Any with MV3 support | To load the unpacked extension |

> [!TIP]
> You don't need Maven installed. The wrapper is bundled: `mvnw.cmd` (Windows) and `mvnw` (macOS/Linux).

### ☕ 1. Run the backend

```powershell
cd backend
.\mvnw.cmd clean test        # run tests and build
.\mvnw.cmd spring-boot:run   # start the server
```

On macOS/Linux, use `./mvnw` in place of `.\mvnw.cmd`.

<details>
<summary><b>⚙️ Optional configuration</b></summary>
<br />

If `JAVA_HOME` isn't set, point it to your JDK (Windows PowerShell):

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-27.0.1.0.3"
```

You can also copy `backend/.env.example` and export variables such as:

| Variable | Purpose |
| :--- | :--- |
| `SERVER_PORT` | Server port |
| `GEMINI_API_KEY` | Used in Phase 2 |

</details>

**Verify it's running:**

| Endpoint | URL |
| :--- | :--- |
| Custom API envelope | `GET http://localhost:8080/api/v1/health` |
| Spring Boot Actuator | `GET http://localhost:8080/actuator/health` |

### 🧩 2. Build the extension

From the repository root:

```powershell
cd extension
npm install
npm run typecheck   # type-checking
npm test            # unit tests
npm run build       # output: extension/dist/
```

<details>
<summary><b>🖥️ Preview the side panel in a browser tab</b></summary>
<br />

```powershell
npm run dev
```

Then open `http://localhost:5173/sidepanel.html`.

Chrome tab detection APIs only work when loaded as an extension.

</details>

### 🌐 3. Load it into Chrome

1. Open `chrome://extensions/`.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked**.
4. Select the **`extension/dist`** folder.
5. Pin **LearnMate** and click its icon to open the **Side Panel**.
6. Open any YouTube video and try it out.

> [!IMPORTANT]
> Select `extension/dist`, **not** the `extension` root folder.

---

## 📁 Project Structure

```text
learnmate/
├── assets/                  # Shared brand assets (logo.png)
├── backend/                 # Java / Spring Boot REST API
│   ├── .mvn/wrapper/        # Maven Wrapper configuration
│   ├── src/main/java/com/learnmate/
│   │   ├── controller/      # REST controllers (HealthController)
│   │   ├── service/         # Service layer (HealthService)
│   │   ├── dto/             # ApiResponse, ApiErrorResponse, HealthStatusResponse
│   │   ├── config/          # AppProperties, CorsConfig
│   │   ├── exception/       # GlobalExceptionHandler, LearnMateException
│   │   └── LearnMateApplication.java
│   ├── src/main/resources/  # application.yml
│   ├── src/test/java/       # Integration and MockMvc tests
│   ├── .env.example         # Environment template (never commit secrets)
│   ├── mvnw / mvnw.cmd      # Maven Wrapper scripts
│   └── pom.xml
├── extension/               # React + TypeScript + Vite + Tailwind (MV3)
│   ├── public/
│   │   ├── icons/           # 16, 32, 48, 128 px
│   │   └── manifest.json    # Chrome Manifest V3
│   ├── src/
│   │   ├── api/             # Backend HTTP client and health API
│   │   ├── background/      # MV3 service worker
│   │   ├── config/          # Vite environment config
│   │   ├── content/         # YouTube content script
│   │   ├── hooks/           # React custom hooks
│   │   ├── sidepanel/       # Side panel app and UI components
│   │   ├── storage/         # IndexedDB and chrome.storage.local
│   │   ├── types/           # Shared interfaces and categories
│   │   └── utils/           # YouTube URL helpers, jsPDF exporter
│   ├── .env.example
│   ├── package.json
│   ├── sidepanel.html
│   ├── tsconfig.json
│   └── vite.config.ts
├── documentation/           # Technical documentation (.docx)
│   ├── backend/             # 10 documents
│   └── frontend/            # 6 documents
├── .gitignore
└── README.md
```

---

## 🎓 Learning Categories

| | | |
| :--- | :--- | :--- |
| 🔢 Data Structures and Algorithms | 🧱 Low-Level Design | 🍃 Spring Boot |
| 🧠 Aptitude | 💾 DBMS | 🌐 Computer Networks |
| 💻 Operating Systems | 🏗️ System Design | ✨ Other |

---

## 📚 Documentation

All architecture and code-level docs live in [`documentation/`](documentation/).

| Area | Documents |
| :--- | :--- |
| **Backend** | `Controllers` · `Services` · `Repositories` · `DTOs` · `Entities` · `Configurations` · `Security` · `Exceptions` · `External-API-Integration` · `API-Reference` |
| **Frontend** | `Architecture` · `File-Documentation` · `React-Hooks-and-State` · `Browser-Extension-APIs` · `Libraries-and-Dependencies` · `API-Integration` |

---


The `Repositories`, `Entities`, `Security` and `External-API-Integration` documents describe the current architectural status and design contracts for upcoming phases, without inventing unimplemented code.

---

<div align="center">

**LearnMate** · Watch. Learn. Take notes.

</div>
