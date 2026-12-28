"""Repository invariants. Run from the repository root."""
import re
from datetime import date
from pathlib import Path

for kind in ("trainer", "golf"):
    base = Path("resource") / kind
    index = (base / "feedback_index.md").read_text()
    rows = [line for line in index.splitlines() if line.startswith("| [")]
    files = sorted((base / "feedback").glob("*.md"))
    keys = []
    for row in rows:
        record, theme, status, target, evidence = [c.strip() for c in row.strip("|").split("|")]
        key = re.fullmatch(r"\[(\d{8}|\d{4}xxxx)\]\(feedback/\1\.md\)", record)[1]
        if key.isdigit():
            date.fromisoformat(key)
        keys.append(key)
        assert theme and evidence and target, key
        assert status in {"未反映", "一部反映", "反映済み", "要確認", "置換済み"}, key
        if status in {"一部反映", "反映済み", "置換済み"}:
            assert "](../../docs/content/" in target, key
    assert sorted(keys) == [p.stem for p in files], kind
    for link in re.findall(r"\]\(([^)]+)\)", index):
        assert (base / link).is_file(), link
    print(kind, len(keys))
    if kind == "golf":
        golf_records = set(keys)

content = Path("docs/content")
app = Path("docs/assets/js/app.js").read_text()
pages = re.findall(r'file: "(\./content/[^"]+)"', app)
assert sorted(Path("docs") / p for p in pages) == sorted(content.rglob("*.md"))
for path in content.rglob("*.md"):
    body = path.read_text()
    assert not re.search(r"resource/|docs/content/|\]\([^)]*\.md\)", body), path
    if path.name != "golf.md":
        assert not re.search(r"^#+ 原文", body, re.M), path

gym = (content / "menu/gym.md").read_text()
weekly = gym.split("## 今週のチェックリスト")[1].split("\n## ")[0]
items = re.findall(r"^- \[ \] (.+)\n  - 意識ポイント\n    - ", weekly, re.M)
assert len(items) == gym.count("- [ ] ") == len({x.split("—")[0].strip() for x in items}) > 0
golf = (content / "golf.md").read_text()
history = re.findall(r"^\| (\d{4}-\d{2}-\d{2}) \| 第 (\d+) 回 \| ([^|]+) \|", golf, re.M)
assert len(history) == len({number for _, number, _ in history}) > 0
for day, number, topic in history:
    assert day.replace("-", "") in golf_records and "／" not in topic, day
raw = re.findall(r"^### 原文（第 (\d+) 回・([\d-]+)）", golf, re.M)
assert len(raw) == len(re.findall(r"^#+ 原文", golf, re.M))
assert sorted(day for _, day in raw) == sorted(Path("tests/public-raw.txt").read_text().splitlines())
for number, day in raw:
    assert f"| {day} | 第 {number} 回 |" in golf, day
    assert Path("resource/golf/feedback", day.replace("-", "") + ".md").is_file()
print(len(pages), "pages,", len(items), "exercises,", len(raw), "approved raw sections")
