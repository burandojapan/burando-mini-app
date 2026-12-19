"""Bundle the TEST storefront and its read-only API for Pages Direct Upload."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile, ZIP_DEFLATED


ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


def worker_source(key):
    if not re.fullmatch(r"sb_publishable_[A-Za-z0-9_-]+", key):
        raise ValueError("A STAGING Supabase publishable key is required")
    adapter = (ROOT / "lib" / "catalog.mjs").read_text(encoding="utf-8")
    # The dashboard accepts one standalone ES module. Reuse the tested handler.
    source = re.sub(r"^export ", "", adapter, flags=re.MULTILINE)
    return source + """
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    return handleApi(request, {
      STAGING_SUPABASE_PUBLISHABLE_KEY: env.STAGING_SUPABASE_PUBLISHABLE_KEY ?? %s
    });
  }
};
""" % json.dumps(key)


def build(destination):
    if destination.suffix != ".zip" or destination.is_relative_to(DIST):
        raise ValueError("Write a .zip outside dist")
    worker = worker_source(os.environ.get("STAGING_SUPABASE_PUBLISHABLE_KEY", ""))
    subprocess.run(["node", "--check", "--input-type=module"], input=worker,
                   text=True, check=True, stderr=subprocess.DEVNULL)
    subprocess.run(["node", "build.cjs"], cwd=ROOT, check=True)
    subprocess.run(["node", "--test", *sorted((ROOT / "tests").glob("*.test.mjs"))],
                   cwd=ROOT, check=True)
    assets = [DIST / name for name in ("index.html", "_headers", "_routes.json")]
    assets += sorted((DIST / "static").glob("*"))
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as out:
        for path in assets:
            data = path.read_bytes()
            if b"sb_publishable_" in data or b"sb_secret_" in data or b"onrender.com" in data:
                raise ValueError(f"Unexpected credential or Render dependency in {path.name}")
            out.writestr(path.relative_to(DIST).as_posix(), data)
        out.writestr("_worker.js", worker)


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
