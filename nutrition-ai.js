// The personal settings are the only source of user-supplied keys. Never include a key in a URL or an error.
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GROQ_MODEL = "openai/gpt-oss-120b";
const providers = ["gemini", "groq", "openrouter"];
const labels = { gemini: "Google Gemini", groq: "Groq", openrouter: "OpenRouter" };

export function readAiJson(raw) {
  const text = String(raw || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid JSON object");
  return data;
}

function failure(code, message) { return Object.assign(new Error(message), { code }); }
function providerFailure(response, body) {
  const err = body?.error;
  const reasons = Array.isArray(err?.details) ? err.details.map((item) => item?.reason) : [];
  if (reasons.includes("API_KEY_INVALID") || err?.code === "invalid_api_key" || response.status === 401)
    return failure("key", "המפתח נדחה. בדוק את המפתח בהגדרות הספק.");
  if (response.status === 429 || err?.status === "RESOURCE_EXHAUSTED")
    return failure("quota", "מכסת השימוש או קצב הבקשות הוגבלו. בדוק את המכסה אצל הספק.");
  if (response.status === 403 || reasons.some((reason) => typeof reason === "string" && (reason.startsWith("API_KEY_") || reason === "SERVICE_DISABLED")))
    return failure("access", "הגישה נדחתה. בדוק הרשאות פרויקט והגבלות מפתח אצל הספק.");
  if (response.status === 404) return failure("model", "המודל אינו זמין למפתח או לפרויקט הזה.");
  if (response.status === 402) return failure("billing", "הספק דיווח על מגבלת חיוב או יתרה.");
  if (response.status >= 500) return failure("unavailable", "הספק לא זמין כרגע. נסה שוב מאוחר יותר.");
  return failure("request", `הספק דחה את הבקשה (HTTP ${response.status}).`);
}

async function postJson(fetcher, url, headers, body) {
  const signal = AbortSignal.timeout(20000);
  let response, data;
  try {
    response = await fetcher(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body), signal, redirect: "error", referrerPolicy: "strict-origin-when-cross-origin" });
    data = await response.json().catch(() => null);
  } catch {
    throw signal.aborted ? failure("timeout", "תם זמן ההמתנה לספק.")
      : failure("network", "לא ניתן להתחבר לספק. בדוק חיבור והגבלות דפדפן.");
  }
  if (signal.aborted) throw failure("timeout", "תם זמן ההמתנה לספק.");
  if (!response.ok) throw providerFailure(response, data);
  return data;
}

export function testProvider(provider) { return providers.includes(provider) ? provider : "gemini"; }
export const providerLabel = (provider) => labels[provider];

export async function requestNutritionAi(cfg, systemPrompt, userPrompt, {
  imageBase64 = null, jsonOutput = false, validate = null, only = null, fetcher = globalThis.fetch, stillCurrent = () => true
} = {}) {
  const order = imageBase64 ? ["gemini"] : only ? [only] :
    providers.includes(cfg.provider) ? [cfg.provider, ...providers.filter((p) => p !== cfg.provider)] : providers;
  if (!order.some((p) => cfg[p])) {
    const text = (only || imageBase64)
      ? `אין מפתח פעיל ל-${labels[order[0]]}.` : "אין מפתח AI פעיל. שמור מפתח בהגדרות ה-AI.";
    throw failure("missing", text);
  }
  const notes = [];
  for (const provider of order) {
    if (!stillCurrent()) throw failure("stale", "החשבון השתנה. הפעולה הופסקה.");
    if (!cfg[provider]) { notes.push(`${labels[provider]}: אין מפתח פעיל.`); continue; }
    try {
      let raw, engine;
      if (provider === "gemini") {
        const parts = [{ text: userPrompt }];
        if (imageBase64) parts.push({ inlineData: { mimeType: "image/jpeg", data: imageBase64 } });
        const data = await postJson(fetcher, `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
          { "x-goog-api-key": cfg.gemini }, {
            systemInstruction: { parts: [{ text: systemPrompt }] }, contents: [{ role: "user", parts }],
            ...(jsonOutput ? { generationConfig: { responseMimeType: "application/json" } } : {})
          });
        const candidate = data?.candidates?.[0];
        if (data?.promptFeedback?.blockReason || ["SAFETY", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY"].includes(candidate?.finishReason))
          throw failure("blocked", "Gemini חסם את הבקשה לפי כללי הבטיחות שלו.");
        if (candidate?.finishReason && candidate.finishReason !== "STOP")
          throw failure("output", "Gemini לא השלים את התשובה.");
        raw = Array.isArray(candidate?.content?.parts)
          ? candidate.content.parts.filter((p) => !p?.thought && typeof p?.text === "string").map((p) => p.text).join("").trim() : "";
        engine = `Google Gemini (${GEMINI_MODEL})`;
      } else {
        const groq = provider === "groq";
        const data = await postJson(fetcher, groq ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions",
          { Authorization: `Bearer ${cfg[provider]}` }, {
            model: groq ? GROQ_MODEL : "openrouter/free", temperature: 0.35,
            messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }]
          });
        if (data?.choices?.[0]?.finish_reason === "content_filter") throw failure("blocked", "הספק חסם את הבקשה לפי כללי הבטיחות שלו.");
        const content = data?.choices?.[0]?.message?.content;
        raw = typeof content === "string" ? content.trim() : "";
        engine = groq ? "Groq (GPT-OSS 120B)" : "OpenRouter (Free Router)";
      }
      if (!raw || /^\s*</.test(raw)) throw failure("output", "הספק לא החזיר תשובה תקינה.");
      let parsed;
      if (jsonOutput) {
        try {
          parsed = readAiJson(raw);
          if (validate && !validate(parsed)) throw new Error("Invalid shape");
        } catch { throw failure("output", "הספק לא החזיר את הנתונים בפורמט הנדרש."); }
      }
      return { text: raw, parsed, engine, notes };
    } catch (err) {
      // Never expose raw provider errors, payloads, origins, or credential-bearing URLs.
      const safe = ["key", "quota", "access", "model", "billing", "unavailable", "request", "timeout", "network", "blocked", "output"].includes(err?.code)
        ? err.message : "אירעה שגיאה בפנייה לספק.";
      notes.push(`${labels[provider]}: ${safe}`);
      if (only || imageBase64 || err?.code === "blocked") throw failure(err?.code, notes.at(-1));
    }
  }
  throw failure("failed", notes.join(" • "));
}
