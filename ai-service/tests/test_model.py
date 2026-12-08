import unittest
from app.model import build_model, predict
from app.dataset import DATA, load_split, LABELS


class ModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rows = load_split(DATA / "intents_train.csv")
        cls.model = build_model()
        cls.model.fit([t for t, _ in rows], [y for _, y in rows])

    def test_classes(self):
        self.assertEqual(set(self.model.classes_), set(LABELS))

    def test_prediction_contract(self):
        result = predict(self.model, "Tengo 40 lucas")
        self.assertIn(result["intencion"], LABELS)
        self.assertTrue(0 <= result["confianza"] <= 1)
        self.assertIsInstance(result["requiere_aclaracion"], bool)

    def test_empty(self):
        with self.assertRaises(ValueError):
            predict(self.model, "!!!")
