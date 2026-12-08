# Kurokaze AI — IA.2

Servicio interno independiente. Python 3.12 recomendado (3.13 también previsto). No accede a MongoDB ni modifica pedidos. Todavía no contiene un modelo entrenado.

Desde PowerShell, en la raíz del repositorio:

```powershell
cd ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Si tienes Python 3.13, usa `py -3.13` al crear el entorno. No necesitas activar el entorno ni cambiar la política de PowerShell.

GET http://127.0.0.1:8000/health devuelve `status: ok`, `service: kurokaze-ai`, `model_ready: false`. Swagger: http://127.0.0.1:8000/docs. No exponer este servicio a la red. Detener con Ctrl+C.

Las dependencias tienen rangos iniciales; se fijarán versiones reproducibles tras validar la instalación. El entrenamiento y la integración con Express son etapas posteriores.
