
import os
from dotenv import load_dotenv
from groq import Groq

# Load environment variables from .env
load_dotenv()

# Check whether API key exists
api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY not found. Check your .env file.")

# Connect to Groq
client = Groq(api_key=api_key)

print("Connecting to Groq...")

try:
    response = client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[
            {
                "role": "system",
                "content": "You are a helpful travel planning assistant."
            },
            {
                "role": "user",
                "content": "Suggest three ways to make a group trip to Munnar more comfortable."
            }
        ],
        temperature=0.2,
        max_completion_tokens=500
    )

    answer = response.choices[0].message.content

    print("\nSUCCESS! Groq responded.")
    print("\nAI RESPONSE:")
    print(answer)

    print("\nMODEL:", response.model)
    print("PROMPT TOKENS:", response.usage.prompt_tokens)
    print("COMPLETION TOKENS:", response.usage.completion_tokens)

except Exception as e:
    print("\nGROQ REQUEST FAILED")
    print(type(e).__name__, str(e))
