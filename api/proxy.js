function normalizeBaseUrl(raw) {
  let url = String(raw || "").trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  return url.replace(/\/+$/, "");
}

async function readRawBody(req) {
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body) || typeof req.body === "string") {
      return { body: req.body, isJson: false };
    }
    if (typeof req.body === "object") {
      return { body: JSON.stringify(req.body), isJson: true };
    }
  }
  if (req.readableEnded) {
    return { body: undefined, isJson: false };
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  if (chunks.length === 0) {
    return { body: undefined, isJson: false };
  }
  return { body: Buffer.concat(chunks), isJson: false };
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  const baseUrl = normalizeBaseUrl(process.env.BOT_API_URL);
  if (!baseUrl) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(
      JSON.stringify({
        error:
          "Bot backend is not linked yet. In Vercel go to Settings -> Environment Variables, add BOT_API_URL (e.g. http://YOUR_KATABUMP_HOST:PORT), then Redeploy.",
        needsSetup: true
      })
    );
  }

  const reqUrl = new URL(req.url || "/", "http://localhost");
  const rawPath = String(
    (req.query && req.query.__nm_path) || reqUrl.searchParams.get("__nm_path") || ""
  ).replace(/^\/+/, "");

  if (!rawPath || (!rawPath.startsWith("api/") && rawPath !== "api" && rawPath !== "health")) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({ error: "Invalid API proxy route." }));
  }

  const fwdQuery = new URLSearchParams();
  for (const [k, v] of reqUrl.searchParams.entries()) {
    if (k !== "__nm_path") fwdQuery.append(k, v);
  }
  if (req.query && typeof req.query === "object") {
    for (const [k, v] of Object.entries(req.query)) {
      if (k === "__nm_path" || fwdQuery.has(k)) continue;
      if (Array.isArray(v)) {
        v.forEach((item) => fwdQuery.append(k, String(item)));
      } else if (v !== undefined) {
        fwdQuery.set(k, String(v));
      }
    }
  }

  const qs = fwdQuery.toString();
  const upstreamUrl = `${baseUrl}/${rawPath}${qs ? `?${qs}` : ""}`;
  const method = String(req.method || "GET").toUpperCase();

  const headers = {
    accept: req.headers.accept || "application/json"
  };
  if (req.headers.cookie) headers.cookie = req.headers.cookie;
  if (req.headers["x-dashboard-key"]) headers["x-dashboard-key"] = req.headers["x-dashboard-key"];
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];

  let body;
  if (!["GET", "HEAD"].includes(method)) {
    const parsed = await readRawBody(req);
    body = parsed.body;
    if (parsed.isJson && !headers["content-type"]) {
      headers["content-type"] = "application/json";
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers,
      body,
      redirect: "manual",
      signal: controller.signal
    });

    res.statusCode = upstreamRes.status;
    res.setHeader("Cache-Control", "no-store");

    const contentType = upstreamRes.headers.get("content-type");
    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }

    const setCookies =
      typeof upstreamRes.headers.getSetCookie === "function"
        ? upstreamRes.headers.getSetCookie()
        : upstreamRes.headers.get("set-cookie")
          ? [upstreamRes.headers.get("set-cookie")]
          : [];
    if (setCookies.length > 0) {
      res.setHeader("Set-Cookie", setCookies);
    }

    const payloadBuf = Buffer.from(await upstreamRes.arrayBuffer());
    return res.end(payloadBuf);
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    const reason = err?.name === "AbortError" ? "Timed out after 14s" : err?.message || "Connection error";
    return res.end(
      JSON.stringify({
        error: `Cannot reach KataBump bot API (${reason}). Confirm the bot is running and BOT_API_URL matches your KataBump IP & Port.`
      })
    );
  } finally {
    clearTimeout(timeout);
  }
};
