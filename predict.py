import os
import sys
import json
import numpy as np
import tensorflow as tf
from tensorflow.keras import layers

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_PATH = os.path.join(BASE_DIR, "models", "leaf38_final.weights.h5")
CLASS_NAMES_PATH = os.path.join(BASE_DIR, "models", "class_names.json")
IMG_SIZE = (224, 224)

# Class order comes from the file saved during training
with open(CLASS_NAMES_PATH, encoding="utf-8") as f:
    CLASS_NAMES = json.load(f)


def build_model(num_classes):
    # Must match the architecture from training exactly
    aug = tf.keras.Sequential([
        layers.RandomFlip("horizontal_and_vertical"),
        layers.RandomRotation(0.2),
        layers.RandomZoom(0.2),
    ], name="augmentation")

    base = tf.keras.applications.MobileNetV2(
        input_shape=(224, 224, 3), include_top=False, weights=None
    )

    inputs = layers.Input(shape=(224, 224, 3))
    x = aug(inputs)
    x = layers.Rescaling(1./127.5, offset=-1)(x)
    x = base(x, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation="softmax")(x)
    return tf.keras.Model(inputs, outputs)


# Load once when the file is imported, not on every prediction
model = build_model(len(CLASS_NAMES))
model.load_weights(WEIGHTS_PATH)


def split_name(class_name):
    # "Tomato___Early_blight" -> ("Tomato", "Early blight")
    crop, disease = class_name.split("___")
    return crop.replace("_", " ").strip(), disease.replace("_", " ").strip()


def predict_leaf(img_path, top_k=3):
    img = tf.keras.utils.load_img(img_path, target_size=IMG_SIZE)
    arr = tf.keras.utils.img_to_array(img)
    arr = np.expand_dims(arr, axis=0)          # (224,224,3) -> (1,224,224,3)

    probs = model.predict(arr, verbose=0)[0]
    top_idx = np.argsort(probs)[::-1][:top_k]

    top = []
    for i in top_idx:
        crop, disease = split_name(CLASS_NAMES[i])
        top.append({
            "class_name": CLASS_NAMES[i],
            "crop": crop,
            "disease": disease,
            "confidence": float(probs[i]),
        })

    best = top[0]
    return {
        "label": best["class_name"],          # raw name, used as the key in diseases.json
        "crop": best["crop"],
        "disease": best["disease"],
        "is_healthy": best["disease"].lower() == "healthy",
        "confidence": best["confidence"],
        "top": top,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print('Usage: python predict.py "path/to/leaf.jpg"')
        sys.exit(1)

    result = predict_leaf(sys.argv[1])
    print(f"Prediction: {result['crop']} - {result['disease']} ({result['confidence'] * 100:.1f}%)")
    print("Top 3:")
    for t in result["top"]:
        print(f"  {t['crop']} - {t['disease']}: {t['confidence'] * 100:.1f}%")
