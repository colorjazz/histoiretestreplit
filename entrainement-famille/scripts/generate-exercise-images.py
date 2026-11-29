"""Génère une illustration par exercice avec l'API Gemini (modèle image).

Usage : GEMINI_API_KEY=... python3 scripts/generate-exercise-images.py [--force] [id ...]
Les images sont écrites dans public/exercises/<id>.webp.
"""
import base64, io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "exercises")
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image")
KEY = os.environ.get("GEMINI_API_KEY", "")

STYLE = (
    "Clean minimalist technical fitness illustration of an adult performing {visual}. "
    "Show the two phases of the movement side by side separated by a thin vertical line. "
    "Flat vector style, neutral grey human figure with the target muscles ({highlight}) highlighted in muted orange, "
    "dark charcoal gym equipment, plain warm off-white background, generous margins, anatomically correct posture. "
    "No text, no labels, no numbers, no arrows, no logos, no watermark."
)

def generate(ex, force=False):
    path = os.path.join(OUT, ex["id"] + ".webp")
    if os.path.exists(path) and not force:
        return ex["id"], "skip"
    body = {
        "contents": [{"parts": [{"text": STYLE.format(**ex)}]}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "16:9"}},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    headers = {"Content-Type": "application/json"}
    if KEY:
        headers["x-goog-api-key"] = KEY
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers)
            data = json.load(urllib.request.urlopen(req, timeout=120))
            for part in data["candidates"][0]["content"]["parts"]:
                if "inlineData" in part:
                    img = Image.open(io.BytesIO(base64.b64decode(part["inlineData"]["data"]))).convert("RGB")
                    img.thumbnail((1200, 1200))
                    img.save(path, "WEBP", quality=78)
                    return ex["id"], "ok"
        except Exception as e:  # noqa: BLE001
            err = str(e)
    return ex["id"], "fail " + locals().get("err", "no image")

if __name__ == "__main__":
    args = sys.argv[1:]
    force = "--force" in args
    ids = [a for a in args if not a.startswith("--")]
    exercises = json.load(open(os.path.join(ROOT, "src", "data", "exercises.json")))
    if ids:
        exercises = [e for e in exercises if e["id"] in ids]
    os.makedirs(OUT, exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:
        for ex_id, status in pool.map(lambda e: generate(e, force), exercises):
            print(f"{ex_id}: {status}", flush=True)
