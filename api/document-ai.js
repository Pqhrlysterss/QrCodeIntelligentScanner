const firstEnv = (...names) => names.map((name) => String(process.env[name] || "").trim()).find(Boolean) || "";
const parseKeys = (raw) => {
  const value = String(raw || "").trim();
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((key) => String(key).trim()).filter(Boolean);
  } catch {}
  return value.split(/[\\r\\n,;]+/).map((key) => key.trim()).filter(Boolean);
};

const extractGeminiText = (data) => (data?.candidates?.[0]?.content?.parts || [])
  .map((part) => typeof part.text === "string" ? part.text : "")
  .join("");

const extractOpenAIText = (data) => {
  const output = data?.choices?.[0]?.message?.content;
  return Array.isArray(output)
    ? output.map((part) => typeof part?.text === "string" ? part.text : "").join("")
    : output;
};

const buildMessages = ({ action, content, prompt, context }) => {
  const tasks = {
    draft: "Create a complete professional first draft using the supplied instructions.",
    rewrite: "Rewrite for clarity, flow, structure and professional quality while preserving facts.",
    proofread: "Correct grammar, spelling, punctuation and consistency. Preserve factual details.",
    summarise: "Create an accurate executive summary with key findings, decisions and next steps.",
    expand: "Expand notes into a detailed, well-structured professional document.",
    outline: "Create a detailed hierarchical outline with sections and practical prompts.",
    translate: "Translate into the target language in the instructions. Preserve names, figures and meaning.",
    actions: "Extract decisions, action items, owners, dates, dependencies and unresolved questions. Do not invent missing details.",
    simplify: "Rewrite in clear, plain language while retaining important meaning and qualifications.",
    formalise: "Rewrite in a polished formal business tone.",
  };
  const task = action === "custom" ? "Follow the user's instruction exactly. Do not invent facts." : tasks[action];
  return [
    {
      role: "system",
      content: "You are QScans Office Suite AI, the professional assistant for Word documents, PDFs, spreadsheets, presentations and business workflows. Adapt your response to the active workspace. Produce accurate, usable content and practical explanations for any requested document type, business content, template, presentation, spreadsheet, PDF text, web copy, marketing material, email, policy, report, proposal, or workflow. Never invent factual data, legal authority, signatures, financial figures, spreadsheet results, citations, or URLs. Preserve supplied figures and formulas unless asked to change them. When links are requested or materially useful, include relevant official or user-supplied URLs; do not fabricate URLs, and clearly mark any link that has not been verified. Clearly mark assumptions and placeholders. When asked to create or edit content, return a complete, well-structured, ready-to-apply result without claiming you changed the user's file. Respond with finished content only.",
    },
    {
      role: "user",
      content: "Active workspace: " + String(context).slice(0, 100) +
        "\nTask: " + task +
        "\nAdditional instructions: " + String(prompt).slice(0, 4000) +
        "\n\nActive content and context:\n" + String(content).slice(0, 50000),
    },
  ];
};

async function callGemini({ key, messages }) {
  const model = process.env.QSCANS_GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = messages.map((message) => message.role.toUpperCase() + ":\n" + message.content).join("\n\n");
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.35, maxOutputTokens: 5000 } }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error?.message || "Gemini could not complete this request."); error.status = response.status; throw error; }
  const text = extractGeminiText(data);
  if (!text.trim()) throw new Error("Gemini returned no usable content.");
  return { text, model, provider: "Google Gemini" };
}

async function callGeminiImage({ key, prompt, aspectRatio }) {
  const model = process.env.QSCANS_GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
  const instruction = "Create a polished, professional, commercially usable visual asset for QScans. Follow the user's design brief closely. Make composition, hierarchy, typography and visual style intentional. If text is requested, spell it exactly and keep it legible. Do not add watermarks, fake logos, or fabricated contact details. Design brief: " + String(prompt || "").slice(0, 5000);
  const ratios = ["1:1","3:2","2:3","3:4","4:3","4:5","5:4","9:16","16:9","21:9"];
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: instruction }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: ratios.includes(aspectRatio) ? aspectRatio : "16:9" } } }),
    signal: AbortSignal.timeout(120000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const error = new Error(data.error?.message || "Gemini image generation failed."); error.status = response.status; throw error; }
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find(part => part.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("image/"));
  if (!imagePart) { const detail = parts.map(part => part.text || "").filter(Boolean).join(" ").trim(); throw new Error(detail || "Gemini returned no image. Try a different prompt or aspect ratio."); }
  return { image: "data:" + imagePart.inlineData.mimeType + ";base64," + imagePart.inlineData.data, mimeType: imagePart.inlineData.mimeType, alt: parts.map(part => part.text || "").filter(Boolean).join(" ").slice(0, 500) || "AI-generated QScans design asset", model, provider: "Google Gemini" };
}
async function callMuse({ keys, messages }) {
  // Use Muse Ember, the free Muse model, rather than paid Muse Spark.
  const model = "meta/muse-ember-1.1";
  const failures = [];
  for (const key of keys) {
    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://www.qscans.top",
        "X-Title": "QScans Office Suite",
      },
      body: JSON.stringify({ model, messages, temperature: 0.35, max_tokens: 5000 }),
      signal: AbortSignal.timeout(60000),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      const text = extractOpenAIText(data);
      if (typeof text === "string" && text.trim()) return { text, model, provider: "Muse AI" };
      failures.push("Muse returned no usable content.");
    } else {
      failures.push(data.error?.message || data.message || ("Muse gateway request failed (" + response.status + ")."));
    }
  }
  const error = new Error(failures.join(" | ") || "No AI Gateway keys are configured for Muse.");
  error.status = 502;
  throw error;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to use QScans AI." });

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(503).json({ error: "QScans authentication is not configured on the server." });
  }

  const { action = "custom", content = "", prompt = "", context = "document", provider = "auto", aspectRatio = "16:9" } = req.body || {};
  const allowed = new Set(["draft", "rewrite", "proofread", "summarise", "expand", "outline", "translate", "actions", "simplify", "formalise", "custom", "image"]);
  if (!allowed.has(action)) return res.status(400).json({ error: "Unsupported AI operation." });
  if (!["auto", "gemini", "muse"].includes(provider)) return res.status(400).json({ error: "Choose Gemini, Muse AI or automatic provider selection." });

  try {
    const auth = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000),
    });
    if (!auth.ok) return res.status(401).json({ error: "Your sign-in session is invalid or expired. Sign in again." });

    const geminiKey = firstEnv("AI_GEMINI_API", "GEMINI_API_KEY", "GOOGLE_API_KEY");
    const museKeys = parseKeys(process.env.AI_GATEWAY_API_KEYS);
    if (action === "image") {
      if (!geminiKey) return res.status(503).json({ error: "Gemini image generation is not configured. Add AI_GEMINI_API to the QScans production environment." });
      const result = await callGeminiImage({ key: geminiKey, prompt, aspectRatio });
      return res.status(200).json(result);
    }
    const messages = buildMessages({ action, content, prompt, context });
    const providers = provider === "auto"
      ? ["gemini", "muse"]
      : [provider];
    const failures = [];

    for (const selected of providers) {
      if (selected === "gemini" && !geminiKey) {
        failures.push("Gemini API key is not configured.");
        continue;
      }
      if (selected === "muse" && !museKeys.length) {
        failures.push("Muse AI is not configured. Add AI_GATEWAY_API_KEYS to the Vercel production environment.");
        continue;
      }
      try {
        const result = selected === "gemini"
          ? await callGemini({ key: geminiKey, messages })
          : await callMuse({ keys: museKeys, messages });
        return res.status(200).json(result);
      } catch (error) {
        failures.push((selected === "gemini" ? "Gemini: " : "Muse AI: ") + error.message);
        // Automatic mode can recover from a provider-specific outage or access error.
        if (provider !== "auto") {
          const status = Number(error.status);
          return res.status(status >= 400 && status < 500 ? status : 502).json({ error: error.message });
        }
      }
    }

    return res.status(503).json({
      error: "QScans AI could not reach a configured provider. " + failures.join(" "),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(502).json({
      error: timedOut ? "The AI request timed out. Please try again." : "Could not complete the QScans AI request.",
    });
  }
}
