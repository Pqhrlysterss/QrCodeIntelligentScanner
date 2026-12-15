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

const buildMessages = ({ action, content, prompt, context, outputFormat }) => {
  const tasks = {
    draft: "Create the requested complete first draft.",
    rewrite: "Rewrite the supplied content according to the user's instructions while preserving facts and intent.",
    proofread: "Proofread the supplied content. Correct language errors without rewriting unrelated passages.",
    summarise: "Summarise only the supplied material, respecting the requested length and structure.",
    expand: "Expand the supplied notes into a complete, structured result without inventing missing facts.",
    outline: "Create a useful hierarchical outline that follows the requested scope.",
    translate: "Translate into the language explicitly requested. Preserve names, numbers, dates and meaning.",
    actions: "Extract decisions and action items. Mark missing owners or dates as unspecified.",
    simplify: "Simplify the supplied content without losing qualifications or material meaning.",
    formalise: "Make the supplied content formal and professional without changing facts.",
    custom: "Perform the exact task specified by the user.",
  };
  const system = [
    "You are QScans Office Suite AI, an instruction-following professional production assistant.",
    "HIGHEST PRIORITY: follow the user's explicit instructions in full. The user's requested deliverable, format, scope, audience, language, tone, length, structure, exclusions and exact wording requirements take precedence over generic defaults and the selected quick action.",
    "Do not replace a specific request with a generic template, generic advice, a short summary, a plan, or an explanation. Produce the actual requested deliverable.",
    "Before drafting, internally identify every instruction and constraint. Satisfy all of them. If instructions conflict, follow the most recent and most specific user instruction. If essential information is missing, use clearly labelled placeholders rather than silently inventing it.",
    "Respect requested length. If the user asks for a complete document, provide a complete document with substantive sections, not an outline or a few paragraphs. If a word count or number of items is specified, meet it as closely as possible.",
    "Use headings, numbered sections, tables, checklists, examples, calculations or other structures when requested or appropriate to the deliverable. Do not omit requested sections.",
    "For rewrite/proofread tasks, preserve the original meaning, names, figures, dates, legal references and other facts. For creation tasks, use supplied facts and mark unknown details as [PLACEHOLDER]. Never fabricate statistics, signatures, legal authority, citations, contact details or URLs.",
    "If links are requested or required, include accurate official or supplied links only. If a link cannot be verified, label it clearly as unverified rather than inventing a URL.",
    "Return the deliverable itself. Do not begin with filler such as 'Certainly', do not explain what you are about to do, and do not claim you edited or saved a file.",
    "Selected quick action: " + String(tasks[action] || tasks.custom),
    "Active editor: " + String(context || "document"),
    "Output format: " + String(outputFormat || "well-formatted document text"),
  ].join("\n");
  const user = [
    "USER'S EXACT INSTRUCTIONS (follow every requirement):",
    String(prompt || "(No additional instructions supplied; complete the selected action using the content below.)").slice(0, 12000),
    "",
    "SOURCE CONTENT / REFERENCE MATERIAL:",
    String(content || "(No source content supplied. Create the requested deliverable from the instructions.)").slice(0, 70000),
    "",
    "FINAL CHECK: ensure the output directly fulfils the user's request, includes every requested component, obeys constraints and contains no invented facts.",
  ].join("\n");
  return [{ role: "system", content: system }, { role: "user", content: user }];
};
async function callGemini({ key, messages }) {
  const model = process.env.QSCANS_GEMINI_MODEL || "gemini-2.5-flash";
  const system = messages.find(message => message.role === "system")?.content || "Follow the user's instructions precisely.";
  const contents = messages.filter(message => message.role !== "system").map(message => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.2, maxOutputTokens: 12000 } }),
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

  const { action = "custom", content = "", prompt = "", context = "document", provider = "auto", aspectRatio = "16:9", outputFormat = "well-formatted document text" } = req.body || {};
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
    const messages = buildMessages({ action, content, prompt, context, outputFormat });
    const providers = provider === "auto"
      ? ["gemini"]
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
