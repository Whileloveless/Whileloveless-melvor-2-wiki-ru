"""Bundle the wiki assets, HTML renderer and feedback endpoint for Sites."""
import base64
import hashlib
import json
import shutil
import sys
from pathlib import Path

from translation_fixes import fix_article_archive

root = Path(__file__).resolve().parent.parent
output = Path(sys.argv[1])
article_output = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if article_output is not None:
    article_output.mkdir(parents=True, exist_ok=True)
assets = {}
for file in sorted((root / "dist").iterdir()):
    mime = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".webp": "image/webp",
        ".gz": "application/gzip",
    }.get(file.suffix)
    if mime is None or not file.is_file():
        continue
    binary = file.suffix in {".webp", ".gz"}
    raw = file.read_bytes()
    if file.name.startswith("article-") and file.suffix == ".gz":
        raw = fix_article_archive(raw)
        if article_output is not None:
            (article_output / file.name).write_bytes(raw)
    content = base64.b64encode(raw).decode("ascii") if binary else raw.decode("utf-8")
    etag = '"' + hashlib.sha256(raw).hexdigest()[:32] + '"'
    assets["/" + file.name] = [mime, content, binary, etag]

server = output / "dist/server"
server.mkdir(parents=True, exist_ok=True)
(server / "index.js").write_text(
    "const assets = " + json.dumps(assets, ensure_ascii=False, separators=(",", ":")) + ";\n"
    + assets["/editorial.js"][1] + "\n"
    + assets["/wiki-tools.js"][1] + "\n"
    + (root / "worker/seo.js").read_text(encoding="utf-8") + "\n"
    + (root / "worker/index.js").read_text(encoding="utf-8"),
    encoding="utf-8"
)
for path in (".openai/hosting.json", "drizzle/0000_wiki_suggestions.sql"):
    (output / path).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / path, output / path)
