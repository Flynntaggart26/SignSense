import pytest
from tools.sound.evaluate import evaluate


def test_one_to_one_matches_duplicate_and_miss():
    reference = [
        {"kind": "bell", "start": 1.0, "end": 2.0},
        {"kind": "bell", "start": 10.0, "end": 11.0},
    ]
    events = [
        {"kind": "bell", "at": 1.4},
        {"kind": "bell", "at": 1.8},
    ]
    result = evaluate(reference, events, duration_s=3600)
    assert (result["tp"], result["fp"], result["fn"]) == (1, 1, 1)
    assert result["false_per_hour"] == 0
    assert result["p95_ms"] == pytest.approx(400)


def test_negative_stream_only_affects_false_alert_rate():
    reference = [{"kind": "bell", "start": 20.0, "end": 21.0, "negative": True}]
    events = [{"kind": "bell", "at": 20.4}]
    result = evaluate(reference, events, duration_s=3600)
    assert (result["tp"], result["fp"], result["fn"]) == (0, 0, 0)
    assert result["false_per_hour"] == 1


def test_rejects_zero_duration():
    with pytest.raises(ValueError):
        evaluate([], [], 0)
