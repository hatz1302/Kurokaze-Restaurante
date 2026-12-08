from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from app.dataset import normalize

def recommend(text, products, budget=None, category=None, limit=3):
    eligible = [p for p in products if p.disponible and p.limitePedido > 0
                and (budget is None or p.precio <= budget)
                and (category is None or normalize(p.categoria) == normalize(category))]
    if not eligible or not normalize(text):
        return []
    documents = [f"{p.nombre} {p.categoria} {p.descripcion}" for p in eligible]
    vectorizer = TfidfVectorizer(preprocessor=normalize, ngram_range=(1,2), token_pattern=r"(?u)\b\w+\b")
    matrix = vectorizer.fit_transform(documents)
    scores = cosine_similarity(vectorizer.transform([text]), matrix)[0]
    ranked = sorted(zip(eligible, scores), key=lambda pair: (-pair[1], pair[0].precio, pair[0].id))
    return [{"id":p.id,"nombre":p.nombre,"precio":p.precio,"categoria":p.categoria,
             "similitud":round(float(score),4)} for p,score in ranked[:limit] if score > 0]
