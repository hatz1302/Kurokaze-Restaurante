import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from app.model import MODEL, load_model, predict

model = None


@asynccontextmanager
async def lifespan(app):
    global model
    model = None
    if MODEL.is_file():
        try:
            model = load_model()
        except Exception:
            logging.exception("No se pudo cargar el modelo local")
    yield
    model = None


app = FastAPI(title="Kurokaze AI", version="0.2.0", lifespan=lifespan)


class PredictionRequest(BaseModel):
    texto: str = Field(min_length=1, max_length=500)


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {"status": "ok", "service": "kurokaze-ai", "model_ready": model is not None}


@app.post("/predict")
def prediction(request: PredictionRequest):
    if model is None:
        raise HTTPException(503, "Modelo no disponible")
    try:
        return predict(model, request.texto)
    except ValueError:
        raise HTTPException(422, "Texto invalido")
