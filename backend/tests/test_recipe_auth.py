"""The AI recipe endpoints must only work for logged-in users.

Run from the backend folder:  python -m unittest tests.test_recipe_auth
"""

import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from dependencies.auth import CurrentUser, get_current_user  # noqa: E402
from main import app  # noqa: E402

GENERATE_BODY = {"ingredients": ["egg", "rice"], "equipment": ["Stove"]}
ADAPT_BODY = {
    "recipe": {"recipe_name": "Fried rice"},
    "available_ingredients": ["egg"],
    "missing_ingredients": ["rice"],
    "equipment": ["Stove"],
}


class RecipeAuthTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(app.dependency_overrides.clear)

        # Never call the real Gemini API from a test.
        client_patch = patch("main.client", object())
        gemini_patch = patch("main.generate_json_with_retry")
        client_patch.start()
        self.gemini = gemini_patch.start()
        self.addCleanup(patch.stopall)

    def test_login_required(self):
        for path, body in (("/generate-recipe", GENERATE_BODY), ("/adapt-recipe", ADAPT_BODY)):
            with self.subTest(path=path):
                self.assertEqual(self.client.post(path, json=body).status_code, 401)
        self.gemini.assert_not_called()

    def test_logged_in_user_gets_recipes(self):
        app.dependency_overrides[get_current_user] = lambda: CurrentUser(
            id="u1", email="a@b.c", email_confirmed=True, profile={"role": "student"}
        )
        self.gemini.return_value = SimpleNamespace(text=json.dumps({"recipes": []}))
        response = self.client.post("/generate-recipe", json=GENERATE_BODY)
        self.assertEqual((response.status_code, response.json()), (200, {"recipes": []}))

        self.gemini.return_value = SimpleNamespace(text=json.dumps({"recipe_name": "Egg"}))
        response = self.client.post("/adapt-recipe", json=ADAPT_BODY)
        self.assertEqual(
            (response.status_code, response.json()), (200, {"recipe": {"recipe_name": "Egg"}})
        )


if __name__ == "__main__":
    unittest.main()
