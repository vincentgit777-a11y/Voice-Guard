"""SQLite database helpers for conversation persistence."""

import sqlite3
from pathlib import Path
from typing import Optional

from app.core.config import settings


def get_db_path() -> str:
    """Resolve the database path relative to the backend directory."""
    path = Path(settings.DATABASE_PATH)
    if not path.is_absolute():
        path = Path(__file__).resolve().parent.parent / path
    return str(path)


def get_db():
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    """Create tables and migrate older schemas in place."""
    conn = get_db()
    try:
        cursor = conn.cursor()

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS conversation_sessions (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                transcript TEXT NOT NULL DEFAULT '',
                language TEXT NOT NULL,
                summary TEXT NOT NULL DEFAULT '',
                provider TEXT NOT NULL DEFAULT 'not-configured'
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS conversation_turns (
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
            )
            """
        )

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )
            """
        )

        # --- Migrations for databases created by earlier versions ---
        _add_column_if_missing(
            cursor, "conversation_sessions", "provider", "TEXT NOT NULL DEFAULT 'not-configured'"
        )
        _add_column_if_missing(
            cursor, "conversation_turns", "ambiguous_phrases", "TEXT"
        )
        _add_column_if_missing(
            cursor, "conversation_turns", "provider", "TEXT"
        )

        # Migration: Add ON DELETE CASCADE to conversation_turns foreign key
        # SQLite doesn't support ALTER TABLE to change FK constraints, so we recreate the table
        _migrate_turns_fk_cascade(cursor)

        conn.commit()
    finally:
        conn.close()


def _add_column_if_missing(cursor, table: str, column: str, definition: str) -> None:
    existing = {
        row[1] for row in cursor.execute(f"PRAGMA table_info({table})").fetchall()
    }
    if column not in existing:
        cursor.execute(
            f"ALTER TABLE {table} ADD COLUMN {column} {definition}"
        )


def _migrate_turns_fk_cascade(cursor) -> None:
    """Migrate conversation_turns to add ON DELETE CASCADE to foreign key.
    SQLite doesn't support ALTER TABLE to modify FK constraints, so we recreate the table."""
    # Check if FK already has ON DELETE CASCADE
    fk_list = cursor.execute("PRAGMA foreign_key_list(conversation_turns)").fetchall()
    has_cascade = any(fk[5] == "CASCADE" for fk in fk_list)  # fk[5] is the on_delete action

    if not has_cascade:
        # Create new table with proper FK
        cursor.execute(
            """
            CREATE TABLE conversation_turns_new (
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
            )
            """
        )
        # Copy data
        cursor.execute(
            """
            INSERT INTO conversation_turns_new
            (id, session_id, speaker, text, confidence, language, timestamp,
             needs_clarification, ambiguous_phrases, provider)
            SELECT id, session_id, speaker, text, confidence, language, timestamp,
                   needs_clarification, ambiguous_phrases, provider
            FROM conversation_turns
            """
        )
        # Drop old and rename new
        cursor.execute("DROP TABLE conversation_turns")
        cursor.execute("ALTER TABLE conversation_turns_new RENAME TO conversation_turns")


def _migrate_turns_fk_cascade(cursor) -> None:
    """Recreate conversation_turns table with ON DELETE CASCADE if not already present."""
    # Check current FK constraint
    fk_list = cursor.execute("PRAGMA foreign_key_list(conversation_turns)").fetchall()
    has_cascade = any(fk[5] == 'CASCADE' for fk in fk_list)
    if has_cascade:
        return

    # Recreate table with ON DELETE CASCADE
    cursor.execute("""
        CREATE TABLE conversation_turns_new (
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
        )
    """)
    cursor.execute("""
        INSERT INTO conversation_turns_new (id, session_id, speaker, text, confidence, language, timestamp, needs_clarification, ambiguous_phrases, provider)
        SELECT id, session_id, speaker, text, confidence, language, timestamp, needs_clarification, ambiguous_phrases, provider
        FROM conversation_turns
    """)
    cursor.execute("DROP TABLE conversation_turns")
    cursor.execute("ALTER TABLE conversation_turns_new RENAME TO conversation_turns")
