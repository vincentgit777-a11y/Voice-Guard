import json
import base64
import array
from datetime import datetime
import uuid

import pytest
from fastapi.testclient import TestClient
from main import app


@pytest.fixture
def client():
    return TestClient(app)


def _make_audio_message(frames=4800, language="english", sample_rate=48000):
    """Build a valid base64-encoded Float32 LE PCM audio message."""
    pcm = array.array("f", [0.0] * frames)
    return {
        "type": "audio",
        "language": language,
        "sample_rate": sample_rate,
        "channels": 1,
        "audio": base64.b64encode(pcm.tobytes()).decode("ascii"),
        "final": True,
    }


def test_health_check(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "timestamp" in data
    assert data["version"] == "0.1.0"
    assert data["database"] == "initialized"
    # No real ASR provider is configured by default: honest state.
    assert data["asr_provider"] == "not-configured"
    assert data["asr_available"] is False
    assert data["asr_configured"] is False


def test_languages(client):
    response = client.get("/api/languages")
    assert response.status_code == 200
    data = response.json()
    assert "languages" in data
    codes = [lang["code"] for lang in data["languages"]]
    assert "english" in codes
    assert "hindi" in codes
    assert "kannada" in codes


def test_conversation_crud(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "Hello, how are you?",
        "language": "english",
        "summary": "Test conversation",
    }
    session_id = session_data["id"]

    response = client.post("/api/conversations", json=session_data)
    assert response.status_code == 200
    assert response.json()["session_id"] == session_id

    # List
    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert "conversations" in data
    assert any(c["id"] == "test-session-123" for c in data["conversations"])

    # Get session with turns
    session_id = session_data["id"]

    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert "conversations" in data

    # Get session with turns
    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["session"]["id"] == session_id
    assert "turns" in data

    # Add a turn
    turn_data = {
        "speaker": "user",
        "text": "Namaste",
        "confidence": 0.91,
        "language": "hindi",
        "needs_clarification": False,
    }
    response = client.post(
        f"/api/conversations/{session_id}/turns", json=turn_data
    )
    assert response.status_code == 200
    assert response.json()["session_id"] == session_id

    # Turn is returned when fetching the session
    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    turns = response.json()["turns"]
    assert any(t["text"] == "Namaste" for t in turns)

    # Delete
    response = client.delete(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 404


def test_stats(client):
    response = client.get("/api/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_sessions" in data
    assert "total_turns" in data
    assert "clarification_count" in data
    # average_confidence is either a float or null when no measured data exists
    assert data["average_confidence"] is None or isinstance(
        data["average_confidence"], float
    )
    assert isinstance(data["average_confidence_available"], bool)


def test_websocket_invalid_json(client):
    with client.websocket_connect("/ws/asr") as websocket:
        websocket.send_text("not json")
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_unknown_type(client):
    with client.websocket_connect("/ws/asr") as websocket:
        websocket.send_text(json.dumps({"type": "nope"}))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_bad_language(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message(language="french")
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_empty_audio(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message()
        message["audio"] = base64.b64encode(b"").decode("ascii")
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_not_configured_provider(client):
    """No real ASR provider -> honest error, no invented transcript."""
    with client.websocket_connect("/ws/asr") as websocket:
        websocket.send_text(json.dumps(_make_audio_message()))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"
        assert "provider is configured" in (data.get("message") or "").lower()
        assert data.get("provider") == "not-configured"
