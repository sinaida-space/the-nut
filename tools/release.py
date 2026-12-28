"""Prepare the static site without exposing the checkout or changing source URLs."""
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from shutil import copyfile

from publication import inventory, fingerprint

ROOT = Path(__file__).resolve().parents[1]
MARK = "# The Nut generated release\n.assetsignore\n"


def build():
    os.chdir(ROOT)
    subprocess.run([sys.executable, "tools/check-site.py"], check=True)
    names = inventory()
    code = [Path(s) for s in names if s.startswith(("js/", "css/"))]
    # One version for the module graph keeps static and dynamic imports relative.
    converted = {path: re.sub(r"\.\./(media|fonts)/", r"/\1/", path.read_text()) for path in code}
    dest = ROOT / "dist"
    if dest.is_symlink() or (dest.exists() and any(dest.iterdir()) and
                             (not (dest / ".assetsignore").is_file() or (dest / ".assetsignore").read_text() != MARK)):
        raise ValueError("dist is not a generated release. Leave its contents intact.")
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".release-") as temp:
        out = Path(temp) / "site"
        out.mkdir()
        (out / ".assetsignore").write_text(MARK)
        version = "static/" + fingerprint([*code, Path("tools/release.py")])[:20] + "/"
        for name in sorted(names):
            src = Path(name)
            if not src.is_file() or src.resolve() != ROOT / name:
                raise ValueError(f"Unexpected public file {name}")
            target = out / (version + name if src in converted else name)
            target.parent.mkdir(parents=True, exist_ok=True)
            if src in converted:
                target.write_text(converted[src])
            elif name.endswith(".html"):
                def versioned(match):
                    asset = match[2]
                    if asset not in names:
                        raise ValueError(f"Unknown code asset {asset}")
                    return match[1] + "/" + version + asset + '"'
                target.write_text(re.sub(r'((?:src|href)=")/?((?:js|css)/[^"]+)"', versioned, src.read_text()))
            else:
                copyfile(src, target)
        old = Path(temp) / "previous"
        if dest.exists():
            dest.rename(old)
        try:
            out.rename(dest)
        except OSError:
            if old.exists():
                old.rename(dest)
            raise
    print(f"Staged {len(names)} files in dist with module and stylesheet prefix /{version}")


if __name__ == "__main__":
    build()
