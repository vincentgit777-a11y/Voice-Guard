# VoiceGrade Demo Script (3 minutes)

## Pre-Demo Setup (1 minute before)

1. Open terminal and run:
   ```powershell
   .\scripts\dev.ps1
   ```
2. Wait for both servers to start (backend on port 8000, frontend on port 5173)
3. Open http://localhost:5173 in browser

---

## Demo Flow (3 minutes)

### 0:00-0:30 — Dashboard Overview
- **Show**: "Your voice, understood." welcome message
- **Point out**: Real-time backend health indicator (green = healthy)
- **Point out**: Microphone permission status
- **Point out**: Current language selector in sidebar (English/Hindi/Kannada)
- **Click**: "Live Voice" in sidebar navigation

### 0:30-1:30 — Live Voice Recording
- **Explain**: "VoiceGrade captures real audio via AudioWorklet at 48kHz, resamples to 16kHz PCM16, sends via WebSocket"
- **Click**: Large microphone button (shows pulse animation)
- **Speak**: "Hello, this is VoiceGrade. मैं हिंदी में बोल सकता हूँ। ನಾನು ಕನ್ನಡ ಮಾತನಾಡಬಲ್ಲೆನು."
- **Show**: 
  - Recording timer (mm:ss format)
  - RMS level meter with color gradient
  - Peak amplitude meter
  - Clipping indicator (if clipping)
  - Silence percentage
- **Click**: Stop button
- **Show**: Transcript appears with:
  - Provider confidence
  - VoiceGrade uncertainty score
  - Alternative transcriptions (if any)
  - Provider name

### 1:30-2:00 — Language Switching
- **Click**: "Language Lab" in sidebar
- **Show**: Three language cards with native names
- **Click**: Hindi (हिन्दी) → "Active" badge
- **Go back**: Live Voice
- **Speak in Hindi**: "नमस्ते, आप कैसे हैं?"
- **Show**: Real-time transcription in Hindi

### 2:00-2:30 — Confidence & History
- **Click**: "Confidence Lab"
- **Show**: 
  - Confidence distribution (High/Medium/Low)
  - Threshold slider
  - Statistics cards
- **Click**: "Conversation History"
- **Show**: 
  - Search/filter by language
  - Export JSON/TXT buttons
  - Session cards with provider badge
- **Click**: "Settings"
- **Show**: 
  - Confidence threshold slider
  - Default language selector
  - Export/Import settings

### 2:30-3:00 — Technical Highlights
- **Point out**: No fake data — "Not Configured" shows honestly
- **Mention**: 
  - ON DELETE CASCADE for database integrity
  - AudioWorklet for low-latency capture
  - Uncertainty engine separate from provider confidence
  - 29 backend tests passing
  - TypeScript strict mode, zero errors
  - Responsive design (mobile sidebar drawer)

---

## Backup Plan (if live audio fails)

1. **Pre-recorded demo**: Have a screen recording ready
2. **Explain architecture**: Show code structure in editor
3. **Run tests**: `python -m pytest -q` and `npx tsc --noEmit`

---

## Key Talking Points

| Feature | What to Emphasize |
|---------|-------------------|
| **Honest ASR** | Never fabricates transcripts; shows "Not Configured" |
| **AudioWorklet** | 48kHz → 16kHz resampling in audio thread |
| **Uncertainty Engine** | Separate from provider confidence |
| **Indian Languages** | English, Hindi, Kannada with native scripts |
| **Privacy** | Local SQLite, no cloud by default |
| **Database** | CASCADE deletes, migration-safe |
| **Testing** | 29 backend tests, TypeScript strict |

---

## Demo URLs
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000/docs (Swagger)
- Health check: http://localhost:8000/api/health
- WebSocket: ws://localhost:8000/ws/asr