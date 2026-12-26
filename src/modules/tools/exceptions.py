"""
Tool exceptions.

Every error a tool or the tool framework raises derives from ``ToolError``,
so callers can catch one type for "the tool layer failed" and still tell the
cases apart.
"""

from __future__ import annotations


class ToolError(Exception):
    """Base class for every tool-layer error."""


class ToolNotFoundError(ToolError):
    """Raised when a tool name is not in the registry."""

    def __init__(self, name: str, available: list[str] | None = None) -> None:
        self.name = name
        self.available = sorted(available or [])
        hint = f" Available tools: {', '.join(self.available)}." if self.available else ""
        super().__init__(f"No tool named {name!r} is registered.{hint}")


class ToolAlreadyRegisteredError(ToolError):
    """Raised when registering a tool name that is already taken."""

    def __init__(self, name: str) -> None:
        self.name = name
        super().__init__(f"A tool named {name!r} is already registered.")


class ToolExecutionError(ToolError):
    """Raised when a tool starts but cannot finish its job."""

    def __init__(self, name: str, reason: str) -> None:
        self.name = name
        self.reason = reason
        super().__init__(f"Tool {name!r} failed: {reason}")


class ToolPermissionError(ToolError):
    """Raised when a tool is not allowed to run in the current context."""

    def __init__(self, name: str, reason: str = "permission denied") -> None:
        self.name = name
        self.reason = reason
        super().__init__(f"Tool {name!r} was not allowed to run: {reason}")
