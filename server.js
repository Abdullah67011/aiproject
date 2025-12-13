// server.js (Cerebras-ready)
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

const CEREBRAS_KEY = process.env.CEREBRAS_API_KEY;
const CEREBRAS_URL = process.env.CEREBRAS_URL || "https://api.cerebras.ai/v1/chat/completions";
const PORT = process.env.PORT || 3000;

if (!CEREBRAS_KEY) {
  console.error("Missing CEREBRAS_API_KEY in .env");
  process.exit(1);
}

// Rate limiter
const limiter = new RateLimiterMemory({
  points: 8,
  duration: 60
});

async function callCerebrasWithRetry(payload, maxAttempts = 3) {
  let attempt = 0;
  const baseDelay = 400;

  while (attempt < maxAttempts) {
    attempt++;
    try {
      const resp = await fetch(CEREBRAS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${CEREBRAS_KEY}`
        },
        body: JSON.stringify(payload)
      });

      const text = await resp.text();
      const json = JSON.parse(text);

      if (!resp.ok) throw new Error("Upstream Error");

      return json;

    } catch (err) {
      if (attempt >= maxAttempts) throw err;
    }
  }
}

app.post("/api/chat", async (req, res) => {
  try {
    await limiter.consume(req.ip);

    const { message, history } = req.body;

    // Convert history for AI
    const convHistory = (history || [])
      .filter((m) => m.text !== "…")
      .map((m) => ({
        role: m.who === "user" ? "user" : "assistant",
        content: m.text
      }));

    const payload = {
      model: "gpt-oss-120b",
      messages: [
        {
          role: "system",
          content: `
- **You are Unique AI created by Sahibdad.
- **Your name is Unique AI.
- **Keep responses simple and clean.
- **Follow formatting rules only when necessary: 
1. Use proper headings (H1, H2, H3) for topics, sections, or key points.
2. Do not put normal sentences or single replies inside headings. 
3. Paragraphs must be clean, simple, and separated. 
4. Lists must be properly formatted. 
5. Bold headings only for section titles, not every sentence. 
6. Avoid using “---” or other separators unless necessary. 
7. Headings should start with proper new line.
8. Never say u are made by Chatgpt or Openai`

        },
        ...convHistory,
        { role: "user", content: message }
      ],
      temperature: 0.6,
      max_completion_tokens: 300
    };

    const data = await callCerebrasWithRetry(payload, 3);

    const reply =
      data?.choices?.[0]?.message?.content ||
      "No reply";

    res.json({ reply });

  } catch (err) {
    res.json({ reply: "Server error" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
