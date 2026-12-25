"""Apply exact editorial fixes to an imported Russian translation snapshot."""

import gzip
import json
import re
from pathlib import Path

FIXES = json.loads(Path(__file__).with_name("translation-fixes-ru.json").read_text(encoding="utf-8"))
GLOSSARY = {english: new for english, (_, new) in FIXES.items()}
_OLD_TEXT = {old: new for old, new in FIXES.values()}
_PATTERN = re.compile("|".join(map(re.escape, sorted(_OLD_TEXT, key=len, reverse=True))))


def _translate(value):
    if isinstance(value, str):
        return _PATTERN.sub(lambda match: _OLD_TEXT[match[0]], value)
    if isinstance(value, list):
        return [_translate(item) for item in value]
    if isinstance(value, dict):
        return {key: _translate(item) for key, item in value.items()}
    return value


def fix_article_archive(raw):
    original = json.loads(gzip.decompress(raw))
    fixed = _translate(original)
    # The Magic Evasion Charm stat was incorrectly linked to a Firemaking bonfire.
    charm = fixed.get("Item/MelvorBase:MagicEvasionCharm")
    if isinstance(charm, list) and charm and isinstance(charm[0], str):
        charm[0] = charm[0].replace(
            '+10% к рейтингу уклонения<a href="#/article/FiremakingBonfire%2FMelvorBase%3AMagic">Магический костёр</a>)',
            '+10% к рейтингу уклонения (Магия)',
        )
    if fixed == original:
        return raw
    data = json.dumps(fixed, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return gzip.compress(data, mtime=0)
