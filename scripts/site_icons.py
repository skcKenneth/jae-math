"""Give all published pages the same icons, including imported lessons and redirects."""
from pathlib import Path
import re

VERSION = "kc20261220"
ICONS = re.compile(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>')


def icon_links(base):
    return (
        f'<link rel="icon" href="{base}/favicon.ico?v={VERSION}" sizes="16x16 32x32 48x48 64x64">'
        f'<link rel="icon" href="{base}/favicon-32x32.png?v={VERSION}" sizes="32x32" type="image/png">'
        f'<link rel="icon" href="{base}/favicon.svg?v={VERSION}" type="image/svg+xml" sizes="any">'
        f'<link rel="apple-touch-icon" href="{base}/apple-touch-icon.png?v={VERSION}" sizes="180x180">'
    )


def apply_icons(text, base):
    # Preserve any inline code and lesson content outside the document head.
    head, sep, body = text.partition("</head>")
    if not sep:  # Small legacy pages and the 404 template have an implicit head.
        head, sep, body = text.partition("<main")
    if not sep or "</title>" not in head:
        raise ValueError("Missing document title or head boundary")
    head = ICONS.sub("", head).replace("</title>", "</title>" + icon_links(base), 1)
    head = head.replace('/directory/directory.css"', f'/directory/directory.css?v={VERSION}"')
    return (head + sep + body).replace('/images/kenneth-woven-knot.svg"', '/images/kc-fold.svg"')


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    site = (root / "site.txt").read_text(encoding="utf8").strip()
    base = "" if site == "hub" else "/" + site
    for path in (root / "dist").rglob("*.html"):
        original = path.read_bytes().decode("utf8")
        try:
            result = apply_icons(original, base)
        except ValueError as error:
            raise ValueError(f"{path}: {error}") from error
        if original != result:
            path.write_bytes(result.encode("utf8"))
