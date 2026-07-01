// CWL Planner — backend.
// Hides the CoC token, stores shared state in Postgres (Neon), and gates
// edits behind an admin password. Guests can read; only admin can write.

const express = require("express");
const path = require("path");
const { Pool } = require("pg");

try { process.loadEnvFile(".env"); } catch { /* no .env in prod — env vars are set directly */ }

const TOKEN = process.env.COC_TOKEN;
const BASE = process.env.COC_BASE || "https://cocproxy.royaleapi.dev/v1";
const ADMIN = process.env.ADMIN_PASSWORD || "";
const DB_URL = process.env.DATABASE_URL || "";
const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.json({ limit: "4mb" }));

const pool = DB_URL ? new Pool({ connectionString: DB_URL, ssl: { rejectUnauthorized: false } }) : null;

async function initDb() {
  if (!pool) return;
  await pool.query(
    "create table if not exists app_state (id int primary key, data jsonb not null, updated_at timestamptz default now())"
  );
}

const isAdmin = (req) => !!ADMIN && req.get("x-admin-password") === ADMIN;
const requireAdmin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: "unauthorized" }));

function encTag(raw) {
  let t = decodeURIComponent(String(raw)).trim().toUpperCase().replace(/\s+/g, "");
  if (!t.startsWith("#")) t = "#" + t;
  return encodeURIComponent(t);
}
async function forward(apiPath, res) {
  if (!TOKEN) return res.status(500).json({ error: "missing_token", message: "Server has no COC_TOKEN set." });
  try {
    const r = await fetch(BASE + apiPath, { headers: { Authorization: "Bearer " + TOKEN, Accept: "application/json" } });
    res.status(r.status).type("application/json").send(await r.text());
  } catch (e) {
    res.status(502).json({ error: "upstream_failed", message: String(e) });
  }
}

// shared state
app.get("/api/state", async (_req, res) => {
  if (!pool) return res.json({ state: null, db: false });
  try {
    const r = await pool.query("select data from app_state where id = 1");
    res.json({ state: r.rows[0] ? r.rows[0].data : null, db: true });
  } catch (e) {
    res.status(500).json({ error: "db_read_failed", message: String(e) });
  }
});
app.post("/api/state", requireAdmin, async (req, res) => {
  if (!pool) return res.status(500).json({ error: "no_db", message: "DATABASE_URL is not set." });
  const data = req.body && req.body.state;
  if (!data) return res.status(400).json({ error: "no_state" });
  try {
    await pool.query(
      "insert into app_state (id, data, updated_at) values (1, $1, now()) on conflict (id) do update set data = $1, updated_at = now()",
      [data]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "db_write_failed", message: String(e) });
  }
});

// auth
app.post("/api/login", (req, res) => {
  if (!ADMIN) return res.status(500).json({ error: "no_admin_configured" });
  const ok = req.body && req.body.password === ADMIN;
  res.status(ok ? 200 : 401).json({ ok: !!ok });
});

// CoC proxy (admin only — protects your token and is only used for imports)
app.get("/api/clan/:tag", requireAdmin, (req, res) => forward(`/clans/${encTag(req.params.tag)}`, res));
app.get("/api/clan/:tag/members", requireAdmin, (req, res) => forward(`/clans/${encTag(req.params.tag)}/members?limit=50`, res));
app.get("/api/player/:tag", requireAdmin, (req, res) => forward(`/players/${encTag(req.params.tag)}`, res));

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, hasToken: !!TOKEN, hasDb: !!pool, hasAdmin: !!ADMIN, base: BASE })
);

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

initDb()
  .catch((e) => console.error("DB init failed:", e.message))
  .finally(() => app.listen(PORT, () => console.log(`CWL Planner running on :${PORT} (db: ${!!pool}, token: ${!!TOKEN})`)));
