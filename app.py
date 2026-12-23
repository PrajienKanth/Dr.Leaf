import os
import json
import time
import uuid
import logging
import re
from datetime import datetime, timezone
from flask import Flask, render_template, request, redirect, url_for, flash, send_from_directory
from PIL import Image, UnidentifiedImageError

from predict import predict_leaf

app = Flask(__name__)
# Production: set SECRET_KEY to a long random value (the app refuses to start without it
# when FLASK_ENV=production). Locally a dev default is used.
IS_PROD = os.environ.get("FLASK_ENV", "").lower() == "production"
app.secret_key = os.environ.get("SECRET_KEY") or (None if IS_PROD else "dev-only-change-me")
if app.secret_key is None:
    raise RuntimeError("SECRET_KEY environment variable is required in production")
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = IS_PROD
app.config["UPLOAD_FOLDER"] = os.path.join(app.root_path, "static", "uploads")
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024    # 5 MB limit

os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("drleaf")

UPLOAD_MAX_AGE = 60 * 60        # delete uploaded photos older than 1 hour

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png"}
CONFIDENCE_THRESHOLD = 0.70     # below this, show the "not sure" warning
CLOSE_CALL_SECOND = 0.10        # "other results possible" hint: 2nd match at least this strong...
CLOSE_CALL_MAX_TOP = 0.90       # ...while the top match is below this

# Load disease information once at startup
with open(os.path.join(app.root_path, "data", "diseases.json"), encoding="utf-8") as f:
    DISEASE_INFO = json.load(f)


COND_NAMES = {
    "Cercospora leaf spot Gray leaf spot": "Gray leaf spot",
    "Haunglongbing (Citrus greening)": "Citrus greening",
    "Spider mites Two-spotted spider mite": "Spider mites",
    "Leaf blight (Isariopsis Leaf Spot)": "Leaf blight (Isariopsis leaf spot)",
    "Tomato Yellow Leaf Curl Virus": "Yellow leaf curl virus",
    "Tomato mosaic virus": "Mosaic virus",
}
CROP_NAMES = {"Cherry (including sour)": "Cherry", "Pepper, bell": "Bell pepper"}


def build_disease_cards():
    cards = []
    for key, info in DISEASE_INFO.items():
        if key == "healthy":
            continue
        crop, cond = key.split("___")
        crop = crop.replace("_", " ").strip()
        cond = cond.replace("_", " ").strip()
        cards.append({
            "crop": CROP_NAMES.get(crop, crop),
            "name": COND_NAMES.get(cond, cond),
            "type": info["type"],
            "severity": info["severity"],
            "appears_on": info["appears_on"],
            "summary": info["summary"].split(". ")[0].rstrip(".") + ".",
            "symptoms": info["symptoms"][:2],
            "image": "img/diseases/" + re.sub(r"[^a-z0-9]+", "-", key.lower()).strip("-") + ".svg",
        })
    cards.sort(key=lambda c: (c["crop"], c["name"]))
    return cards


DISEASE_CARDS = build_disease_cards()
_counts = {}
for _c in DISEASE_CARDS:
    _counts[_c["type"]] = _counts.get(_c["type"], 0) + 1
DISEASE_TYPES = sorted(_counts.items(), key=lambda kv: -kv[1])


def cleanup_uploads():
    """Remove old uploads so the server disk does not fill up."""
    now = time.time()
    try:
        for name in os.listdir(app.config["UPLOAD_FOLDER"]):
            if name == ".gitkeep":
                continue
            p = os.path.join(app.config["UPLOAD_FOLDER"], name)
            if os.path.isfile(p) and now - os.path.getmtime(p) > UPLOAD_MAX_AGE:
                os.remove(p)
    except OSError:
        log.exception("upload cleanup failed")


@app.after_request
def security_headers(resp):
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "SAMEORIGIN"
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return resp


def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route("/health")
def health():
    return {"status": "ok"}


@app.route("/")
def home():
    return render_template("index.html", diseases=DISEASE_CARDS, disease_types=DISEASE_TYPES)


@app.route("/favicon.ico")
def favicon():
    return send_from_directory(os.path.join(app.root_path, "static"), "favicon.ico",
                               mimetype="image/vnd.microsoft.icon")


@app.route("/predict", methods=["POST"])
def predict():
    file = request.files.get("leaf_image")

    if file is None or file.filename == "":
        flash("Please choose an image first.")
        return redirect(url_for("home"))

    if not allowed_file(file.filename):
        flash("Only JPG, JPEG or PNG images are allowed.")
        return redirect(url_for("home"))

    # Make sure it is really an image, not just a renamed file
    try:
        img = Image.open(file.stream)
        img.verify()
        fmt = (img.format or "").upper()
    except (UnidentifiedImageError, OSError, ValueError):
        flash("That file is not a valid image. Please upload a JPG or PNG photo.")
        return redirect(url_for("home"))
    if fmt not in ("JPEG", "PNG"):
        flash("Only JPG, JPEG or PNG images are allowed.")
        return redirect(url_for("home"))
    file.stream.seek(0)

    cleanup_uploads()
    filename = f"{uuid.uuid4().hex}.{'png' if fmt == 'PNG' else 'jpg'}"
    save_path = os.path.join(app.config["UPLOAD_FOLDER"], filename)
    file.save(save_path)

    try:
        result = predict_leaf(save_path)
        # Every healthy class shares one entry in diseases.json
        info_key = "healthy" if result["is_healthy"] else result["label"]
        info = DISEASE_INFO[info_key]
    except Exception:
        log.exception("prediction failed")
        if os.path.exists(save_path):
            os.remove(save_path)
        flash("Sorry, something went wrong while analysing the image. Please try another photo.")
        return redirect(url_for("home"))

    top = result["top"]
    low_confidence = result["confidence"] < CONFIDENCE_THRESHOLD
    close_call = (
        not low_confidence
        and len(top) > 1
        and top[0]["confidence"] < CLOSE_CALL_MAX_TOP
        and top[1]["confidence"] >= CLOSE_CALL_SECOND
    )

    return render_template(
        "result.html",
        result=result,
        info=info,
        low_confidence=low_confidence,
        close_call=close_call,
        image_name=filename,
        report_id=filename.split(".")[0][:8].upper(),
        report_date=datetime.now(timezone.utc).strftime("%d %B %Y, %H:%M"),
        report_iso=datetime.now(timezone.utc).isoformat(timespec="seconds"),
    )


@app.errorhandler(413)
def too_large(_e):
    flash("That image is too large. Please upload a photo under 5 MB.")
    return redirect(url_for("home"))


@app.errorhandler(404)
def not_found(_e):
    return render_template("error.html", code=404, title="Page not found",
                           message="The page you are looking for does not exist."), 404


@app.errorhandler(500)
def server_error(_e):
    return render_template("error.html", code=500, title="Something went wrong",
                           message="Please try again in a moment."), 500


if __name__ == "__main__":
    # Local development only. In production run:  gunicorn app:app
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")