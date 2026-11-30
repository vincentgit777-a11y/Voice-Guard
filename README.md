# VoiceGrade

VoiceGrade is a voice AI platform focused on Indian languages, including English, Hindi, and Kannada. It combines a React web interface with a FastAPI backend for voice-session workflows, conversation history, and speech recognition provider integration.

## Features

- Microphone-based voice interaction and transcription workflow
- Conversation history and session statistics
- English, Hindi, and Kannada language selection
- Confidence indicators and clarification-oriented UI
- Pluggable speech recognition provider configuration, including Vosk and AI4Bharat

> **Speech recognition status:** No provider is configured by default. The application reports this state instead of generating placeholder transcripts. Configure a supported provider to enable transcription.

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Zustand
- **Backend:** Python, FastAPI, WebSockets, SQLite

## Requirements

- Node.js and npm
- Python 3.10 or later

## Run on Windows

### Start both services

From the project root, run:

```powershell
.\scripts\dev.ps1
```

### Start services separately

Backend:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend is available at http://localhost:5173 and the backend at http://localhost:8000.

## Configuration

Copy `.env.example` to `.env` and set the options you need. The default `VOICEGRADE_ASR_PROVIDER=none` keeps speech recognition disabled. To enable a provider, configure its required model path or credentials as described by the example settings.

## Tests and build

Run backend tests from the project root:

```powershell
python -m pytest backend\tests
```

Build the frontend:

```powershell
cd frontend
npm install
npm run build
```

## Project structure

```text
backend/    FastAPI application, API routes, and database
frontend/   React application and UI components
scripts/    Windows development startup script
docs/       Technical audit and project documentation
```

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the current project status and [docs/TECHNICAL_AUDIT.md](docs/TECHNICAL_AUDIT.md) for the technical audit.
