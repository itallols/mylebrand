const repo = "itallols/mylebrand";
const branch = "main";
const path = "content.json";

exports.handler = async event => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  const githubToken = process.env.GITHUB_TOKEN;
  if (!adminPassword || !githubToken) {
    return { statusCode: 500, body: JSON.stringify({ error: "Configure ADMIN_PASSWORD and GITHUB_TOKEN in Netlify." }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Invalid JSON." }) };
  }

  if (body.password !== adminPassword) {
    return { statusCode: 401, body: JSON.stringify({ error: "Senha incorreta." }) };
  }

  const allowed = ["title", "subtitle", "banner", "whatsapp", "payment", "exchange", "blackPrice", "address", "footerText", "background", "card", "ink", "hot", "products"];
  const content = {};
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(body, key)) content[key] = body[key];
  }

  const headers = {
    Authorization: `Bearer ${githubToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "mylebrand-editor"
  };
  const fileUrl = `https://api.github.com/repos/${repo}/contents/${path}?ref=${branch}`;
  const fileResponse = await fetch(fileUrl, { headers });
  if (!fileResponse.ok) {
    return { statusCode: 502, body: JSON.stringify({ error: "Could not read content.json." }) };
  }
  const file = await fileResponse.json();
  const contentJson = JSON.stringify(content, null, 2) + "\n";
  const encoded = Buffer.from(contentJson, "utf8").toString("base64");

  const updateResponse = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "Atualizar conteúdo pelo editor do site",
      content: encoded,
      sha: file.sha,
      branch
    })
  });

  if (!updateResponse.ok) {
    const details = await updateResponse.text();
    return { statusCode: 502, body: JSON.stringify({ error: "Could not save content.json.", details }) };
  }

  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ok: true, content })
  };
};
