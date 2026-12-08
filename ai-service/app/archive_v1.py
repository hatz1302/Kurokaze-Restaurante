"""Archive V1 locally without changing the active model."""
import hashlib
import json
import shutil
from pathlib import Path
from app.dataset import DATA
from app.model import MODEL

EXPECTED = "fd80cafabc5b22984b81664a007194beaab8592607506c03a0483028633a3382"

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def archive():
    report = MODEL.parent / "evaluation" / "report.json"
    metadata = json.loads(report.read_text(encoding="utf-8"))
    sources = {
        "intent_model.joblib": MODEL,
        "data/intents_train.csv": DATA / "intents_train.csv",
        "data/intents_test.csv": DATA / "intents_test.csv",
        **{f"evaluation/{name}": report.parent / name for name in
           ("report.json", "predictions.csv", "errors.csv", "confusion_matrix.csv")},
    }
    for name, key in (("intent_model.joblib", "model_sha256"),
                      ("data/intents_train.csv", "train_sha256"),
                      ("data/intents_test.csv", "test_sha256")):
        if digest(sources[name]) != metadata[key]:
            raise ValueError(f"Hash incompatible: {name}")
    if digest(MODEL) != EXPECTED:
        raise ValueError("El modelo no coincide con la referencia V1 aprobada")
    hashes = {name: digest(path) for name, path in sources.items()}
    out = MODEL.parent / "baseline_v1"
    if out.exists():
        for name, value in hashes.items():
            if digest(out / name) != value:
                raise ValueError(f"Archivo archivado diferente: {name}")
        if json.loads((out / "manifest.json").read_text(encoding="utf-8")) != hashes:
            raise ValueError("Manifest incompatible")
    else:
        temp = out.with_name("baseline_v1.pending")
        temp.mkdir()
        for name, source in sources.items():
            target = temp / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)
            if digest(target) != hashes[name]:
                raise ValueError(f"Error de copia: {name}")
        (temp / "manifest.json").write_text(json.dumps(hashes, indent=2), encoding="utf-8")
        temp.rename(out)
    print(f"V1 conservado: {out}")
    print(f"Archivos verificados: {len(hashes)}")
    print(f"SHA-256 modelo: {hashes['intent_model.joblib']}")

if __name__ == "__main__":
    archive()
