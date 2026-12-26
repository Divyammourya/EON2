"""
Tool Registry.
"""

from __future__ import annotations

from src.modules.tools.base import Tool
from src.modules.tools.exceptions import ToolAlreadyRegisteredError, ToolNotFoundError


class ToolRegistry:
    """Stores all available tools."""

    def __init__(self) -> None:
        self._tools: dict[str, Tool] = {}

    def register(self, tool: Tool, *, replace: bool = True) -> None:
        """Add a tool.

        Args:
            tool: The tool to add.
            replace: Whether a tool with the same name may be overwritten.

        Raises:
            ToolAlreadyRegisteredError: If the name is taken and ``replace`` is false.
        """
        if not replace and tool.name in self._tools:
            raise ToolAlreadyRegisteredError(tool.name)
        self._tools[tool.name] = tool

    def get(self, name: str) -> Tool | None:
        return self._tools.get(name)

    def require(self, name: str) -> Tool:
        """Return a tool, or raise instead of returning ``None``.

        Raises:
            ToolNotFoundError: If no tool has that name.
        """
        tool = self._tools.get(name)
        if tool is None:
            raise ToolNotFoundError(name, self.list_tools())
        return tool

    def list_tools(self) -> list[str]:
        return sorted(self._tools.keys())
