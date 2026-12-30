# Builds the Firefox (Android + desktop) and Safari (iPhone) copies of the helper from the Chrome code.
# Run:  python build-browsers.py
# Out:  store/firefox/  + store/engagement-assistant-helper-firefox-<ver>.zip
#       store/safari-source/   (convert on a Mac, see store/IPHONE-HOW-TO.txt)
import json, shutil, zipfile
from pathlib import Path

HERE = Path(__file__).parent
FILES = ["app-bridge.js", "bg.js", "li-main.js", "linkedin-fill.js", "linkedin-find.js", "score.js"]
base = json.loads((HERE / "manifest.json").read_text(encoding="utf-8"))
ver = base["version"]

def copy_into(out):
    if out.exists(): shutil.rmtree(out)
    (out / "icons").mkdir(parents=True)
    for f in FILES: shutil.copy(HERE / f, out / f)
    for ic in (HERE / "icons").glob("*.png"): shutil.copy(ic, out / "icons" / ic.name)

def variant(extra_desc):
    m = json.loads(json.dumps(base))
    m["background"] = {"scripts": ["bg.js"]}  # Firefox and Safari run background scripts, not service workers
    # LinkedIn's phone site lives on www.linkedin.com too; keep the same pages.
    return m

# Firefox: desktop + Android
ff = variant("")
ff["browser_specific_settings"] = {
    "gecko": {
        "id": "helper@engagement-assistant.app",
        "strict_min_version": "128.0",
        "data_collection_permissions": {"required": ["websiteContent"]},
    },
    "gecko_android": {"strict_min_version": "128.0"},
}
out = HERE / "store" / "firefox"
copy_into(out)
(out / "manifest.json").write_text(json.dumps(ff, indent=2), encoding="utf-8")
z = HERE / "store" / f"engagement-assistant-helper-firefox-{ver}.zip"
with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
    for p in sorted(out.rglob("*")):
        if p.is_file(): zf.write(p, p.relative_to(out).as_posix())
print("Firefox:", z.name)

# Safari (iPhone): same code; Apple's converter on a Mac wraps it in an app.
sf = variant("")
out = HERE / "store" / "safari-source"
copy_into(out)
(out / "manifest.json").write_text(json.dumps(sf, indent=2), encoding="utf-8")
print("Safari source:", out)
