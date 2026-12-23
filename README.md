<div align="center">

<img src="docs/logo.svg" alt="Dr. Leaf AI logo" width="110">

# Dr. Leaf AI

**Upload a leaf photo. Get the crop, the disease, the confidence, and what to do next.**

![Python](https://img.shields.io/badge/Python-3.10%20%7C%203.12-3776AB?logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-MobileNetV2-FF6F00?logo=tensorflow&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-web%20app-000000?logo=flask&logoColor=white)
![Accuracy](https://img.shields.io/badge/Test%20accuracy-96.93%25-2a8a5a)
![Classes](https://img.shields.io/badge/38%20conditions-14%20crops-1f6b45)
![Deployed](https://img.shields.io/badge/Deployed%20on-Render-46E3B7?logo=render&logoColor=white)

[Live demo](#live-demo) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Run locally](#run-it-locally) · [Deploy](#deployment) · [Limitations](#limitations)

</div>

---

## Overview

Dr. Leaf AI is a Flask web app that detects plant leaf diseases from a photo. It tells you the crop, the most likely disease (or that the leaf is healthy), how confident the model is, the top 3 matches, and general guidance on symptoms, causes, treatment and prevention. A print-ready PDF report can be saved from the result page.

The model recognises **38 conditions across 14 crops**: Apple, Blueberry, Cherry, Corn, Grape, Orange, Peach, Pepper, Potato, Raspberry, Soybean, Squash, Strawberry and Tomato.

## Live demo

The app is deployed on Render. Open the link, upload a clear photo of a single leaf and you get a result in a few seconds.

<!-- Paste your Render link on the next line (remove these comment markers).
**Live app:** https://YOUR-APP-NAME.onrender.com
-->

> On Render's free plan the app sleeps after a period of inactivity, so the first request can take a minute while it wakes up.

## Features

| | |
|---|---|
| **Disease detection** | 38 classes (healthy and diseased) across 14 crops, top 3 matches with confidence |
| **Honest confidence** | Warns when confidence is below 70% or when the top two results are close |
| **Explained results** | Symptoms, causes, treatment and prevention for each condition, plus care tips for healthy leaves |
| **Verified content** | Disease text checked against university extension and TNAU sources, listed [below](#sources-and-verification) |
| **Disease library** | 26 illustrated disease cards with filters on the home page |
| **PDF report** | Document-style A4 report using the browser's print dialog |
| **Safe uploads** | Real JPEG/PNG check, 5 MB limit, photos deleted automatically after 1 hour |
| **Light and dark mode** | Responsive layout for phone and desktop |

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home page" width="88%">
</p>

<p align="center">
  <img src="docs/screenshots/result.jpg" alt="Result page with the detected disease and confidence" width="88%">
</p>

<p align="center">
  <img src="docs/screenshots/result-details.jpg" alt="Symptoms, causes, treatment, prevention and top 3 matches" width="88%">
</p>

<p align="center">
  <img src="docs/screenshots/diseases.jpg" alt="Disease library with filters" width="88%">
</p>

> The result screenshots use a sample image to show the layout. Replace them with captures from your own live app if you prefer.

## Results

**38-class model** (MobileNetV2, fine-tuned), evaluated on 5,431 images never used for training or tuning:

| Metric | Value |
|---|---|
| Test accuracy | **96.93%** |
| Macro F1 | 0.963 |
| Validation accuracy | about 97.1% |

Weakest classes (visually similar diseases):

| Class | Recall | Mostly confused with |
|---|---|---|
| Tomato Early Blight | 0.710 | Target Spot, Bacterial Spot, Late Blight |
| Corn Northern Leaf Blight | 0.796 | Cercospora (Gray) Leaf Spot |
| Tomato Mosaic Virus | 0.838 | small class (37 test images) |
| Tomato Spider Mites | 0.845 | Target Spot, Healthy |

## How it works

1. **Data:** PlantVillage colour images (54,305 photos, 38 classes), split once with a stratified 80/10/10 split.
2. **Model:** MobileNetV2 pre-trained on ImageNet, with data augmentation and a small classification head. The head is trained first, then the top 30 base layers are fine-tuned at a low learning rate. Class weights handle the imbalance (36 times between the largest and smallest class).
3. **App:** `predict.py` rebuilds the model architecture in code and loads the saved weights (this avoids Keras version mismatches). Flask serves the upload page and the result page. Disease information is read from `data/diseases.json`.

### Training workflow

```mermaid
flowchart TD
    A["PlantVillage dataset<br/>54,305 images, 38 classes"] --> B["Stratified split<br/>80 / 10 / 10"]
    B --> C["tf.data pipeline"]
    C --> D["Class weights<br/>(36x imbalance)"]
    D --> E["MobileNetV2 + augmentation<br/>+ pooling + dropout + Dense 38"]
    E --> F["Stage 1: train the head"]
    F --> G["Stage 2: fine-tune top 30 layers<br/>learning rate 1e-5"]
    G --> H["Evaluate on test set<br/>96.93% accuracy, macro F1 0.963"]
    H --> I["Save weights + class_names.json"]
```

### Prediction workflow

```mermaid
flowchart LR
    U["User uploads a leaf photo"] --> W["Web page<br/>POST /predict"]
    W --> V["Validate<br/>real JPEG/PNG, max 5 MB"]
    V --> P["predict.py<br/>resize, MobileNetV2, softmax, top 3"]
    P --> C["Confidence rules<br/>low confidence / close call"]
    C --> D["data/diseases.json<br/>symptoms, causes, treatment, prevention"]
    D --> R["Result page + PDF report"]
```

## Tech stack

| Layer | Tools |
|---|---|
| Model | TensorFlow / Keras, MobileNetV2 (transfer learning) |
| Backend | Python, Flask, Pillow, NumPy, Gunicorn |
| Frontend | Jinja templates, Bootstrap 5, Swiper, custom CSS and JavaScript |
| Training | Google Colab notebook (`notebooks/train_model.ipynb`) |
| Hosting | Render |

## Run it locally

Tested on Windows with Python 3.10 and TensorFlow 2.21 (CPU).

```
py -3.10 -m venv venv
venv\Scripts\activate
python -m pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000.

The app needs two files in the `models/` folder: `leaf38_final.weights.h5` (trained weights) and `class_names.json` (class order). Check a single image from the terminal with:

```
python predict.py "path\to\leaf.jpg"
```

## Project structure

```
Dr.Leaf/
├── app.py                 Flask app: upload, prediction, result page, /health
├── predict.py             Rebuilds the model, loads weights, returns top 3 predictions
├── requirements.txt
├── runtime.txt            Python version for the host
├── docs/                  Logo and README screenshots
├── data/diseases.json     Symptoms, causes, treatment, prevention and sources for each condition
├── models/                Trained weights and class names
├── notebooks/train_model.ipynb   Training notebook (Google Colab, 38 classes)
├── static/                CSS, JavaScript, leaf illustrations, uploads
└── templates/             index.html, result.html, error.html
```

## Deployment

The app is deployed on [Render](https://render.com) as a web service. It also has a `/health` route, so it works on similar hosts (Railway, a VPS).

1. Make sure `models/leaf38_final.weights.h5` and `models/class_names.json` are committed (the weights are about 9 MB).
2. Create a Render **Web Service** from the GitHub repo. Python version comes from `runtime.txt`.
3. **Build command:** `pip install -r requirements.txt`
4. **Start command:** `gunicorn app:app --workers 1 --threads 4 --timeout 120`. One worker is used because TensorFlow loads the model into memory once per worker.
5. **Environment variables:** `FLASK_ENV=production` and `SECRET_KEY=<long random text>`. The app refuses to start in production without a secret key.
6. TensorFlow needs roughly 1 GB of RAM, so very small free tiers may run out of memory. Using `tensorflow-cpu` instead of `tensorflow` on a Linux server saves space.
7. Uploaded photos are saved in `static/uploads/` and deleted automatically after 1 hour, so hosts with temporary disks are fine.

Before sharing widely: replace the placeholder email (`hello@drleaf.ai`) on the home page with a real one.

## Limitations

- PlantVillage photos are taken in controlled conditions (a single leaf on a plain background). Accuracy on real field photos will be lower.
- The model only knows the 14 crops and 38 conditions above. A photo of anything else is still forced into one of them, so the app shows a warning when confidence is below 70% or when the top two results are close. This threshold is a starting value, not a tuned one.
- Rare classes have very small test sets (for example 15 images for Potato healthy), so their scores are noisy.
- The disease text was checked against the extension sources listed below, but it is still general guidance. Fungicide choice, timing and rates differ by country and crop, so the app does not name doses. For real crop problems, confirm with your local agricultural extension officer (in Tamil Nadu: TNAU / your block agriculture office).
- This is not a professional diagnosis.

## Sources and verification

The text in `data/diseases.json` (summary, symptoms, causes, treatment, prevention) was compared against the pages below in November 2026. Each entry also stores its sources in a `sources` field. Points worth noting: Tomato mosaic virus tools need bleach, not alcohol; pepper bacterial spot has no yellow halo; copper sprays give limited control against copper-resistant bacteria; Isariopsis leaf spot is a minor disease.

Severity, spread risk and urgency labels are simplified summaries for learning, not official ratings. Some small items are general good practice that the pages did not state directly (for example hand washing, hilling potatoes).

**Healthy / care tips**

- [Univ. of Minnesota Extension, Managing plant diseases in the home garden](https://extension.umn.edu/garden-and-home/yard-and-garden/yard-and-garden-problems/managing-plant-diseases-in-the-home-garden)
- [Univ. of Minnesota Extension, Growing healthy vegetables](https://extension.umn.edu/planting-and-growing-guides/growing-healthy-vegetables)
- [UC IPM, Powdery mildew on vegetables (excess nitrogen)](https://ipm.ucanr.edu/home-and-landscape/powdery-mildew-on-vegetables/)

**Apple - Apple scab**

- [UMass Extension, Apple IPM: Apple scab](https://www.umass.edu/agriculture-food-environment/fruit/fact-sheets/apple-ipm-apple-scab)

**Apple - Black rot**

- [Penn State Extension, Pome fruit disease: black rot and frogeye leaf spot](https://extension.psu.edu/pome-fruit-disease-black-rot-and-frogeye-leaf-spot)

**Apple - Cedar apple rust**

- [Univ. of Illinois Extension, Cedar apple rust](https://extension.illinois.edu/plants/cedar-apple-rust)

**Cherry (including sour) - Powdery mildew**

- [MSU Extension, Powdery mildew of cherry](https://www.canr.msu.edu/ipm/diseases/powdery_mildew_of_cherry)
- [UC IPM, Cherry pest management guidelines](https://ipm.ucanr.edu/PMG/r105100411.html)

**Corn (maize) - Cercospora leaf spot Gray leaf spot**

- [Purdue Extension, Gray leaf spot (BP-56)](https://extension.purdue.edu/extmedia/BP/BP-56.html)
- [UNL CropWatch, Gray leaf spot](https://cropwatch.unl.edu/plant-disease/corn/gray-leaf-spot/)

**Corn (maize) - Common rust **

- [Iowa State Extension, Common rust](https://crops.extension.iastate.edu/common-rust)
- [Univ. of Minnesota Extension, Common rust in corn](https://extension.umn.edu/corn-pest-management/common-rust-corn)
- [TNAU Agritech, Maize common rust](https://agritech.tnau.ac.in/crop_protection/maize_disease_new/maize_4.html)

**Corn (maize) - Northern Leaf Blight**

- [Univ. of Minnesota Extension, Northern corn leaf blight](https://extension.umn.edu/corn-pest-management/northern-corn-leaf-blight)
- [TNAU Agritech, Maize leaf blight](https://agritech.tnau.ac.in/crop_protection/maize_disease_new/maize_2.html)

**Grape - Black rot**

- [UMass Extension, Grape IPM: Black rot](https://www.umass.edu/agriculture-food-environment/fruit/fact-sheets/grape-ipm-black-rot)
- [Univ. of Maine Extension, Black rot of grape](https://extension.umaine.edu/ipm/ipddl/publications/5106e/)

**Grape - Esca (Black Measles)**

- [UC IPM, Esca (Black measles) of grape](https://ipm.ucanr.edu/agriculture/grape/esca-black-measles/)

**Grape - Leaf blight (Isariopsis Leaf Spot)**

- [Univ. of Kentucky, Scouting guide: Leaf spots (grapes)](https://fruitscout.mgcafe.uky.edu/leaf-spots-grapes)
- [NARO Japan, Plant disease database: Isariopsis leaf spot](https://www.gene.affrc.go.jp/databases-micro_pl_diseases_detail_en.php?id=6104)

**Orange - Haunglongbing (Citrus greening)**

- [UF/IFAS, Citrus greening (CG086)](https://ask.ifas.ufl.edu/publication/CG086)

**Peach - Bacterial spot**

- [MSU Extension, Bacterial spot of peach and plum](https://www.canr.msu.edu/ipm/agriculture/fruit/bacterial_spot_of_peach_and_plum)

**Pepper, bell - Bacterial spot**

- [Univ. of Minnesota Extension, Bacterial spot of tomato and pepper](https://extension.umn.edu/disease-management/bacterial-spot-tomato-and-pepper)
- [UC IPM, Pepper bacterial leaf spot](https://ipm.ucanr.edu/PMG/r604100311.html)

**Potato - Early blight**

- [NDSU Extension, Early blight in potato (PP1892)](https://www.ndsu.edu/agriculture/ag-hub/publications/early-blight-potato)

**Potato - Late blight**

- [TNAU Agritech, Potato late blight](https://agritech.tnau.ac.in/crop_protection/potato_phdiseases_4.html)
- [UC IPM, Potato late blight](https://ipm.ucanr.edu/agriculture/potato/late-blight/)
- [NDSU Extension, Late blight of potato](https://www.ndsu.edu/agriculture/extension/publications/late-blight-potato)

**Squash - Powdery mildew**

- [UC IPM, Powdery mildew on vegetables](https://ipm.ucanr.edu/home-and-landscape/powdery-mildew-on-vegetables/)
- [UC IPM, Cucurbits powdery mildew](https://ipm.ucanr.edu/agriculture/cucurbits/powdery-mildew)

**Strawberry - Leaf scorch**

- [NC State Extension, Leaf scorch of strawberry](https://content.ces.ncsu.edu/leaf-scorch-of-strawberry)

**Tomato - Bacterial spot**

- [Univ. of Minnesota Extension, Bacterial spot of tomato and pepper](https://extension.umn.edu/disease-management/bacterial-spot-tomato-and-pepper)

**Tomato - Early blight**

- [TNAU Agritech, Tomato early blight](https://agritech.tnau.ac.in/crop_protection/tomato_diseases_2.html)
- [Univ. of Minnesota Extension, Early blight of tomato](https://extension.umn.edu/diseases/early-blight-tomato)

**Tomato - Late blight**

- [TNAU Agritech, Tomato late blight](https://agritech.tnau.ac.in/crop_protection/tomato_diseases_8.html)
- [NDSU Extension, Late blight of potato](https://www.ndsu.edu/agriculture/extension/publications/late-blight-potato)

**Tomato - Leaf Mold**

- [Univ. of Minnesota Extension, Tomato leaf mold](https://extension.umn.edu/disease-management/tomato-leaf-mold)

**Tomato - Septoria leaf spot**

- [Univ. of Illinois Extension, Septoria leaf spot of tomato](https://extension.illinois.edu/plant-problems/septoria-leaf-spot-tomato)

**Tomato - Spider mites Two-spotted spider mite**

- [UConn IPM, Tomato spider mites](https://ipm.cahnr.uconn.edu/tomato-spider-mites/)

**Tomato - Target Spot**

- [UF/IFAS, Target spot of tomato (PP351)](https://ask.ifas.ufl.edu/publication/PP351/pdf)

**Tomato - Tomato Yellow Leaf Curl Virus**

- [UF/IFAS, Tomato yellow leaf curl virus (IN695)](https://ask.ifas.ufl.edu/publication/IN695)

**Tomato - Tomato mosaic virus**

- [Univ. of Kentucky Extension, Tobamoviruses (PPFS-GH-08)](https://plantpathology.mgcafe.uky.edu/files/ppfs-gh-08.pdf)

## Dataset

PlantVillage dataset (Hughes and Salathe, 2015), used through the Kaggle copy `abdallahalidev/plantvillage-dataset`.
