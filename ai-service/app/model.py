from pathlib import Path
import joblib
import sklearn
from sklearn.pipeline import Pipeline, FeatureUnion
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from app.dataset import normalize, LABELS

MODEL = Path(__file__).resolve().parents[1] / "artifacts" / "intent_model.joblib"


def build_model():
    return Pipeline([
        ("features", FeatureUnion([
            ("words", TfidfVectorizer(preprocessor=normalize, ngram_range=(1, 2))),
            ("chars", TfidfVectorizer(preprocessor=normalize, analyzer="char_wb", ngram_range=(3, 5))),
        ])),
        ("classifier", LogisticRegression(C=4.0, max_iter=2000, random_state=42)),
    ])


def load_model(path=MODEL):
    # Only load artifacts generated locally by our training script.
    bundle = joblib.load(path)
    if bundle["sklearn_version"] != sklearn.__version__:
        raise ValueError("Version de scikit-learn incompatible; reentrena el modelo")
    model = bundle["model"]
    if set(model.classes_) != set(LABELS):
        raise ValueError("Clases del modelo incompatibles")
    return model


def predict(model, text):
    if not normalize(text):
        raise ValueError("Texto invalido")
    scores = model.predict_proba([text])[0]
    index = int(scores.argmax())
    confidence = float(scores[index])
    return {"intencion": str(model.classes_[index]), "confianza": round(confidence, 4),
            "requiere_aclaracion": confidence < 0.45}
