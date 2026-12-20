from __future__ import annotations

from math import ceil
from typing import Any


def evaluate(reference: list[dict[str, Any]], events: list[dict[str, Any]], duration_s: float) -> dict[str, Any]:
    """Evaluate timestamped events. Reference rows use kind/start/end and optional negative.

    Predictions on negative reference rows contribute to false_per_hour only. Positive
    matches are one-to-one, same-kind events from start through end + 1.5 seconds.
    """
    if not isinstance(duration_s, (int, float)) or duration_s <= 0:
        raise ValueError("duration_s must be positive")
    positives = [r for r in reference if not r.get("negative", False)]
    negatives = [r for r in reference if r.get("negative", False)]
    ordered = sorted(enumerate(events), key=lambda pair: pair[1]["at"])
    used: set[int] = set()
    latencies: list[float] = []
    tp = 0
    for ref in sorted(positives, key=lambda row: row["start"]):
        match = next(((idx, event) for idx, event in ordered
                      if idx not in used and event["kind"] == ref["kind"]
                      and ref["start"] <= event["at"] <= ref["end"] + 1.5), None)
        if match:
            idx, event = match
            used.add(idx)
            tp += 1
            latencies.append(max(0.0, float(event["at"]) - float(ref["start"])))
    negative_event_ids = {idx for idx, event in enumerate(events) if any(
        event["kind"] == ref["kind"] and ref["start"] <= event["at"] <= ref["end"]
        for ref in negatives)}
    fp = len(events) - len(negative_event_ids) - tp
    fn = len(positives) - tp
    negative_fp = len(negative_event_ids)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / len(positives) if positives else 0.0
    sorted_latencies = sorted(latencies)
    p95 = sorted_latencies[max(0, ceil(.95 * len(sorted_latencies)) - 1)] * 1000 if sorted_latencies else None
    return {"tp": tp, "fp": fp, "fn": fn, "precision": precision, "recall": recall,
            "false_per_hour": negative_fp / (duration_s / 3600), "p95_ms": p95}
