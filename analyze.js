// Netlify serverless function: /api/analyze
// Holds the Groq API key server-side (never exposed to the browser) and
// forwards the grounding-evaluation prompt to Groq's Llama model.
//
// Setup:
//   1. In Netlify: Site settings -> Environment variables -> add GROQ_API_KEY
//   2. This file goes in: netlify/functions/analyze.js
//   3. The redirect in netlify.toml maps /api/analyze -> this function

exports.handler = async (event) => {
  // Only allow POST
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return { statusCode: 500, body: JSON.stringify({ error: "Server not configured" }) };
  }

  let prompt;
  try {
    prompt = JSON.parse(event.body).prompt;
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Bad request" }) };
  }
  if (!prompt || prompt.length > 8000) {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid prompt" }) };
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        temperature: 0,
        max_tokens: 1000,
        messages: [
          { role: "system", content: "You are a strict grounding evaluator. Respond only with valid JSON, no markdown." },
          { role: "user", content: prompt },
        ],
      }),
    });

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || "";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ error: "Upstream error" }) };
  }
};
