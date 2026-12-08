import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
import joblib
from app.model import MODEL, load_model, predict
from app.recommend import recommend

model = None
threshold = 0.45
version = "none"

@asynccontextmanager
async def lifespan(app):
    global model, threshold, version
    model, threshold, version = None, 0.45, "none"
    candidate = MODEL.parent / "experiment_v2" / "intent_model.joblib"
    for path in (candidate, MODEL):
        if not path.is_file():
            continue
        try:
            loaded = load_model(path)
            cutoff = float(joblib.load(path).get("threshold", 0.45))
            if not 0 < cutoff <= 1:
                raise ValueError("Umbral invalido")
            model, threshold = loaded, cutoff
            version = "V2" if path == candidate else "V1"
            break
        except Exception:
            logging.exception("No se pudo cargar el modelo local")
    yield
    model = None

app = FastAPI(title="Kurokaze AI", version="0.3.0", lifespan=lifespan)

class PredictionRequest(BaseModel):
    texto: str = Field(min_length=1, max_length=500)

class Product(BaseModel):
    id: str = Field(min_length=1, max_length=100)
    nombre: str = Field(min_length=1, max_length=200)
    categoria: str = Field(max_length=100)
    descripcion: str = Field(default="", max_length=2000)
    precio: float = Field(ge=0, allow_inf_nan=False)
    disponible: bool
    limitePedido: int = Field(ge=0)

class RecommendationRequest(PredictionRequest):
    productos: list[Product] = Field(max_length=500)
    presupuesto: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    categoria: str | None = Field(default=None, max_length=100)
    limite: int = Field(default=3, ge=1, le=10)

@app.get("/health")
def health():
    return {"status":"ok","service":"kurokaze-ai","model_ready":model is not None,
            "model_version":version,"threshold":threshold}

@app.post("/predict")
def prediction(request: PredictionRequest):
    if model is None:
        raise HTTPException(503, "Modelo no disponible")
    try:
        result = predict(model, request.texto)
        result["requiere_aclaracion"] = float(model.predict_proba([request.texto])[0].max()) < threshold
        return result
    except ValueError:
        raise HTTPException(422, "Texto invalido")

@app.post("/recommend")
def recommendations(request: RecommendationRequest):
    return {"recomendaciones": recommend(request.texto, request.productos,
            request.presupuesto, request.categoria, request.limite)}
