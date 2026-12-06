import socket
from urllib.parse import urlparse

from app.core.config import settings


def is_ollama_reachable(timeout: float = 0.15) -> bool:
    try:
        parsed = urlparse(settings.OLLAMA_BASE_URL)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 11434
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False
