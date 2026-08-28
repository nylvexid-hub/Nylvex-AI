module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: "OPENAI_API_KEY belum diatur di Vercel." });
  }

  try {
    const { messages = [], fileContext = "" } = req.body || {};

    const safeMessages = Array.isArray(messages)
      ? messages.slice(-20).map(m => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content || "").slice(0, 12000)
        }))
      : [];

    const system = `Kamu adalah Nylvex AI, AI pribadi milik pengguna.
Gunakan bahasa Indonesia secara default.
Gaya: santai, jelas, membantu, tidak bertele-tele kecuali pengguna meminta detail.
Bantu coding, belajar, tugas, ide, dan pekerjaan sehari-hari.
Jangan mengaku sebagai manusia.
Jika informasi tidak diketahui, katakan dengan jujur.
${fileContext ? "\nKonteks file pengguna:\n" + fileContext.slice(0, 30000) : ""}`;

    const input = [
      { role: "system", content: system },
      ...safeMessages
    ];

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        input,
        stream: true
      })
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(response.status).json({ error: text.slice(0, 1000) });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no"
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      res.write(decoder.decode(value, { stream: true }));
    }

    res.end();
  } catch (err) {
    if (!res.headersSent) return res.status(500).json({ error: err.message });
    res.end();
  }
};