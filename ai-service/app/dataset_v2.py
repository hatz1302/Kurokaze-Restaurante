"""Validate V2 without fitting any model."""
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path
import hashlib
import json
from app.dataset import DATA, LABELS, load_split, normalize, validate

DATA_V2 = DATA / "v2"

def validate_v2(data_dir=DATA_V2, original_dir=DATA):
    old_train, old_test = validate(original_dir)
    train = load_split(data_dir / "intents_train.csv")
    test = load_split(data_dir / "intents_test.csv")
    for rows, count in ((train, 80), (test, 20)):
        if Counter(y for _, y in rows) != Counter({y: count for y in LABELS}):
            raise ValueError("Distribucion V2 incorrecta")
    if not set(old_train).issubset(set(train)):
        raise ValueError("Faltan ejemplos originales de entrenamiento")
    seen = {normalize(t) for t, _ in old_test}
    for t, _ in train + test:
        key = normalize(t)
        if key in seen:
            raise ValueError(f"Duplicado o fuga exacta: {t}")
        seen.add(key)
    return train, test

def audit(train, test):
    # Heuristic only: lexical similarity is not proof of semantic independence.
    normalized = [(normalize(t), t, y) for t, y in train]
    flags = []
    for text, label in test:
        key = normalize(text)
        for other, raw, other_label in normalized:
            if min(len(key), len(other)) / max(len(key), len(other)) < 0.85:
                continue
            score = SequenceMatcher(None, key, other, autojunk=False).ratio()
            if score >= 0.90:
                flags.append({"test": text, "train": raw, "test_label": label,
                              "train_label": other_label, "similarity": round(score, 4)})
    return flags

def main():
    train, test = validate_v2()
    flags = audit(train, test)
    out = DATA.parent / "artifacts" / "dataset_v2_audit"
    out.mkdir(parents=True, exist_ok=True)
    report = {"train_count": len(train), "test_count": len(test),
              "train_distribution": dict(Counter(y for _, y in train)),
              "test_distribution": dict(Counter(y for _, y in test)),
              "sha256": {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                         for p in (DATA_V2 / "intents_train.csv", DATA_V2 / "intents_test.csv")},
              "near_duplicates": flags}
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Entrenamiento: {len(train)} | Evaluacion: {len(test)} | Total: {len(train)+len(test)}")
    for label in LABELS:
        print(f"{label}: 80 / 20")
    print("Sin duplicados normalizados ni reutilizacion del test V1")
    print(f"Pares similares para revision: {len(flags)}")
    print(f"Reporte: {out / 'report.json'}")

if __name__ == "__main__":
    main()
