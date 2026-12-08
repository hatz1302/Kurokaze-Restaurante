import csv
import hashlib
import json
import joblib
import numpy as np
import sklearn
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_validate
from app.dataset import DATA, LABELS, validate
from app.model import MODEL, build_model, load_model, predict


def summarize(expected, predicted):
    return {
        "accuracy": float(accuracy_score(expected, predicted)),
        "classification": classification_report(expected, predicted, labels=list(LABELS),
                                                 output_dict=True, zero_division=0),
        "confusion_matrix": confusion_matrix(expected, predicted, labels=list(LABELS)).tolist(),
    }


def evaluate():
    train, test = validate()
    x, y = map(list, zip(*train))
    tx, ty = map(list, zip(*test))
    model = load_model()
    bundle = joblib.load(MODEL)
    digest = hashlib.sha256((DATA / "intents_train.csv").read_bytes()).hexdigest()
    if bundle["train_sha256"] != digest or bundle["train_count"] != len(train):
        raise ValueError("Modelo desactualizado: ejecuta app.train antes de evaluar")
    cv = cross_validate(build_model(), x, y,
                        cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=42),
                        scoring=["accuracy", "precision_macro", "recall_macro", "f1_macro"],
                        error_score="raise")
    folds = {k: {"folds": v.tolist(), "mean": float(np.mean(v)), "std": float(np.std(v))}
             for k, v in cv.items() if k.startswith("test_")}
    results = [predict(model, t) for t in tx]
    predicted = [r["intencion"] for r in results]
    report = summarize(ty, predicted)
    details = [{"texto": t, "real": a, "predicha": b["intencion"],
                "confianza": b["confianza"], "requiere_aclaracion": b["requiere_aclaracion"],
                "correcta": a == b["intencion"]} for t, a, b in zip(tx, ty, results)]
    accepted = [d for d in details if not d["requiere_aclaracion"]]
    errors = [d for d in details if not d["correcta"]]
    report.update({"labels": list(LABELS), "train_count": len(train), "test_count": len(test),
                   "sklearn_version": sklearn.__version__, "train_sha256": digest,
                   "test_sha256": hashlib.sha256((DATA / "intents_test.csv").read_bytes()).hexdigest(),
                   "model_sha256": hashlib.sha256(MODEL.read_bytes()).hexdigest(),
                   "cross_validation": folds, "threshold": 0.45,
                   "coverage": len(accepted) / len(test),
                   "accepted_accuracy": sum(d["correcta"] for d in accepted) / len(accepted) if accepted else None,
                   "errors": errors})
    out = MODEL.parent / "evaluation"
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    for name, rows in (("predictions.csv", details), ("errors.csv", errors)):
        with (out / name).open("w", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(details[0]))
            writer.writeheader()
            writer.writerows(rows)
    with (out / "confusion_matrix.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["real/predicha", *LABELS])
        writer.writerows([label, *row] for label, row in zip(LABELS, report["confusion_matrix"]))
    print("Validacion cruzada (5 folds, solo entrenamiento)")
    for key, value in folds.items():
        print(f"{key}: {value['mean']:.4f} +/- {value['std']:.4f}")
    print("Evaluacion independiente (60 ejemplos)")
    print(f"Accuracy: {report['accuracy']:.4f}")
    for key in ("precision", "recall", "f1-score"):
        print(f"{key} macro: {report['classification']['macro avg'][key]:.4f}")
    print(classification_report(ty, predicted, labels=list(LABELS), zero_division=0))
    print(f"Errores: {len(errors)} / {len(test)}")
    print(f"Cobertura: {report['coverage']:.4f}")
    print(f"Accuracy aceptadas: {report['accepted_accuracy']}")
    print(f"Reportes: {out}")


if __name__ == "__main__":
    evaluate()
