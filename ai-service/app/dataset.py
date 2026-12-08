import csv
import re
import unicodedata
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
LABELS = ("saludo", "recomendacion", "presupuesto", "preferencias",
          "ingredientes", "precio", "disponibilidad", "categorias",
          "combinacion", "pedido_grupal", "despedida", "fuera_de_contexto")


def normalize(text):
    text = unicodedata.normalize("NFKD", text.casefold())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(re.findall(r"[^\W_]+", text))


def load_split(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != ["texto", "intencion"]:
            raise ValueError(f"{path.name}: columnas incorrectas")
        rows = []
        for line, row in enumerate(reader, 2):
            if None in row or not row["texto"] or not normalize(row["texto"]) or row["intencion"] not in LABELS:
                raise ValueError(f"{path.name}:{line}: fila invalida")
            rows.append((row["texto"], row["intencion"]))
        return rows


def validate(data_dir=DATA):
    train = load_split(data_dir / "intents_train.csv")
    test = load_split(data_dir / "intents_test.csv")
    seen = set()
    for text, label in train + test:
        key = normalize(text)
        if key in seen:
            raise ValueError(f"Texto duplicado: {text}")
        seen.add(key)
    for rows, expected in ((train, 20), (test, 5)):
        if Counter(label for _, label in rows) != Counter({label: expected for label in LABELS}):
            raise ValueError("Distribucion de clases incorrecta")
    return train, test


if __name__ == "__main__":
    train, test = validate()
    print("Dataset valido")
    print(f"Entrenamiento: {len(train)}")
    print(f"Evaluacion: {len(test)}")
    print(f"Total: {len(train) + len(test)}")
    print("Intencion | train | test")
    for label in LABELS:
        print(f"{label} | {sum(y == label for _, y in train)} | {sum(y == label for _, y in test)}")
    print("Sin duplicados normalizados ni etiquetas invalidas")
