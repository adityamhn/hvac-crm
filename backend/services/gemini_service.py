"""
services/gemini_service.py — Wrapper around the Google Gemini API.

Role in architecture:
    Single point of contact for all AI calls. Every other service that needs
    Gemini goes through here — never calls google.generativeai directly.
    This makes Gemini calls mockable in tests and keeps retry/fallback logic
    in one place.

What calls this:
    - services/ingestion_service.py (extract from transcript/screenshot)
    - services/style_service.py (style observation analysis)
    - routers/contacts.py (ICP scoring on contact creation — Milestone 6)

Current status: STUB — Milestone 1 only sets up the structure.
    AI features are enabled only when a Gemini API key is present in ~/CRM/config.json.
    All callers must handle GeminiUnavailableError gracefully.

TODO(milestone-6): Implement draft_message, icp_score, stale_deal_nudge methods.
TODO(milestone-5): Implement extract_from_transcript, extract_from_screenshot methods.
"""

import json
import logging
from typing import Any, Dict, Optional

from database import CRM_DATA_DIR

logger = logging.getLogger(__name__)

# Path to user config — never committed to git.
CONFIG_PATH = CRM_DATA_DIR / "config.json"


class GeminiUnavailableError(Exception):
    """Raised when Gemini API is not configured or returns an unrecoverable error.

    Callers should catch this and return a user-friendly degraded response
    rather than propagating a 500 error.
    """


def _load_api_key() -> Optional[str]:
    """Read the Gemini API key from ~/CRM/config.json.

    Returns:
        The API key string, or None if not configured.

    Example config.json:
        {"gemini_api_key": "AIza....", "user_name": "Mukesh"}
    """
    if not CONFIG_PATH.exists():
        return None
    try:
        with open(CONFIG_PATH) as f:
            config = json.load(f)
        return config.get("gemini_api_key") or None
    except (json.JSONDecodeError, OSError) as exc:
        logger.warning("Could not read config.json: %s", exc)
        return None


def is_gemini_configured() -> bool:
    """Check whether a Gemini API key is available.

    Used by the frontend (via GET /api/config/status) to show/hide AI feature buttons.

    Returns:
        True if a non-empty API key is present in config.json.
    """
    return bool(_load_api_key())


# TODO(milestone-6): Add GeminiService class with methods:
#   - generate(prompt: str, model: str = "gemini-2.5-flash") -> str
#   - generate_json(prompt: str, schema: dict) -> dict
#   - extract_from_transcript(text: str) -> dict
#   - extract_from_screenshot(image_path: Path) -> dict
#   - draft_message(contact: dict, purpose: str, style_profile: str) -> dict
#   - icp_score(contact: dict, icp_definitions: dict) -> dict
#   - style_observation(original: str, final: str) -> dict
