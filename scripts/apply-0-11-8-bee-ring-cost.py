"""Apply the official v0.11.8-alpha Royal Bee Ring cost to the archived cards."""
import gzip
import json
import re
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"
RECIPE = "ItemUpgrade/MelvorBase:RoyalBeeRing"
CARDS = {
    RECIPE: 2,
    "Item/MelvorBase:RoyalHoney": 1,
    "Item/MelvorBase:SilverRubyRing": 1,
    "ArtisanRecipe/MelvorBase:SilverRubyRing": 1,
}
HONEY_COST = re.compile(
    r'(href="#/items/RoyalHoney"[^>]*>[^<]*(?:<img[^>]*>[^<]*)?</a>'
    r'<span class="quantity"> ?(?:</span></span> <span class="quantity">)?)[×][24](</span>)'
)


def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))


def main():
    index = read(DIST / "article-index.json.gz")
    for key, expected in CARDS.items():
        path = DIST / f"article-{index[key][3]:03}.json.gz"
        pack = read(path)
        original = pack[key][0]
        updated, count = HONEY_COST.subn(r"\g<1>×2\g<2>", original)
        if count != expected:
            raise ValueError(f"{key}: found {count} of {expected} costs; inspect archive")
        if updated != original:
            pack[key][0] = updated
            data = json.dumps(pack, ensure_ascii=False, separators=(",", ":")).encode()
            path.write_bytes(gzip.compress(data, mtime=0))


if __name__ == "__main__":
    main()
