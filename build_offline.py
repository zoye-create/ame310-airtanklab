"""Pack the local game and the Python-generated reference snapshot into one file."""

import re
from base64 import b64encode
from pathlib import Path

web = Path(__file__).resolve().parent / "web"
html = (web / "index.html").read_text(encoding="utf-8")
css = "\n".join(
    (web / name).read_text(encoding="utf-8")
    for name in re.findall(r'<link rel="stylesheet" href="([^"]+)"', html)
)


def pack_font(match):
    raw = (web / match[1]).read_bytes()
    return "url(data:font/woff2;base64," + b64encode(raw).decode() + ")"


html = re.sub(r"<link [^>]*(?:analysis|lab|deck|assembly|flight|operations|fit|research|center|fleet|preferences|course|tuning|dock|dispatch|start|missionstudies|vector8)\.css[^>]*>", "", html)
for sample in (web / 'showroom').glob('*.webp'):
    css=css.replace(f'url(showroom/{sample.name})', 'url(data:image/webp;base64,' + b64encode(sample.read_bytes()).decode() + ')')
css = re.sub(r'url\(["\']?(vendor/[^"\')]*\.woff2)["\']?\)', pack_font, css)
html = re.sub(
    r"<link [^>]*style\.css[^>]*>", lambda m: "<style>" + css + "</style>", html
)


def pack_script(match):
    s = (web / match[1]).read_text(encoding="utf-8").replace("</script", "<\\/script")
    return "<script>\n" + s + "\n</script>"


html = re.sub(r'<script src="([^"]+)"></script>', pack_script, html)
licenses = "\n".join(
    f.read_text(encoding="utf-8") for f in sorted((web / "vendor").glob("*.LICENSE"))
)
html = html.replace(
    "</body>",
    "<!-- Bundled third-party licenses\n"
    + licenses.replace("--", "- -")
    + "-->\n</body>",
)
Path("VECTOR.html").write_text(html, encoding="utf-8")
