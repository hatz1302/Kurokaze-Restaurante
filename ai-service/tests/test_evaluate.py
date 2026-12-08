import unittest
from app.dataset import LABELS
from app.evaluate import summarize


class EvaluationTest(unittest.TestCase):
    def test_perfect(self):
        result = summarize(list(LABELS), list(LABELS))
        self.assertEqual(result["accuracy"], 1.0)
        self.assertEqual(result["classification"]["macro avg"]["f1-score"], 1.0)

    def test_confusion_orientation(self):
        result = summarize([LABELS[0], LABELS[1]], [LABELS[1], LABELS[1]])
        self.assertEqual(result["accuracy"], 0.5)
        self.assertEqual(result["confusion_matrix"][0][1], 1)
        self.assertEqual(result["confusion_matrix"][1][1], 1)
        self.assertEqual(sum(map(sum, result["confusion_matrix"])), 2)
