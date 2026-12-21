"""Recompute full replay metrics from the segment counts in video-benchmark.csv."""

import csv
from pathlib import Path


def check_replay(rows, version):
    selected = [row for row in rows if row["model"] == version]
    # The other rows summarize overlapping clips or frame-drop experiments.
    segments = [row for row in selected if row["segment"].startswith("T1_")]
    summary, = [row for row in selected if row["segment"] == "Full replay"]
    if len(segments) != 8 or len({row["segment"] for row in segments}) != 8:
        raise ValueError(f"{version}: expected eight distinct segments")

    counts = {}
    for field in ("frames", "hole_tp", "hole_fp", "hole_fn", "clean_flagged", "clean_frames"):
        counts[field] = sum(int(row[field]) for row in segments)
        if counts[field] != int(summary[field]):
            raise ValueError(f"{version}: {field} disagrees with full replay")

    tp = counts["hole_tp"]
    precision = 100 * tp / (tp + counts["hole_fp"])
    recall = 100 * tp / (tp + counts["hole_fn"])
    for field, value in [("precision_pct", precision), ("recall_pct", recall)]:
        if round(value, 2) != float(summary[field]):
            raise ValueError(f"{version}: incorrect {field}")

    print(f"{version}: {counts['frames']} frames, {tp} matches, "
          f"{counts['hole_fp']} false boxes, {counts['hole_fn']} misses, "
          f"precision {precision:.2f}%, recall {recall:.2f}%")


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "video-benchmark.csv"
    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    for model in ("V80", "V83"):
        check_replay(rows, model)
