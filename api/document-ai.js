const gatewayCredentials = () => {
  const parse = (value) => {
    const raw = String(value || "").trim();
    if (!raw) return [];
    if (raw.startsWith("[")) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map((item) => String(item || "").trim()).filter(Boolean);
      } catch {
        // Treat malformed JSON as a single credential rather than exposing its value.
      }
    }
    return raw.split(/[,\\r\\n]+/).map((item) => item.trim()).filter(Boolean);
  };

  // Prefer the plural variable the QScans owner has already configured.
  const keys = [
    ...parse(process.env.AI_GATEWAY_API_KEYS),
    ...parse(process.env.AI_GATEWAY_API_KEY),
  ];
  const unique = [...new Set(keys)];
  if (unique.length) return unique;
  // Vercel deployments can also authenticate with their deployment OIDC token.
  return process.env.VERCEL_OIDC_TOKEN ? [process.env.VERCEL_OIDC_TOKEN] : [];
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to use QScans AI." });

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(503).json({ error: "QScans authentication is not configured on the server." });
  }

  const credentials = gatewayCredentials();
  if (!credentials.length) {
    return res.status(503).json({ error: "QScans AI credentials are not available in this deployment. Check the existing AI_GATEWAY_API_KEYS environment variable." });
  }

  const { action = "custom", content = "", prompt = "", context = "document" } = req.body || {};
  const allowed = new Set(["draft", "rewrite", "proofread", "summarise", "expand", "outline", "translate", "actions", "simplify", "formalise", "custom"]);
  if (!allowed.has(action)) return res.status(400).json({ error: "Unsupported AI operation." });

  try {
    const auth = await fetch(supabaseUrl.replace(/\\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000),
    });
    if (!auth.ok) {
      return res.status(401).json({ error: "Your sign-in session is invalid or expired. Sign in again." });
    }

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
    const model = process.env.QSCANS_AI_MODEL || "openai/gpt-5.4";
    const requestBody = {
      model,
      messages: [
        {
          role: "system",
          content: "You are QScans Office Suite AI, the professional assistant for Word documents, PDFs, spreadsheets, presentations and business workflows. Adapt your response to the active workspace. Produce accurate, usable content and practical explanations. Never invent factual data, legal authority, signatures, financial figures, spreadsheet results or citations. Preserve supplied figures and formulas unless asked to change them. Clearly mark assumptions and placeholders. When asked to create or edit content, return a complete ready-to-apply result without claiming you changed the user's file. Respond with finished content only.",
        },
        {
          role: "user",
          content: "Active workspace: " + String(context).slice(0, 100) +
            "\\nTask: " + task +
            "\\nAdditional instructions: " + String(prompt).slice(0, 4000) +
            "\\n\\nActive content and context:\\n" + String(content).slice(0, 50000),
        },
      ],
      temperature: 0.35,
      max_tokens: 5000,
    };

    let response;
    let data = {};
    for (let index = 0; index < credentials.length; index += 1) {
      response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + credentials[index],
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(60000),
      });
      data = await response.json().catch(() => ({}));
      // If a configured key is stale, try the next configured key. Other errors
      // (billing, permissions, model access, rate limits) need a meaningful fix.
      if ((response.status === 401 || response.status === 403) && index < credentials.length - 1) continue;
      break;
    }

    if (!response?.ok) {
      const message = data.error?.message || data.message;
      const fallback = response?.status === 401 || response?.status === 403
        ? "AI Gateway authentication failed. Check the configured AI_GATEWAY_API_KEYS credentials."
        : response?.status === 402
          ? "AI Gateway requires an active credit balance or account verification."
          : response?.status === 429
            ? "AI Gateway is rate-limiting requests. Please wait briefly and try again."
            : "AI Gateway could not complete this request. Check model access and Gateway status.";
      return res.status(response?.status >= 500 ? 502 : (response?.status || 502)).json({
        error: typeof message === "string" && message.trim() ? message : fallback,
      });
    }

    const output = data.choices?.[0]?.message?.content;
    const text = Array.isArray(output)
      ? output.map((part) => typeof part?.text === "string" ? part.text : "").join("")
      : output;
    if (typeof text !== "string" || !text.trim()) {
      return res.status(502).json({ error: "AI Gateway returned no usable content." });
    }
    return res.status(200).json({ text, model });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(502).json({
      error: timedOut ? "The AI request timed out. Please try again." : "Could not reach the AI Gateway.",
    });
  }
}
