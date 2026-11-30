# VoiceGrade Installation Guide (Windows)

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18+ | Frontend build & dev server |
| Python | 3.10+ | Backend FastAPI server |
| Git | 2.x | Version control |

## Quick Start

```powershell
# Clone repository
git clone https://github.com/yourusername/VoiceGrade.git
cd VoiceGrade

# Start everything (Windows)
.\scripts\dev.ps1
```

This starts:
- Backend: http://localhost:8000 (FastAPI + WebSocket)
- Frontend: http://localhost:5173 (React + Vite)

---

## Manual Installation

### 1. Backend Setup

```powershell
cd backend

# Create virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Run backend
python main.py
```

**Backend runs at**: http://localhost:8000
- API docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

### 2. Frontend Setup

```powershell
cd frontend

# Install dependencies
npm install

# Run dev server
npm run dev
```

**Frontend runs at**: http://localhost:5173

---

## Configuration

### Environment Variables

Copy `.env.example` to `.env` in both frontend and backend:

```powershell
# Backend .env
VOICEGRADE_ASR_PROVIDER=none        # or "vosk" / "ai4bharat"
VOICEGRADE_VOSK_MODEL_PATH=         # Path to Vosk model directory
VOICEGRADE_AI4BHARAT_API_KEY=       # Your AI4Bharat API key
VOICEGRADE_AI4BHARAT_API_URL=       # AI4Bharat API endpoint
VOICEGRADE_DATABASE_PATH=voicegrade.db
VOICEGRADE_CORS_ORIGINS=http://localhost:5173
VOICEGRADE_ENVIRONMENT=development
VOICEGRADE_CONFIDENCE_THRESHOLD=0.7

# Frontend .env (optional)
VITE_API_URL=http://localhost:8000
```

### ASR Provider Setup

#### Vosk (Offline)
1. Download model from https://alphacephei.com/vosk/models
2. Extract to a folder (e.g., `C:\vosk-model-en-in-0.5`)
3. Set `VOICEGRADE_ASR_PROVIDER=vosk`
4. Set `VOICEGRADE_VOSK_MODEL_PATH=C:\vosk-model-en-in-0.5`

#### AI4Bharat/BHASHINI (Cloud)
1. Get API key from AI4Bharat
2. Set `VOICEGRADE_ASR_PROVIDER=ai4bharat`
3. Set `VOICEGRADE_AI4BHARAT_API_KEY=your_key`
4. Set `VOICEGRADE_AI4BHARAT_API_URL=https://api.ai4bharat.org/asr/transcribe`

---

## Building for Production

### Frontend
```powershell
cd frontend
npm run build
# Output in frontend/dist/
```

### Backend
```powershell
cd backend
# No build step - Python is interpreted
# For production, use gunicorn/uvicorn:
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

---

## Running Tests

### Backend Tests
```powershell
cd backend
python -m pytest -q
# 29 tests should pass
```

### Frontend Type Check
```powershell
cd frontend
npx tsc --noEmit
# Should show no errors
```

### Frontend Build
```powershell
cd frontend
npm run build
# Should complete without errors
```

---

## Project Structure

```
VoiceGrade/
├── backend/
│   ├── app/
│   │   ├── api/routes.py      # REST + WebSocket routes
│   │   ├── core/config.py     # Configuration
│   │   ├── database.py        # SQLite helpers
│   │   └── services/asr.py    # ASR providers + Uncertainty Engine
│   ├── tests/test_api.py      # 29 tests
│   ├── requirements.txt
│   └── main.py
├── frontend/
│   ├── src/
│   │   ├── components/        # Design system (12 components)
│   │   ├── pages/             # 8 pages
│   │   ├── stores/            # Zustand state
│   │   ├── services/          # WebSocket service
│   │   ├── types/             # TypeScript types
│   │   ├── App.tsx            # Main app
│   │   └── main.tsx           # Entry point
│   ├── package.json
│   └── tailwind.config.js
├── scripts/dev.ps1            # Windows startup script
└── docs/
    ├── DEMO_SCRIPT.md
    ├── INSTALLATION_WINDOWS.md
    └── ARCHITECTURE.md
```

---

## Common Issues

| Issue | Solution |
|-------|----------|
| `python` not found | Install Python from python.org, check "Add to PATH" |
| `npm` not found | Install Node.js from nodejs.org |
| Port 8000/5173 in use | Run `.\scripts\dev.ps1 -KillOld` |
| Backend health check fails | Check backend console for errors; ensure `.env` exists |
| Frontend shows "Not Configured" | Expected - set ASR provider in backend `.env` |
| AudioWorklet not loading | Use HTTPS or localhost; some browsers block on HTTP |
| Microphone denied | Click 🔒 in address bar → Allow microphone |

---

## Development Tips

### Hot Reload
- Frontend: Vite HMR auto-reloads on file change
- Backend: uvicorn `--reload` flag (dev only)

### Database
- SQLite file: `backend/voicegrade.db`
- Migrations run automatically on startup
- To reset: delete `voicegrade.db` and restart

### Logs
- Backend: Console output
- Frontend: Browser DevTools Console

---

## Architecture Overview

```
┌─────────────┐     WebSocket      ┌──────────────┐
│  Frontend   │◄──────────────────►│   Backend    │
│  (React)    │   PCM16 base64     │  (FastAPI)   │
└─────────────┘   + JSON protocol  └──────┬───────┘
        │                                  │
        │ AudioWorklet                     │ ASR Provider
        │ 48kHz → 16kHz                    │ (Vosk/AI4Bharat)
        ▼                                  ▼
┌─────────────┐                     ┌──────────────┐
│ Microphone  │                     │   SQLite     │
│  Capture    │                     │ Conversations│
└─────────────┘                     └──────────────┘
```

---

## Support

- Check `docs/ARCHITECTURE.md` for technical details
- Check `docs/TEST_REPORT.md` for test results
- Run `python -m pytest backend/tests -v` for verbose test output