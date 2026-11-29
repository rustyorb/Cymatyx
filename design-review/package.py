"""Create the portable, offline design review using only the Python standard library."""
from pathlib import Path
from base64 import b64encode
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
def read(name):
    return (root / name).read_text(encoding="utf-8")
def asset(name):
    return "data:image/png;base64," + b64encode((root / "assets" / name).read_bytes()).decode("ascii")

def standalone():
    field = asset("interference.png")
    face = asset("camera-fixture.png")
    css = read("instrument.css").replace("url(assets/interference.png)", "url(" + field + ")")
    script = "\n\n\n".join(read(name).rstrip() for name in ("fixtures.js", "views.js", "app.js")) + "\n\n"
    script = script.replace("assets/interference.png", field).replace("assets/camera-fixture.png", face)
    fingerprint = b64encode(sha256(script.encode("utf-8")).digest()).decode("ascii")
    html = read("index.html").replace("script-src 'self' file:", "script-src 'sha256-" + fingerprint + "'")
    html = html.replace('<link rel="stylesheet" href="instrument.css">', "<style>" + css + "</style>")
    start = html.index('<script src="fixtures.js">')
    return html[:start] + "<script>" + script + "</script></body></html>"

if __name__ == "__main__":
    with ZipFile(root / "Cymatyx-UX-prototypes.zip", "w", ZIP_DEFLATED, compresslevel=8) as out:
        out.writestr("index.html", standalone())
        for name in ("README.md", "MIGRATION.md", "Review.html"):
            out.write(root / name, name)
        for file in sorted((root / "evidence").glob("*")):
            if file.is_file():
                out.write(file, "evidence/" + file.name)
