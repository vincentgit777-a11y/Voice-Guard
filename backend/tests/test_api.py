import json
import base64
import array
from datetime import datetime
import uuid
import tempfile
import os
import sys
import importlib

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    """Create a test client with isolated temporary database."""
    # Create a temporary database for testing
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as f:
        db_path = f.name

    # Set environment variable before importing
    os.environ['VOICEGRADE_DATABASE_PATH'] = db_path

    # Re-import modules to pick up new DB path
    if 'main' in sys.modules:
        importlib.reload(sys.modules['main'])
    if 'app.database' in sys.modules:
        importlib.reload(sys.modules['app.database'])
    if 'app.api.routes' in sys.modules:
        importlib.reload(sys.modules['app.api.routes'])
    if 'app.core.config' in sys.modules:
        importlib.reload(sys.modules['app.core.config'])

    from main import app

    test_client = TestClient(app)

    yield test_client

    # Cleanup
    try:
        os.unlink(db_path)
    except:
        pass


def _make_audio_message(frames=4800, language="english", sample_rate=48000, channels=1):
    """Build a valid base64-encoded Float32 LE PCM audio message."""
    pcm = array.array("f", [0.0] * frames)
    return {
        "type": "audio",
        "language": language,
        "sample_rate": sample_rate,
        "channels": channels,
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
    assert data["asr_provider"] == "not-configured"
    assert data["asr_available"] is False
    assert data["asr_configured"] is False


def test_health_reports_asr_details(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert "asr_provider" in data
    assert "asr_available" in data
    assert "asr_configured" in data


def test_languages(client):
    response = client.get("/api/languages")
    assert response.status_code == 200
    data = response.json()
    assert "languages" in data
    codes = [lang["code"] for lang in data["languages"]]
    assert "english" in codes
    assert "hindi" in codes
    assert "kannada" in codes


def test_create_session(client):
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
    data = response.json()
    assert data["session_id"] == session_id
    assert data["status"] == "created"


def test_get_session(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "Hello, how are you?",
        "language": "english",
        "summary": "Test conversation",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    data = response.json()
    assert data["session"]["id"] == session_id
    assert data["session"]["language"] == "english"
    assert "turns" in data


def test_get_nonexistent_session(client):
    response = client.get("/api/conversations/nonexistent-id")
    assert response.status_code == 404


def test_list_sessions(client):
    for i in range(3):
        session_data = {
            "id": f"test-session-{uuid.uuid4().hex[:8]}",
            "timestamp": datetime.now().isoformat(),
            "transcript": f"Session {i}",
            "language": "english",
            "summary": f"Test {i}",
        }
        client.post("/api/conversations", json=session_data)

    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert "conversations" in data
    assert len(data["conversations"]) >= 3


def test_add_turn(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    turn_data = {
        "speaker": "user",
        "text": "Namaste",
        "confidence": 0.91,
        "language": "hindi",
        "needs_clarification": False,
    }
    response = client.post(f"/api/conversations/{session_id}/turns", json=turn_data)
    assert response.status_code == 200
    assert response.json()["session_id"] == session_id

    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    turns = response.json()["turns"]
    assert any(t["text"] == "Namaste" for t in turns)


def test_add_turn_invalid_speaker(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    turn_data = {
        "speaker": "invalid",
        "text": "Test",
        "confidence": 0.9,
        "language": "english",
    }
    response = client.post(f"/api/conversations/{session_id}/turns", json=turn_data)
    assert response.status_code == 422


def test_add_turn_confidence_range(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    turn_data = {
        "speaker": "user",
        "text": "Test",
        "confidence": 1.5,
        "language": "english",
    }
    response = client.post(f"/api/conversations/{session_id}/turns", json=turn_data)
    assert response.status_code == 422


def test_update_transcript_via_save_turn(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    turn_data = {
        "speaker": "user",
        "text": "Hello world",
        "confidence": 0.95,
        "language": "english",
        "needs_clarification": False,
    }
    response = client.post(f"/api/conversations/{session_id}/turns", json=turn_data)
    assert response.status_code == 200

    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    session = response.json()["session"]
    assert "Hello world" in session["transcript"]


def test_delete_session(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "Hello",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    turn_data = {
        "speaker": "user",
        "text": "Turn 1",
        "confidence": 0.9,
        "language": "english",
    }
    client.post(f"/api/conversations/{session_id}/turns", json=turn_data)
    client.post(f"/api/conversations/{session_id}/turns", json=turn_data)

    response = client.delete(f"/api/conversations/{session_id}")
    assert response.status_code == 200
    assert response.json()["status"] == "deleted"

    response = client.get(f"/api/conversations/{session_id}")
    assert response.status_code == 404

    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert not any(c["id"] == session_id for c in data["conversations"])


def test_clear_all_conversations(client):
    # Clear first to ensure clean state
    client.delete("/api/conversations")

    for i in range(3):
        session_data = {
            "id": f"test-session-{uuid.uuid4().hex[:8]}",
            "timestamp": datetime.now().isoformat(),
            "transcript": f"Session {i}",
            "language": "english",
            "summary": f"Test {i}",
        }
        session_id = session_data["id"]
        client.post("/api/conversations", json=session_data)

        for j in range(2):
            client.post(f"/api/conversations/{session_id}/turns", json={
                "speaker": "user",
                "text": f"Turn {j}",
                "confidence": 0.9,
                "language": "english",
            })

    response = client.delete("/api/conversations")
    assert response.status_code == 200
    assert response.json()["status"] == "cleared"
    assert response.json()["deleted"] == 3

    response = client.get("/api/conversations")
    assert response.status_code == 200
    data = response.json()
    assert len(data["conversations"]) == 0


def test_get_stats(client):
    response = client.get("/api/stats")
    assert response.status_code == 200
    data = response.json()
    assert "total_sessions" in data
    assert "total_turns" in data
    assert "clarification_count" in data
    assert data["average_confidence"] is None or isinstance(data["average_confidence"], float)
    assert isinstance(data["average_confidence_available"], bool)


def test_stats_with_data(client):
    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "Test",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    for conf in [0.8, 0.9, 0.7]:
        client.post(f"/api/conversations/{session_id}/turns", json={
            "speaker": "user",
            "text": "Test",
            "confidence": conf,
            "language": "english",
        })

    response = client.get("/api/stats")
    assert response.status_code == 200
    data = response.json()
    assert data["total_sessions"] >= 1
    assert data["total_turns"] >= 3
    assert data["average_confidence_available"] is True
    assert data["average_confidence"] is not None


def test_stats_confidence_excludes_null(client):
    # Clear first
    client.delete("/api/conversations")

    session_data = {
        "id": f"test-session-{uuid.uuid4().hex[:8]}",
        "timestamp": datetime.now().isoformat(),
        "transcript": "Test",
        "language": "english",
        "summary": "Test",
    }
    session_id = session_data["id"]
    client.post("/api/conversations", json=session_data)

    client.post(f"/api/conversations/{session_id}/turns", json={
        "speaker": "user",
        "text": "Test with confidence",
        "confidence": 0.9,
        "language": "english",
    })
    client.post(f"/api/conversations/{session_id}/turns", json={
        "speaker": "user",
        "text": "Test without confidence",
        "confidence": None,
        "language": "english",
    })

    response = client.get("/api/stats")
    assert response.status_code == 200
    data = response.json()
    assert data["average_confidence_available"] is True
    assert abs(data["average_confidence"] - 0.9) < 0.01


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
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message(sample_rate=16000)
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"
        assert "provider is configured" in (data.get("message") or "").lower()
        assert data.get("provider") == "not-configured"


def test_websocket_audio_validation_bad_base64(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message()
        message["audio"] = "not-valid-base64!!!"
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_odd_bytes(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message()
        message["audio"] = base64.b64encode(b"\x00").decode("ascii")
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_wrong_sample_rate(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message(sample_rate=1000)
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_wrong_channels(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message(channels=3)
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] == "error"


def test_websocket_audio_validation_large_payload(client):
    with client.websocket_connect("/ws/asr") as websocket:
        message = _make_audio_message(frames=1000000)
        websocket.send_text(json.dumps(message))
        response = websocket.receive_text()
        data = json.loads(response)
        assert data["type"] in ("result", "error")


def test_cors_headers(client):
    response = client.options("/api/health", headers={"Origin": "http://localhost:5173"})
    assert response.status_code in (200, 405)


def test_error_handling_no_internal_traces(client):
    response = client.get("/api/conversations/nonexistent")
    assert response.status_code == 404
    data = response.json()
    assert "detail" in data
    assert "traceback" not in str(data).lower()


def test_database_migration_preserves_data():
    import tempfile
    import os

    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as f:
        db_path = f.name

    try:
        os.environ['VOICEGRADE_DATABASE_PATH'] = db_path

        import importlib
        import app.database as db_module
        importlib.reload(db_module)

        from app.database import init_db, get_db

        init_db()

        conn = get_db()
        conn.execute(
            "INSERT INTO conversation_sessions (id, timestamp, language, transcript, summary, provider) VALUES (?, ?, ?, ?, ?, ?)",
            ("test-session-1", datetime.now().isoformat(), "english", "test transcript", "test", "not-configured")
        )
        conn.execute(
            "INSERT INTO conversation_turns (session_id, speaker, text, confidence, language, timestamp, needs_clarification, ambiguous_phrases, provider) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            ("test-session-1", "user", "test turn", 0.9, "english", datetime.now().isoformat(), 0, "[]", "not-configured")
        )
        conn.commit()
        conn.close()

        init_db()

        conn = get_db()
        session = conn.execute("SELECT * FROM conversation_sessions WHERE id = ?", ("test-session-1",)).fetchone()
        assert session is not None
        assert session["transcript"] == "test transcript"

        turn = conn.execute("SELECT * FROM conversation_turns WHERE session_id = ?", ("test-session-1",)).fetchone()
        assert turn is not None
        assert turn["text"] == "test turn"

        conn.close()
    finally:
        try:
            os.unlink(db_path)
        except:
            pass