"""
Brain exceptions.

The brain's usual policy is to degrade quietly (a failed summary or fact
check never blocks a reply). These types are for the cases where a caller
needs to know *which stage* failed, for logging, tests or a stricter mode.
"""

from __future__ import annotations


class BrainError(Exception):
    """Base class for every brain-layer error."""


class DecisionError(BrainError):
    """Raised when the decision engine cannot decide how to handle a message."""


class ContextBuildError(BrainError):
    """Raised when the prompt context cannot be assembled."""


class VerificationError(BrainError):
    """Raised when an answer could not be checked against its evidence."""


class CompactionError(BrainError):
    """Raised when a long conversation could not be folded into a summary."""
