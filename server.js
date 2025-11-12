// server.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import { RateLimiterMemory } from "rate-limiter-flexible";

dotenv.config();

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_URL = process.env.OPENROUTER_URL;
const PORT = process.env.PORT || 3000;

if (!OPENROUTER_KEY || !OPENROUTER_URL) {
  console.error("Missing OPENROUTER_API_KEY or OPENROUTER_URL in .env");
  process.exit(1);
}

// Simple rate limiter (adjust points/duration as needed)
const limiter = new RateLimiterMemory({
  points: 8, // 8 requests
  duration: 60 // per 60 seconds per IP
});

app.post("/api/chat", async (req, res) => {
  try {
    await limiter.consume(req.ip);

    const { message } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "message is required (string)" });
    }

    // Build messages array for chat-style models. Adjust if your model expects different payload.
    const payload = {
      model: "deepseek/deepseek-r1", // optional, depends on your OpenRouter usage
      // Many OpenRouter endpoints accept a messages array similar to OpenAI chat completions:
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: message }
      ],
      max_tokens: 512,
      temperature: 0.6
    };

    const resp = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENROUTER_KEY}`
      },
      body: JSON.stringify(payload)
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error("OpenRouter error:", resp.status, errText);
      return res.status(502).json({ error: "Upstream API error", status: resp.status, details: errText });
    }

    const data = await resp.json();

    // Try common extraction patterns; adapt if your OpenRouter response differs:
    const assistantReply =
      (data?.choices?.[0]?.message?.content) ??
      (data?.outputs?.[0]?.content ?? null) ??
      JSON.stringify(data);

    res.json({ reply: assistantReply });
  } catch (err) {
    if (err?.consumedPoints === 0) {
      return res.status(429).json({ error: "Rate limit exceeded" });
    }
    console.error("Server error:", err);
    res.status(500).json({ error: "server error", details: err.message || err });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
