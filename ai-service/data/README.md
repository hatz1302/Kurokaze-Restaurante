# Dataset de intenciones v1

300 frases sintéticas redactadas para Kurokaze, no conversaciones reales. CSV UTF-8 con columnas texto,intencion. 12 clases, 20 ejemplos de entrenamiento y 5 de evaluación por clase. Separación fija 240/60 (80/20), redactada por separado, sin duplicados normalizados. No garantiza ausencia de paráfrasis ni representatividad de clientes reales.

Desde ai-service ejecutar `python -m app.dataset` y `python -m unittest discover -s tests -v` usando el entorno virtual. No entrenar ni ajustar hiperparámetros con intents_test.csv; usar validación cruzada únicamente en intents_train.csv. Reservar test para evaluación final. Las frases ambiguas o de múltiples intenciones requerirán contexto posterior. Las etiquetas no autorizan operaciones ni garantizan seguridad. No almacenar datos personales ni conversaciones reales sin autorización.
