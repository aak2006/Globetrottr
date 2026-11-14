import os
from dotenv import load_dotenv
from groq import Groq


def main():
    # Load environment variables
    load_dotenv()

    # Get API key
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        print("API key not found. Check your .env file.")
    else:
        client = Groq(api_key=api_key)
        print("Groq client initialized successfully!")


if __name__ == "__main__":
    main()
