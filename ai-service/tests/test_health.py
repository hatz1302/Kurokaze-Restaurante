import unittest

from app.main import health


class HealthTest(unittest.TestCase):
    def test_initial_status(self):
        self.assertEqual(health(), {
            "status": "ok", "service": "kurokaze-ai", "model_ready": False
        })
