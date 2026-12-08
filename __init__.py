"""Hermes FileDeck - unified plugin package.

Python backend in dashboard/ (FastAPI router mounted at
/api/plugins/hermes-filedeck/), desktop renderer in desktop/plugin.js.
Neither half registers core agent tools or hooks - routine use is token-free.
"""


def register(ctx) -> None:
    """No-op registration for the capability probe."""
    return None
