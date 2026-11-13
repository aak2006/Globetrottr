
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq

from .comfort_rules import generate_comfort_suggestions


ROOT_DIR = Path(__file__).resolve().parents[2]
PROMPT_FILE = ROOT_DIR / "prompts" / "comfort-suggestions.md"

load_dotenv(ROOT_DIR / ".env")


def generate_ai_suggestions(analysis):
    """
    Generate AI suggestions using Groq.
    If the API fails, use deterministic offline suggestions.
    """

    try:
        api_key = os.getenv("GROQ_API_KEY")

        if not api_key:
            raise ValueError("Groq API key unavailable.")

        if not PROMPT_FILE.exists():
            raise FileNotFoundError("Comfort prompt file not found.")

        with open(PROMPT_FILE, "r", encoding="utf-8") as file:
            system_prompt = file.read()

        client = Groq(api_key=api_key)

        response = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": json.dumps(analysis)
                }
            ],
            temperature=0.2,
            max_completion_tokens=700,
            response_format={"type": "json_object"}
        )

        content = response.choices[0].message.content
        result = json.loads(content)

        # Validate the AI response.
        if not isinstance(result, dict):
            raise ValueError("AI response must be a JSON object.")

        if result.get("comfort_risk") != analysis["comfort_risk"]:
            raise ValueError("AI changed the calculated comfort risk.")

        if not isinstance(result.get("explanation"), str):
            raise ValueError("Invalid AI explanation.")

        suggestions = result.get("suggestions")

        if (
            not isinstance(suggestions, list)
            or not 3 <= len(suggestions) <= 5
            or not all(
                isinstance(item, str) and item.strip()
                for item in suggestions
            )
        ):
            raise ValueError("Invalid AI suggestions.")

        result["source"] = "groq_ai"
        return result

    except Exception as error:
        print(f"\nAI unavailable: {type(error).__name__}: {error}")
        print("Using offline comfort suggestions.")

        fallback = generate_comfort_suggestions(analysis)

        return {
            "comfort_risk": fallback["comfort_risk"],
            "explanation": (
                "AI recommendations are temporarily unavailable. "
                "Here are rule-based suggestions based on the "
                "calculated route comfort risk."
            ),
            "suggestions": fallback["suggestions"],
            "disclaimer": fallback["disclaimer"],
            "source": "offline_fallback"
        }
