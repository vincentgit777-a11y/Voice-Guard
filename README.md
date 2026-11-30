# VoiceGrade — India-first Voice AI Platform

Real-time voice recognition and transcription platform designed for Indian languages and accents.

## Features

- **Multi-language Support**: English, Hindi (हिन्दी), Kannada (ಕನ್ನಡ)
- **Real-time Transcription**: WebSocket-based streaming ASR
- **Confidence Scoring**: Per-segment confidence with clarification prompts
- **Offline Capabilities**: Local processing, SQLite storage
- **Privacy First**: No external data transmission by default
- **Responsive UI**: Works on desktop, tablet, and mobile

## Architecture

```
VoiceGrade/
├── frontend/          # React + TypeScript + Vite
│   ├── src/
│   │   ├── components/    # Design system components
│   │   ├── pages/         # Page components
│   │   ├── stores/        # Zustand state management
│   │   ├── services/      # API & WebSocket services
│   │   └── types/         # TypeScript types
│   └── dist/         # Production build output
├── backend/           # FastAPI + Python
│   ├── app/
│   │   ├── api/           # REST + WebSocket routes
│   │   ├── services/      # ASR providers (Vosk, AI4Bharat, Web Speech)
│   │   └── database.py    # SQLite helpers
│   └── tests/         # Pytest test suite
├── scripts/           # Development scripts
└── docs/              # Documentation
```

## Quick Start

### Prerequisites
- Node.js 18+
- Python 3.10+
- npm or pnpm

### Development

```bash
# Start frontend (http://localhost:5173)
cd frontend
npm install
npm run dev

# Start backend (http://localhost:8000)
cd backend
pip install -r requirements.txt
python main.py

# Or use the Windows startup script
.\scripts\dev.ps1
```

### Production Build

```bash
cd frontend
npm run build
# Output in frontend/dist/
```

## ASR Providers

Configure via environment variable `VOICEGRADE_ASR_PROVIDER`:

| Provider | Description | Setup |
|----------|-------------|-------|
| `vosk` | Offline Vosk models | Download models, set `VOSK_MODEL_PATH` |
| `ai4bharat` | AI4Bharat API | Set `AI4BHARAT_API_KEY` |
| `web-speech` | Browser Speech API | No setup (Chrome/Edge only) |
| `not-configured` | Default (honest state) | Shows transparent error |

## Design System

Colors:
- Background: `#080D19`
- Sidebar: `#0B1220`
- Panels: `#111B2D`
- Borders: `#263449`
- Primary Teal: `#2DD4BF`
- Secondary Violet: `#A78BFA`
- Primary Text: `#F1F5F9`
- Muted Text: `#94A3B8`

Components: Button, Panel, MetricCard, StatusBadge, Modal, EmptyState, LoadingState, ErrorState, AppLayout, Sidebar, Header

## Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | Dashboard | Live voice, stats, recent sessions |
| `/live` | Live Voice | Full-screen recording with transcript |
| `/confidence` | Confidence Lab | Confidence analysis & settings |
| `/language` | Language Lab | Language selection & statistics |
| `/history` | Conversation History | Past sessions with search |
| `/offline` | Offline Center | Offline capabilities status |
| `/privacy` | Privacy Center | Data protection controls |
| `/settings` | Settings | App configuration |

## State Management

Using Zustand (`conversationStore.ts`):
- `turns` - Transcript segments with confidence
- `currentLanguage` - Active recognition language
- `isListening` - Recording state
- `hasPermission` - Microphone permission
- `backendHealth` - Backend connection + ASR provider
- `audioLevel` / `noiseLevel` - Real-time audio metrics
- `recentSessions` - Conversation history
- Computed: `segmentsNeedingClarification`, `avgConfidence`

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check + ASR status |
| GET | `/api/languages` | Supported languages |
| GET | `/api/conversations` | List conversations |
| POST | `/api/conversations` | Create session |
| GET | `/api/conversations/:id` | Get session |
| DELETE | `/api/conversations/:id` | Delete session |
| GET | `/api/stats` | Statistics |
| WS | `/ws/asr` | Real-time ASR WebSocket |

## WebSocket Protocol

Client → Server:
```json
{
  "type": "audio",
  "session_id": "sess_...",
  "language": "english",
  "sample_rate": 16000,
  "channels": 1,
  "audio": "base64_pcm16",
  "final": true
}
```

Server → Client:
```json
{
  "type": "result",
  "text": "hello",
  "confidence": 0.92,
  "language": "english",
  "needs_clarification": false,
  "ambiguous_phrases": [],
  "provider": "vosk"
}
```

## Testing

```bash
# Backend tests
cd backend
python -m pytest tests/ -v

# Frontend type check
cd frontend
npx tsc --noEmit

# Frontend build
npm run build
```

## Configuration

### Frontend (.env)
```
VITE_API_URL=http://localhost:8000
```

### Backend (.env)
```
VOICEGRADE_ASR_PROVIDER=vosk
VOSK_MODEL_PATH=/path/to/vosk-model
AI4BHARAT_API_KEY=your_key
DATABASE_URL=sqlite:///./voicegrade.db
```

## Project Status

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for detailed phase status.

- Phase 1: Audit & Stabilization ✅ COMPLETE
- Phase 2: Complete Frontend Repair & UI Implementation ✅ COMPLETE

## License

MIT License - see LICENSE file for details.