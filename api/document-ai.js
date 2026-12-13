export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ error: "Sign in to use QScans AI." });
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return res.status(503).json({ error: "QScans authentication is not configured on the server." });
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) return res.status(503).json({ error: "QScans AI is installed, but AI_GATEWAY_API_KEY is not configured in the Vercel project environment." });
  const { action = "custom", content = "", prompt = "", context = "document" } = req.body || {};
  const allowed = new Set(["draft","rewrite","proofread","summarise","expand","outline","translate","actions","simplify","formalise","custom"]);
  if (!allowed.has(action)) return res.status(400).json({ error: "Unsupported AI operation." });
  try {
    const auth = await fetch(supabaseUrl.replace(/\/$/, "") + "/auth/v1/user", {
      headers: { apikey: supabaseKey, Authorization: "Bearer " + token }
    });
    if (!auth.ok) return res.status(401).json({ error: "Your sign-in session is invalid or expired. Sign in again." });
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
      formalise: "Rewrite in a polished formal business tone."
    };
    const task = action === "custom" ? "Follow the user's instruction exactly. Do not invent facts." : tasks[action];
    const response = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.QSCANS_AI_MODEL || "openai/gpt-5.4",
        messages: [
          { role: "system", content: "You are QScans Professional Document Assistant. Produce accurate, useful business and office content. Never invent factual data, legal authority, signatures, financial figures or citations. Clearly mark assumptions and placeholders. Respond with finished content only." },
          { role: "user", content: "Workspace: " + String(context).slice(0,80) + "\nTask: " + task + "\nAdditional instructions: " + String(prompt).slice(0,3000) + "\n\nSource content:\n" + String(content).slice(0,40000) }
        ],
        temperature: 0.35,
        max_tokens: 5000
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status >= 500 ? 502 : 400).json({ error: data.error?.message || data.message || "AI Gateway request failed. Check the Gateway key, model access and billing." });
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return res.status(502).json({ error: "AI Gateway returned no document text." });
    return res.status(200).json({ text });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Could not reach the AI Gateway." });
  }
}
