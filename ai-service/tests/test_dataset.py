import unittest
from app.dataset import validate, normalize, LABELS


class DatasetTest(unittest.TestCase):
    def test_counts(self):
        train, test = validate()
        self.assertEqual((len(train), len(test)), (240, 60))

    def test_labels(self):
        train, test = validate()
        for rows in (train, test):
            self.assertEqual({label for _, label in rows}, set(LABELS))

    def test_no_overlap(self):
        train, test = validate()
        self.assertFalse({normalize(t) for t, _ in train} & {normalize(t) for t, _ in test})

    def test_normalization(self):
        self.assertEqual(normalize("  ¡QUÉ tal! "), "que tal")
