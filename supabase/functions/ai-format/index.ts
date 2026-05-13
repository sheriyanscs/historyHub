// supabase/functions/ai-format/index.ts

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Simple in-memory rate limit: per user, দিনে ১০ বার
const usageMap = new Map<string, { count: number; date: string }>();
const DAILY_LIMIT = 10;

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function checkRateLimit(userId: string): boolean {
  const today = todayStr();
  const entry = usageMap.get(userId);
  if (!entry || entry.date !== today) {
    usageMap.set(userId, { count: 1, date: today });
    return true;
  }
  if (entry.count >= DAILY_LIMIT) return false;
  entry.count++;
  return true;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS });
  }

  try {
    const { text, userId } = await req.json();

    if (!text || text.trim().length < 10) {
      return new Response(JSON.stringify({ error: "কিছু লেখো আগে!" }), {
        status: 400,
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    if (text.length > 8000) {
      return new Response(JSON.stringify({ error: "Content অনেক বড়। ছোট করে নাও।" }), {
        status: 400,
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    }

    if (userId && !checkRateLimit(userId)) {
      return new Response(
        JSON.stringify({ error: "আজকের limit শেষ (দিনে ১০ বার)। কাল আবার চেষ্টা করো।" }),
        { status: 429, headers: { ...CORS, "Content-Type": "application/json" } },
      );
    }

    const apiKey = Deno.env.get("MODELROUTER_API_KEY");
    if (!apiKey) throw new Error("Server configuration error");

    const aiRes = await fetch("https://api.modelrouter.app/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "groq:llama-3.1-8b-instant",
        max_tokens: 2000,
        temperature: 0.1,
        messages: [
          {
            role: "system",
            content: `You are a Markdown formatter. Your ONLY job is to reformat the given text into clean Markdown.

STRICT RULES:
- DO NOT add any new information, examples, or explanations
- DO NOT add introductions or conclusions
- DO NOT translate anything
- ONLY reformat what the user wrote — same words, same meaning
- Output clean Markdown ONLY. No preamble. No code fences.

Formatting rules:
- # for main topic, ## for subtopics, ### for sub-subtopics
- **bold** for key terms
- - bullet lists for related points
- 1. numbered lists for sequences
- > for definitions or important quotes
- Keep Bengali as-is. Do NOT translate.
- Fix obvious typos only. Never remove or add information.`,
          },
          { role: "user", content: text },
        ],
      }),
    });

    if (!aiRes.ok) {
      const err = await aiRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || `AI error ${aiRes.status}`);
    }

    const data = await aiRes.json();
    const markdown = data.choices?.[0]?.message?.content?.trim();
    if (!markdown) throw new Error("AI থেকে কোনো response আসেনি");

    return new Response(JSON.stringify({ markdown }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
