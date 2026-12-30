import os
import sys
import json
import time
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import errors

BACKEND_DIR = str(Path(__file__).resolve().parent)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from dependencies.auth import get_current_user
from routers import admin, deals, discovery, redemptions, users, verification

load_dotenv(Path(__file__).resolve().parent / ".env")
# Also read the project-root .env (the location the setup guide uses).
# load_dotenv never overrides values that are already set, so backend/.env wins.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

GEMINI_RETRY_WAITS = (1, 3)  # seconds to wait before the 2nd and 3rd attempt


def generate_json_with_retry(prompt: str):
    """Call Gemini, retrying when Google is temporarily busy (5xx errors).

    Busy spikes usually pass within seconds, so a couple of quiet retries spare
    the user from pressing the button again. Other errors are raised at once.
    """
    for wait in (*GEMINI_RETRY_WAITS, None):
        try:
            return client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config={"response_mime_type": "application/json"},
            )
        except errors.ServerError as e:
            if wait is None:
                raise
            print(f"Gemini busy ({e.code}), retrying in {wait}s")
            time.sleep(wait)

app = FastAPI(title="Munchi API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Team modules
app.include_router(deals.router, prefix="/deals", tags=["Deals"])
app.include_router(discovery.router, prefix="/discovery", tags=["Discovery"])
app.include_router(users.router, prefix="/users", tags=["Users"])
app.include_router(verification.router, prefix="/verification", tags=["Student verification"])
app.include_router(admin.router, prefix="/admin", tags=["Admin"])
app.include_router(redemptions.router, prefix="/redemptions", tags=["Redemptions"])


# AI Recipe Maker
# Login is required: every call uses our Gemini quota.
class RecipeRequest(BaseModel):
    ingredients: list[str]
    equipment: list[str]

class AdaptRecipeRequest(BaseModel):
    recipe: dict
    available_ingredients: list[str]
    missing_ingredients: list[str]
    equipment: list[str]

@app.get("/")
def health_check():
    return {
        "status": "ok",
        "service": "Munchi Backend",
        "message": "Munchi backend is running!"
    }


@app.get("/test-gemini")
def test_gemini():
    if client is None:
        return {"error": "Gemini API key not found"}

    return {"message": "Gemini client is connected!"}


@app.post("/generate-recipe", dependencies=[Depends(get_current_user)])
def generate_recipe(request: RecipeRequest):
    if client is None:
        return {"error": "Gemini API key not found"}

    prompt = f"""
    You are an intelligent cooking assistant for the Munchi food-saving app.

Generate EXACTLY 3 different simple recipes based on the user's available ingredients and cooking equipment.

Available ingredients: {", ".join(request.ingredients)}
Available cooking equipment: {", ".join(request.equipment)}

RULES:
1. The main recipe MUST be fully achievable using ONLY the Available ingredients.
2. Every ingredient in the "ingredients" list MUST come from Available ingredients.
3. Never add unavailable ingredients as required ingredients.
4. Generate 3 different recipes using creative combinations of the available ingredients.
5. You MAY suggest up to 3 additional ingredients in "missing_ingredients" to improve the recipe's flavour, texture or nutrition.
6. All suggested additional ingredients MUST be optional.
7. For each missing ingredient, explain its benefit and suggest a practical substitute if possible.
8. For each suggested substitute, explain exactly when and how to use it in the cooking instructions. Refer to the relevant step number. If no suitable substitute exists, return "None" for substitute and usage_instruction.
9. Do not assume common ingredients such as salt, sugar, oil, butter or spices are available.
10. If no additional ingredients would meaningfully improve the recipe, return an empty missing_ingredients list.
11. Only use cooking methods supported by the available equipment.
12. Keep recipes simple, affordable and suitable for university students.
13. Do not suggest recipes that cannot be prepared safely.

Return valid JSON with exactly this structure:

{{
    "recipes": [
        {{
            "recipe_name": "Recipe name",
            "description": "Short description",
            "cooking_time": "15 minutes",
            "servings": 1,
            "ingredients": [
                {{
                    "name": "Ingredient name",
                    "quantity": "Quantity"
                }}
            ],
            "missing_ingredients": [
                {{
                    "name": "Missing ingredient",
                    "substitute": "Suggested substitute or None",
                    "usage_instruction": "Explain when and how to use the substitute, referring to the relevant cooking step.",
                    "optional": true
                }}
            ],
            "instructions": [
                "Cooking step 1",
                "Cooking step 2"
            ]
        }}
    ]
}}

Return ONLY valid JSON. Do not include Markdown code blocks or explanations.
"""

    try:
        response = generate_json_with_retry(prompt)

        recipe_data = json.loads(response.text)
        return recipe_data

    except errors.ServerError as e:
        print("Gemini server error:", e)
        return {
            "error": "Our AI kitchen is busy right now. Please try again in a moment!"
        }

    except Exception as e:
        print("Recipe generation error:", e)
        return {
            "error": "Something went wrong while generating your recipe. Please try again."
        }

@app.post("/adapt-recipe", dependencies=[Depends(get_current_user)])
def adapt_recipe(request: AdaptRecipeRequest):
    if client is None:
        return {"error": "Gemini API key not found"}

    prompt = f"""
    You are an intelligent cooking assistant for Munchi.

    Adapt the original recipe using the ingredients the user has.

    Original recipe:
    {json.dumps(request.recipe)}

    Available ingredients:
    {", ".join(request.available_ingredients)}

    Missing ingredients:
    {", ".join(request.missing_ingredients)}

    Available cooking equipment:
    {", ".join(request.equipment)}

    RULES:
        1. Prioritise ingredients the user already has.
        2. Suggest practical substitutes for missing ingredients when suitable substitutes are available.
        3. Do not pretend missing ingredients are available.
        4. Clearly distinguish between required ingredients and optional ingredients.
        5. If you suggest an optional substitute, explain that the user may skip it if they do not have it.
        6. IMPORTANT: If a suggested substitute is intended to be used, you MUST include it in the "ingredients" list with its quantity.
        7. IMPORTANT: Every suggested substitute included in the ingredients list MUST also appear in the cooking instructions. State exactly which step it should be added to and how much to use.
        8. Never suggest a substitute without explaining how to use it in the cooking instructions.
        9. If an optional substitute is not used, do not include it in the ingredients list or cooking instructions. Explain in the adaptation_note that it can be skipped.
        10. Update the recipe name, quantities and cooking instructions according to the available ingredients.
        11. Keep the recipe simple and suitable for students.
        12. ONLY use the cooking equipment listed above. Do not assume the user has other equipment.
        13. Ensure that the final ingredients list matches the ingredients actually used in the cooking instructions.

    Return valid JSON with exactly these fields:

    {{
        "recipe_name": "Adapted recipe name",
        "description": "Description of the adapted recipe",
        "cooking_time": "Estimated cooking time",
        "servings": 1,
        "ingredients": [
            {{
                "name": "Ingredient name",
                "quantity": "Quantity"
            }}
        ],
        "instructions": [
            "Cooking step 1",
            "Cooking step 2"
        ],
        "adaptation_note": "Explain what changed and why"
    }}

    Return ONLY valid JSON.
    """

    try:
        response = generate_json_with_retry(prompt)

        adapted_recipe = json.loads(response.text)
        return {"recipe": adapted_recipe}

    except errors.ServerError as e:
        print("Gemini server error:", e)
        return {
            "error": "Our AI kitchen is busy right now. Please try again!"
        }

    except Exception as e:
        print("Recipe adaptation error:", e)
        return {
            "error": "Something went wrong while adapting your recipe."
        }
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
