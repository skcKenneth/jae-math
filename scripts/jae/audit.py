"""Audit the static JAE workshop without reading browser data or changing files."""
from collections import Counter
from pathlib import Path
import argparse
import json
import re

from catalog import extract, labels, topics, corrections, root, base


def inspect(folder, papers=None):
    def load(p):
        return json.loads(p.read_text(encoding="utf-8"))

    data = load(folder / "prep" / "catalog.json")
    assert data == extract(papers), "Published catalog differs from the annotated sources"
    questions = data["questions"]
    by_id = {q["id"]: q for q in questions}
    assert len(by_id) == len(questions) == 313
    assert len(data["papers"]) == 12
    assert {q["levelAdvice"] for q in questions} == set(labels)
    assert len(topics) == 24
    expected = Counter({"ungraded": 287, "provisional": 26})
    assert Counter(q["difficultyReview"] for q in questions) == expected
    assert set(topics) == {s for q in questions for s in q["topics"]}
    cause_counts = Counter(s for q in questions for s in q["codes"])
    assert set(cause_counts) == set(corrections) and max(cause_counts.values()) < 313, cause_counts
    assert all(q["topics"] and q["codes"] for q in questions)
    past = [q for q in questions if q.get("paperId")]
    assert Counter(q["kind"] for q in past) == {"written": 197, "choice": 90}
    assert len({q["paperParentId"] for q in past}) == 150
    deps = 0
    for q in past:
        assert q["officialUrl"].startswith("https://")
        if q["kind"] == "choice":
            assert q.get("marks") is None and q["answer"] in {c["id"] for c in q["choices"]}
        else:
            assert isinstance(q["marks"], int) and q["marks"] > 0
        for prev in q["sharedStem"]["dependsOnIds"]:
            assert by_id[prev]["paperParentId"] == q["paperParentId"] and q["sharedStem"]["segments"]
            deps += 1
    for k, prefix in [("zh", "zh"), ("en", "")]:
        local = folder / prefix
        assert len({q["why"][k] for q in questions}) == 313
        assert "workshop.js" in (local / "prep" / "index.html").read_text("utf-8")
        assert "data-exam-entry" in (local / "index.html").read_text("utf-8")
        rows = load(local / base / "bank-index.json")
        assert len(rows) == 313 and {r["id"] for r in rows} == set(by_id)
        for r in rows:
            q = by_id[r["id"]]
            assert q["why"][k] == r["reason"]
            assert q["levelAdvice"] == r["advice"]
            assert q["codes"] == r["corrections"]
            assert q.get("marks") == r["officialMarks"]
            assert all("jae-" + s in r["skills"] for s in q["topics"])
            assert (local / base / "questions" / q["id"] / "index.html").is_file()
        pages = list((local / base / "question-bank").rglob("index.html"))
        assert len(pages) == 7
        for page in pages:
            html = page.read_text("utf-8")
            assert "data-bank-review" in html and "data-bank-year" in html
            for attr, expected_ids in [("skill", ["jae-" + x for x in topics]), ("correction", corrections)]:
                opts = re.search(r"<select data-bank-" + attr + r">(.*?)</select>", html)[1]
                assert set(re.findall(r'option value="([^"]+)"', opts)) == set(expected_ids)
    print("2 languages | 313 items | 12 papers | 150 parent questions | 197 printed allocations | 90 pending")
    print(deps, "dependencies |", len(topics), "topics |", dict(cause_counts))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tree", type=Path, default=root / "public")
    parser.add_argument("--papers", type=Path, help="Optional 12 source PDFs, checked against the manifest")
    args = parser.parse_args()
    inspect(args.tree, args.papers)
