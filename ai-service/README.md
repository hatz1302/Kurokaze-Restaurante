# Kurokaze AI

Servicio FastAPI interno, sin acceso directo a MongoDB. Express suministra el catálogo público. El modelo V2 usa TF-IDF de palabras y caracteres y regresión logística; el recomendador usa similitud del coseno.

## Windows

Desde la raíz:

```powershell
cd ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Usar la versión de Python compatible con las dependencias instaladas. Si ya existe el entorno, no es necesario recrearlo.

## Primera instalación: generar V2

Después de instalar las dependencias, desde ai-service, ejecutar estos comandos en una instalación nueva sin artefactos:

```powershell
.\.venv\Scripts\python.exe -m app.train
New-Item -ItemType Directory -Force artifacts/baseline_v1
Copy-Item artifacts/intent_model.joblib artifacts/baseline_v1/intent_model.joblib
.\.venv\Scripts\python.exe -m app.optimize_v2
```

El último comando realiza búsqueda de hiperparámetros y puede tardar varios minutos. No repetir si ya existe artifacts/experiment_v2; conservar el modelo y reporte existentes. Iniciar Uvicorn después del entrenamiento y comprobar /health. No hace falta activar el entorno virtual si se usa su python.exe directamente.

## Modelo y endpoints

- GET /health: comprobar model_ready, model_version y threshold.
- POST /predict: texto de hasta 500 caracteres.
- POST /recommend: texto, catálogo, presupuesto y categoría opcionales.
- Swagger: http://127.0.0.1:8000/docs.

FastAPI busca primero artifacts/experiment_v2/intent_model.joblib y después artifacts/intent_model.joblib (V1). Los artefactos son locales e ignorados por Git. Una instalación nueva necesita generar o recuperar el artefacto V2 confiable antes de demostrar el clasificador. No cargar archivos joblib de procedencia desconocida. El comando app.train corresponde al entrenamiento original V1, no al V2.

V2: 960 ejemplos de entrenamiento, 240 de evaluación independiente, doce intenciones. Conservar los reportes locales y no ajustar hiperparámetros con el conjunto de evaluación. Las métricas del clasificador no equivalen a métricas del sistema híbrido.

Gemini se configura exclusivamente en backend/.env. No publicar claves ni exponer FastAPI a Internet. El catálogo sigue disponible si el asistente no funciona.
