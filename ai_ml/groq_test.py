import os
from dotenv import load_dotenv
from groq import Groq


def main():
    load_dotenv()
    client = Groq(api_key=os.getenv("GROQ_API_KEY"))

    response = client.chat.completions.create(
        model="openai/gpt-oss-120b",
        messages=[{"role": "user", "content": "Reply with: Groq API is working!"}],
        temperature=0,
    )

    print(response.choices[0].message.content)


if __name__ == "__main__":
    main()
