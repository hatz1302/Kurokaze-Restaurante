from collections import Counter
import hashlib
import joblib
import sklearn
from app.dataset import DATA, LABELS, load_split, normalize
from app.model import MODEL, build_model


def train():
    source = DATA / "intents_train.csv"
    rows = load_split(source)
    if Counter(y for _, y in rows) != Counter({label: 20 for label in LABELS}):
        raise ValueError("Distribucion de entrenamiento incorrecta")
    if len({normalize(t) for t, _ in rows}) != len(rows):
        raise ValueError("Duplicados de entrenamiento")
    texts, labels = zip(*rows)
    model = build_model()
    model.fit(list(texts), list(labels))
    MODEL.parent.mkdir(parents=True, exist_ok=True)
    temporary = MODEL.with_suffix(".tmp")
    joblib.dump({"model": model, "sklearn_version": sklearn.__version__,
                 "train_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
                 "train_count": len(rows)}, temporary)
    temporary.replace(MODEL)
    print(f"Entrenamiento completado: {len(rows)} ejemplos, {len(model.classes_)} clases")
    print(f"Scikit-learn: {sklearn.__version__}")
    print(f"Modelo guardado: {MODEL}")


if __name__ == "__main__":
    train()
