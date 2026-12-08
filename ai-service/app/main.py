from fastapi import FastAPI

app = FastAPI(title="Kurokaze AI", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {"status": "ok", "service": "kurokaze-ai", "model_ready": False}
