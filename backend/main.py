
import os
import json
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai
from google.genai import errors

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key) if api_key else None

app = FastAPI(title="Munchi API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RecipeRequest(BaseModel):
    ingredients: list[str]
    equipment: list[str]


@app.get("/")
def root():
    return {"message": "Munchi backend is running!"}


@app.get("/test-gemini")
def test_gemini():
    if client is None:
        return {"error": "Gemini API key not found"}

    return {"message": "Gemini client is connected!"}


@app.post("/generate-recipe")
def generate_recipe(request: RecipeRequest):
    if client is None:
        return {"error": "Gemini API key not found"}

    
    prompt = f"""
    You are a helpful cooking assistant for the Munchi food-saving app.

    Generate ONE simple recipe using ONLY the ingredients provided.

    Available ingredients: {", ".join(request.ingredients)}
    Available cooking equipment: {", ".join(request.equipment)}

    Only suggest recipes that can be prepared using the available equipment.

    If the ingredients are insufficient for a safe or practical recipe,
    explain what additional ingredient is needed.

    Return the recipe in valid JSON format with exactly these fields:

    {{
        "recipe_name": "Name of the recipe",
        "description": "Short description of the recipe",
        "cooking_time": "Estimated cooking time, e.g. 15 minutes",
        "servings": 1,
        "ingredients": [
            {{
                "name": "Ingredient name",
                "quantity": "Ingredient quantity"
            }}
        ],
        "instructions": [
            "First cooking step",
            "Second cooking step"
        ]
    }}

    Return ONLY valid JSON. Do not include Markdown code blocks
    or additional explanations.
    """


    
    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config={
                "response_mime_type": "application/json"
            }
        )

        recipe_data = json.loads(response.text)

        return {"recipe": recipe_data}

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


    return {"recipe": recipe_data}
