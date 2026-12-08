"""Apply the official v0.11.8-alpha Rainbow Staff cost to its two catalog entries."""
import gzip
import json
from pathlib import Path

from lxml import html

DIST = Path(__file__).resolve().parents[1] / "dist"
RECIPE = "ItemUpgrade/MelvorBase:RainbowStaff"
INGREDIENT = "Item/MelvorBase:RainbowSlime"


def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def update(key, html_text):
    root = html.fragment_fromstring(html_text)
    if key == RECIPE:
        sections = root.xpath(".//a[@href='#/items/RainbowSlime']")
        assert len(sections) == 2, key
        targets = [a.xpath("ancestor::tr[1]")[0] if a.xpath("ancestor::tr[1]") else a.getparent()
                   for a in sections]
    else:
        targets = root.xpath(".//tr[.//a[@href='#/article/ItemUpgrade%2FMelvorBase%3ARainbowStaff']]")
        assert len(targets) == 1, key

    for target in targets:
        quantities = target.xpath(".//span[@class='quantity' and (normalize-space(.)='×2' or normalize-space(.)='×1')]")
        assert len(quantities) == 1, key
        q = quantities[0]
        q.text = q.text.replace("×2", "×1")

    return html.tostring(root, encoding="unicode")


def main():
    index = read(DIST / "article-index.json.gz")
    for key in (RECIPE, INGREDIENT):
        path = DIST / f"article-{index[key][3]:03}.json.gz"
        pack = read(path)
        original = pack[key][0]
        pack[key][0] = update(key, original)
        if pack[key][0] != original:
            data = json.dumps(pack, ensure_ascii=False, separators=(",", ":")).encode()
            path.write_bytes(gzip.compress(data, mtime=0))


if __name__ == "__main__":
    main()
