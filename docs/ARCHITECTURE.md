# VoiceGrade Architecture

## Overview

VoiceGrade is an India-first Voice AI platform for real-time speech recognition with emphasis on honest ASR (no fabricated transcripts), uncertainty estimation, and Indian language support.

## System Components

```
┌─────────────────────────────────────────────────────────────────────┐
│                         VoiceGrade Architecture                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────┐     WebSocket      ┌──────────────────────────┐  │
│  │   FRONTEND   │◄──────────────────►│       BACKEND            │  │
│  │   (React)    │   PCM16 + JSON     │      (FastAPI)           │  │
│  └──────┬───────┘                    └───────────┬──────────────┘  │
│         │                                       │                  │
│    ┌────┴────┐                              ┌────┴────┐           │
│    │AudioWork│                              │ASR      │           │
│    │let Proc │                              │Providers│           │
│    └────┬────┘                              └────┬────┘           │
│         │                                        │                │
│    ┌────┴────┐                              ┌────┴────┐           │
│    │Microphone│                             │ SQLite  │           │
│    └─────────┘                             └─────────┘           │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Frontend Architecture

### Technology Stack
- **React 18** with TypeScript (strict mode)
- **Vite 5** for dev server and production build
- **Tailwind CSS 3.4** with custom design system
- **Zustand** for state management
- **WebSocket API** for real-time communication

### Design System (12 components)
| Component | Purpose |
|-----------|---------|
| `AppLayout` | Responsive layout with collapsible sidebar |
| `Sidebar` | Navigation with mobile drawer |
| `Header` | Top bar with status indicators |
| `Panel` | Content containers with header/body |
| `MetricCard` | Statistics display |
| `StatusBadge` | Status indicators (online/warning/offline) |
| `Button` | 5 variants (primary/secondary/danger/ghost/outline) |
| `Modal` | Accessible modals with focus trap |
| `Toast` | Non-blocking notifications |
| `EmptyState` | Friendly empty states |
| `LoadingState` | Spinner with overlay |
| `ErrorState` | Error display with retry |

### Pages (8)
| Page | Route | Features |
|------|-------|----------|
| Dashboard | `/` | Live voice, stats, recent sessions |
| Live Voice | `/live` | Full-screen recording, transcript |
| Confidence Lab | `/confidence` | Confidence analysis |
| Language Lab | `/language` | Language selection & stats |
| Conversation History | `/history` | Search, filter, export |
| Offline Center | `/offline` | Offline capability status |
| Privacy Center | `/privacy` | Data controls, export |
| Settings | `/settings` | Persisted preferences |

### State Management (Zustand)
```typescript
interface ConversationState {
  // Core
  turns: TranscriptTurn[];
  currentLanguage: Language;
  isListening: boolean;
  hasPermission: boolean;
  
  // Backend
  backendHealth: { status, asr_provider, asr_configured } | null;
  audioLevel: number;
  noiseLevel: number;
  
  // Computed
  segmentsNeedingClarification: number;
  avgConfidence: number | null;
}
```

### Audio Pipeline (Frontend)
```
Microphone (48kHz)
    │
    ▼
AudioWorklet (audio-processor.worklet.js)
    │
    ├── Resample 48kHz → 16kHz (linear interpolation)
    ├── Convert Float32 → PCM16 (Int16Array)
    ├── Compute metrics (RMS, peak, clipping, silence)
    │
    ▼
WebSocket Service (RealWebSocketService)
    │
    ├── Connect with timeout + reconnection
    ├── Send PCM16 base64 frames (encoding: pcm_s16le)
    └── Handle responses
```

### AudioWorklet Details
- Runs on audio rendering thread (low latency)
- Buffer size: 4096 samples
- Linear interpolation for resampling
- Outputs: audio frames + metrics via `postMessage`
- Transfers `Int16Array.buffer` (zero-copy)

## Backend Architecture

### Technology Stack
- **FastAPI** with async support
- **SQLite** with `sqlite3` (no ORM)
- **WebSocket** via `fastapi.WebSocket`
- **Pydantic v2** for validation
- **python-dotenv** for configuration

### ASR Provider Interface
```python
class ASRProvider(ABC):
    @property
    def name(self) -> str: ...
    
    @property
    def supported_languages(self) -> List[str]: ...
    
    def is_available(self) -> bool: ...
    
    async def transcribe(
        self,
        audio_pcm_float32: List[float],
        sample_rate: int,  # Must be 16000
        language: str,
    ) -> ASRResult: ...
```

### Providers
| Provider | Type | Languages | Config |
|----------|------|-----------|--------|
| `NotConfiguredASRProvider` | Honest fallback | All | None |
| `VoskASRProvider` | Offline | en, hi, kn | `VOSK_MODEL_PATH` |
| `AI4BharatASRProvider` | Cloud | en, hi, kn | API key + URL |
| `WebSpeechASRProvider` | Browser | All | Frontend only |

### Uncertainty Engine
Separates **provider confidence** from **VoiceGrade uncertainty**:

```python
@dataclass
class UncertaintyFactors:
    provider_confidence: Optional[float]
    alternative_disagreement: float
    audio_quality: float
    language_mismatch: bool
    context_ambiguity: float
    action_risk: float
```

**Needs clarification when:**
- Provider confidence < threshold (default 0.7)
- High alternative disagreement
- Poor audio quality (< 0.4)
- Language mismatch detected
- High-risk action with uncertainty

### Database Schema
```sql
-- Sessions
CREATE TABLE conversation_sessions (
    id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL,
    transcript TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    provider TEXT NOT NULL DEFAULT 'not-configured'
);

-- Turns (with CASCADE delete)
CREATE TABLE conversation_turns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT,
    speaker TEXT NOT NULL,
    text TEXT NOT NULL,
    confidence REAL,
    language TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    needs_clarification INTEGER NOT NULL DEFAULT 0,
    ambiguous_phrases TEXT,
    provider TEXT,
    FOREIGN KEY (session_id) REFERENCES conversation_sessions(id) ON DELETE CASCADE
);

-- Settings
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT
);
```

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health + ASR status |
| GET | `/api/languages` | Supported languages |
| GET | `/api/conversations` | List sessions (with turn counts) |
| GET | `/api/conversations/{id}` | Get session + turns |
| POST | `/api/conversations` | Create session |
| POST | `/api/conversations/{id}/turns` | Add turn |
| DELETE | `/api/conversations/{id}` | Delete session (CASCADE) |
| DELETE | `/api/conversations` | Clear all |
| GET | `/api/stats` | Statistics |
| WS | `/ws/asr` | Real-time ASR |

### WebSocket Protocol

**Client → Server:**
```json
{
  "type": "audio",
  "session_id": "sess_abc123",
  "language": "english",
  "sample_rate": 16000,
  "channels": 1,
  "encoding": "pcm_s16le",
  "audio": "BASE64_PCM16",
  "final": false
}
```

**Server → Client:**
```json
{
  "type": "result",
  "session_id": "sess_abc123",
  "text": "hello world",
  "confidence": 0.92,
  "language": "english",
  "needs_clarification": false,
  "ambiguous_phrases": [],
  "alternatives": [{"text": "hello world", "confidence": 0.92}],
  "provider": "vosk",
  "uncertainty_score": 0.15,
  "provider_confidence": 0.92,
  "timestamp": "2026-..."
}
```

**Error Response:**
```json
{
  "type": "error",
  "message": "Speech recognition provider not configured",
  "provider": "not-configured"
}
```

### Validation
All inputs validated via Pydantic:
- Audio: valid base64, non-empty, even bytes (PCM16), size limits
- Language: must be in `SUPPORTED_LANGUAGES`
- Sample rate: must be 16000 Hz
- Channels: must be 1 (mono)
- Encoding: `pcm_s16le` or `float32le`

### CORS Configuration
- Development: wildcard allowed
- Production: explicit origins, no wildcard with credentials
- Controlled by `VOICEGRADE_ENVIRONMENT`

## Data Flow

### Recording Session
```
1. User clicks microphone
2. Frontend: getUserMedia → AudioContext → AudioWorklet
3. AudioWorklet: 48kHz → 16kHz → PCM16 → base64
4. WebSocket: send audio frames (final=false)
5. Backend: validate → decode → ASR_PROVIDER.transcribe()
6. ASR Provider: return ASRResult
7. Backend: uncertainty engine → needs_clarification
8. WebSocket: send result (type: result)
9. Frontend: addTurn → update UI
10. User stops → final=true → save turn to DB
```

### Conversation Persistence
```
1. _ensure_session() creates session row
2. add_turn() inserts turn + updates session transcript
3. _save_turn() (WebSocket) inserts turn + updates transcript
4. DELETE session → CASCADE deletes turns
5. Clear all → DELETE sessions + turns
```

## Security

| Aspect | Implementation |
|--------|----------------|
| CORS | Production: explicit origins only |
| Input Validation | Pydantic on all endpoints |
| Error Handling | No stack traces in responses |
| Audio Limits | Size limits, format validation |
| Database | CASCADE deletes, migration-safe |
| Secrets | Environment variables only |

## Performance

| Metric | Value |
|--------|-------|
| Frontend bundle (JS) | ~200 kB gzip |
| Frontend bundle (CSS) | ~40 kB gzip |
| Backend startup | < 1s |
| WebSocket latency | ~10-50ms local |
| AudioWorklet buffer | 4096 samples @ 48kHz = 85ms |

## Deployment

### Development
```bash
# Terminal 1
cd backend && python main.py

# Terminal 2
cd frontend && npm run dev
```

### Production
```bash
# Frontend
cd frontend && npm run build
# Serve dist/ via nginx/CDN

# Backend
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

## Testing

### Backend (29 tests)
```bash
cd backend && python -m pytest -q
# All 29 pass
```

### Frontend
```bash
cd frontend
npx tsc --noEmit    # Type check
npm run build       # Production build
```

## Language Support

| Language | Code | Native | Locale | Vosk | AI4Bharat |
|----------|------|--------|--------|------|-----------|
| English | `english` | English | en-US | ✅ | ✅ |
| Hindi | `hindi` | हिन्दी | hi-IN | ✅ | ✅ |
| Kannada | `kannada` | ಕನ್ನಡ | kn-IN | ✅ | ✅ |

## Configuration Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `VOICEGRADE_ASR_PROVIDER` | `none` | `vosk`, `ai4bharat`, `none` |
| `VOICEGRADE_VOSK_MODEL_PATH` | - | Path to Vosk model dir |
| `VOICEGRADE_AI4BHARAT_API_KEY` | - | API key |
| `VOICEGRADE_AI4BHARAT_API_URL` | BHASHINI endpoint | API URL |
| `VOICEGRADE_DATABASE_PATH` | `voicegrade.db` | SQLite path |
| `VOICEGRADE_CORS_ORIGINS` | `*` | Comma-separated origins |
| `VOICEGRADE_ENVIRONMENT` | `development` | `development`/`production` |
| `VOICEGRADE_CONFIDENCE_THRESHOLD` | `0.7` | Clarification threshold |
| `VOICEGRADE_HOST` | `0.0.0.0` | Backend host |
| `VOICEGRADE_PORT` | `8000` | Backend port |