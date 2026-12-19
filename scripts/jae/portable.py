"""Create the offline exam workshop from public assets, without private data.

The original PDF files are not redistributed. The tool never reads browser data.
Run explicitly, independently of the website build.
"""
import argparse
import base64
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
pub = root / "public"
prep = pub / "prep"
vendor = prep / "vendor"


def url(path, mime):
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def text(path):
    return path.read_text(encoding="utf-8")


def generate():
    html = text(pub / "zh" / "prep" / "index.html")
    html = re.sub(r'<link[^>]*>|<script [^>]*></script>', "", html)
    html = html.replace('href="/jae-math/', 'href="https://skckenneth.github.io/jae-math/')
    glyph = url(pub / "images" / "kenneth-woven-knot.svg", "image/svg+xml")
    css, count = re.subn(
        r'src:url\(/jae-math/([^)]*\.woff2)\)[^}]*',
        lambda m: 'src:url(' + url(pub / m[1], "font/woff2") + ') format("woff2")',
        text(vendor / "katex.min.css"),
    )
    assert count == 20, "Unexpected KaTeX font inventory"
    css += "\n" + text(prep / "style.css").replace(
        'url("curves.svg")', "url(" + url(prep / "curves.svg", "image/svg+xml") + ")"
    )
    assert not re.search(r"url\((?!data:)|</style", css, re.I)
    html = html.replace(
        "</head>",
        '<base target="_blank"><link rel="icon" href="' + glyph
        + '"><style id="packed-style">' + css + "</style>\n</head>",
    ).replace('class="skip"', 'target="_self" class="skip"')
    script = text(prep / "workshop.js").replace(
        'src="/jae-math/images/kenneth-woven-knot.svg"', 'src="' + glyph + '"'
    )
    lib = text(vendor / "katex.min.js")
    license_text = text(vendor / "LICENSE.txt")
    assert not re.search(r"</script", script + lib + license_text, re.I)
    data = text(prep / "catalog.json").replace("<", r"\u003c")
    assert len(json.loads(data)["questions"]) == 313
    payload = (
        '<script type="application/json" id="offline-data">' + data + "</script>\n"
        '<script type="text/plain" id="katex-license">' + license_text + "</script>\n"
        "<script>" + lib + "</script>\n"
        '<script type="module">' + script + "</script>\n"
    )
    return html.replace("</body>", payload + "</body>")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=root.parents[1] / "delivery" / "JAE" / "JAE.html")
    args = parser.parse_args()
    doc = generate()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(doc.encode("utf-8"))
    print(args.out.name, len(doc.encode("utf-8")), "bytes")
