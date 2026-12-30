"""The accuracy page: numbers are counted, floors are enforced (docs/07-evaluation-plan.md)."""

import json

from evals.quality import CAUSES, OUT, broken, summary


def test_saved_summary_is_current_and_above_the_floors():
    data = summary()
    assert json.loads(OUT.read_text(encoding="utf-8")) == data
    assert broken(data) == []


def test_first_run_is_the_published_one():
    a = summary()["ai"]
    assert (a["right"], a["decided"], a["review"], a["findings"]) == (175, 178, 14, 192)
    assert (a["false_passes"], a["false_fails"]) == (0, 1)


def test_parts_add_up():
    data = summary()
    for key in ("findings", "decided", "right", "review"):
        assert sum(c["ai"][key] for c in data["criteria"]) == data["ai"][key]
    assert sum(o["count"] for o in data["outcomes"]) == data["ai"]["findings"]
    assert {(m["bid"], m["criterion"]) for m in data["mistakes"]} == set(CAUSES)


def test_a_drop_in_accuracy_is_caught():
    data = summary()
    data["after_fixes"] = {**data["after_fixes"], "false_passes": 20, "review": 100}
    assert broken(data) == ["too many wrong passes", "too much is sent to a person"]
