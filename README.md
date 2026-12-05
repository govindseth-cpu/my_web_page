# TaskPilot-AI 🤖

### AI-Powered Intelligent Task Planning System

TaskPilot-AI is an AI-powered task planning application that helps users convert their goals into structured, manageable tasks using Gemini AI.

## 🚀 Features

- **AI Goal Planning:** Convert user goals into actionable plans.
- **Task Generation:** Break goals into smaller tasks.
- **User Authentication:** Login and registration.
- **Task Dashboard:** View and manage generated tasks.
- **Progress Tracking:** Monitor task progress.
- **AI Integration:** Powered by Google Gemini.
- **Database:** Supabase for persistent data storage.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js |
| AI | Google Gemini API |
| Database | Supabase |
| Version Control | Git and GitHub |

## 📁 Project Structure

```text
TaskPilot-AI/
├── backend/
│   ├── src/
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── src/
│   └── package.json
├── database/
│   └── schema.sql
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd TaskPilot-AI
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file using the variable names from `backend/.env.example` and add your own credentials.

Start the backend:

```bash
npm run dev
```

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file using `frontend/.env.example`.

Start the frontend:

```bash
npm run dev
```

### 4. Database setup

- Create a Supabase project.
- Configure the backend environment variables.
- Run the SQL script from `database/schema.sql` in Supabase SQL Editor.

## 🧪 Tested Integrations

- Backend health endpoint.
- Supabase read-only database connection.
- Gemini AI prompt-response integration.
- User login and registration.
- AI goal planning and task generation.
- Goal and task persistence.

## 🔐 Security

- Keep `.env` files private.
- Never expose API secrets in frontend code.
- Do not commit secret keys to GitHub.

## 🎯 Project Goal

To make goal planning easier by using AI to convert complex goals into smaller, organized and actionable tasks.

## 👨‍💻 Built For

College Hackathon Project

**TaskPilot-AI — Plan Smarter. Work Better.**
