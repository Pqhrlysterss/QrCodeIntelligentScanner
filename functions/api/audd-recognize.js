export async function onRequestPost({ request, env }) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

  try {
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return json({ error: "Sign in to use song recognition." }, 401);

    const supabaseUrl = String(env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
    const supabaseKey = String(env.VITE_SUPABASE_ANON_KEY || "");
    if (!supabaseUrl || !supabaseKey) return json({ error: "Authentication is not configured." }, 503);

    const userResponse = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: supabaseKey, authorization: "Bearer " + token },
    });
    if (!userResponse.ok) return json({ error: "Your session has expired. Sign in again." }, 401);

    const auddToken = String(env.AUDD_API_TOKEN || "").trim();
    if (!auddToken) return json({ error: "AudD music recognition is not configured." }, 503);

    const incoming = await request.formData();
    const audio = incoming.get("audio");
    if (!(audio instanceof File) || !audio.size) return json({ error: "No audio sample was attached." }, 400);
    if (audio.size > 10 * 1024 * 1024) return json({ error: "Audio sample exceeds the 10 MB recognition limit." }, 413);
    if (!audio.type.startsWith("audio/")) return json({ error: "The uploaded sample must contain audio." }, 415);

    const form = new FormData();
    form.append("api_token", auddToken);
    form.append("return", "apple_music,spotify");
    form.append("file", audio, audio.name || "qscans-sample.webm");

    const upstream = await fetch("https://api.audd.io/", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || data.status !== "success") {
      const message = String(data?.error?.error_message || data?.error?.message || "AudD could not process this audio sample.").slice(0, 220);
      return json({ error: message }, 502);
    }

    const song = data.result;
    if (!song) return json({ success: true, match: null, provider: "AudD", reason: "AudD did not find a recognised song in this sample." });

    return json({
      success: true,
      provider: "AudD",
      match: {
        title: String(song.title || "Unknown title").slice(0, 200),
        artist: String(song.artist || "Unknown artist").slice(0, 200),
        album: song.album || null,
        release_date: song.release_date || null,
        song_link: song.song_link || null,
        apple_music: song.apple_music?.url || null,
        spotify: song.spotify?.external_urls?.spotify || null,
      },
    });
  } catch (error) {
    return json({ error: error?.message || "AudD recognition failed." }, 500);
  }
}
