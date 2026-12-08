"""Train-only search, confidence selection and final common holdout comparison."""
import hashlib
import json
from pathlib import Path
import joblib
import numpy as np
import sklearn
from sklearn.base import clone
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from app.dataset import LABELS
from app.dataset_v2 import validate_v2, DATA_V2
from app.model import MODEL, build_model, load_model

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def choose_threshold(probs, y, classes):
    confidence = probs.max(axis=1)
    correct = np.asarray(classes)[probs.argmax(axis=1)] == np.asarray(y)
    options = []
    for threshold in np.arange(0.30, 0.91, 0.05):
        mask = confidence >= threshold
        if mask.sum() >= 30 and correct[mask].mean() >= 0.90:
            options.append((float(mask.mean()), float(threshold)))
    return round(max(options)[1], 2) if options else 0.95

def metrics(model, x, y, threshold):
    probs = model.predict_proba(x)
    pred = model.classes_[probs.argmax(axis=1)]
    mask = probs.max(axis=1) >= threshold
    return {"accuracy": float(accuracy_score(y, pred)),
            "classification": classification_report(y, pred, labels=list(LABELS), output_dict=True, zero_division=0),
            "confusion_matrix": confusion_matrix(y, pred, labels=list(LABELS)).tolist(),
            "threshold": threshold, "coverage": float(mask.mean()),
            "accepted_accuracy": float((pred[mask] == np.asarray(y)[mask]).mean()) if mask.any() else None}

def main():
    train, test = validate_v2()
    x, y = map(list, zip(*train))
    tx, ty = map(list, zip(*test))
    out = MODEL.parent / "experiment_v2"
    if out.exists():
        raise RuntimeError("Experimento ya existe; conserva sus resultados y no reajustes usando el test")
    baseline = MODEL.parent / "baseline_v1" / "intent_model.joblib"
    before = digest(MODEL)
    if before != digest(baseline):
        raise ValueError("El modelo activo no coincide con V1")
    cv = StratifiedKFold(5, shuffle=True, random_state=42)
    base = build_model()
    grid = [
        {"features__chars": ["drop"], "features__words__ngram_range": [(1,1),(1,2)], "classifier__C": [1,4,10]},
        {"features__words": ["drop"], "features__chars__ngram_range": [(2,4),(3,5)], "classifier__C": [1,4,10]},
        {"features__words__ngram_range": [(1,1),(1,2)], "features__chars__ngram_range": [(2,4),(3,5)],
         "features__transformer_weights": [{"words":1,"chars":1},{"words":2,"chars":1},{"words":1,"chars":2}], "classifier__C": [1,4,10]}
    ]
    search = GridSearchCV(base, grid, scoring={"f1":"f1_macro","accuracy":"accuracy"}, refit="f1",
                          cv=cv, n_jobs=2, verbose=1, error_score="raise")
    search.fit(x,y)
    best = search.best_estimator_
    probs = cross_val_predict(clone(best), x,y,cv=cv,method="predict_proba",n_jobs=2)
    threshold = choose_threshold(probs,y,best.classes_)
    out.mkdir()
    joblib.dump({"model":best,"sklearn_version":sklearn.__version__,"threshold":threshold,
                 "train_count":len(train),"train_sha256":digest(DATA_V2/"intents_train.csv")},out/"intent_model.joblib")
    candidates = [{"params":p,"f1_macro":float(f),"accuracy":float(a),"f1_std":float(s)}
                  for p,f,a,s in zip(search.cv_results_["params"],search.cv_results_["mean_test_f1"],
                                     search.cv_results_["mean_test_accuracy"],search.cv_results_["std_test_f1"])]
    report = {"train_count":len(train),"test_count":len(test),"best_params":search.best_params_,
              "cv_f1_macro":float(search.best_score_), "candidates":candidates,
              "threshold_selection":"out-of-fold on training after hyperparameter selection; not independent",
              "train_sha256":digest(DATA_V2/"intents_train.csv"),"test_sha256":digest(DATA_V2/"intents_test.csv"),
              "v1":metrics(load_model(baseline),tx,ty,0.45),"v2":metrics(best,tx,ty,threshold)}
    report["active_model_unchanged"] = digest(MODEL)==before
    (out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    for key in ("v1","v2"):
        m=report[key]
        print(key, "accuracy",m["accuracy"],"f1",m["classification"]["macro avg"]["f1-score"],
              "coverage",m["coverage"],"accepted accuracy",m["accepted_accuracy"])
    print("Reporte:",out/"report.json")

if __name__ == "__main__":
    main()
