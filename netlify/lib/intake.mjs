// Shared helpers for the intake functions.
import { timingSafeEqual } from "node:crypto";

// ---- What gets written where. Change these if the database changes. ----
export const FIELDS = {
  name: "Item Name",        // title
  cat: "Catalogue #",
  vendor: "Vendor",
  category: "Category",
  chem: "ChemAlert?",
  url: "Product URL",
  notes: "Notes",
  location: "Location",     // relation to the locations database
  status: "Status",
  date: "Date requested",
};
export const DEFAULTS = {
  status: "Received",
  category: "Consumables",
  tag: process.env.DEFAULT_TAG ?? "MRW Reagent", // batch tag written at the start of Notes
};

const NOTION = "https://api.notion.com/v1";
const VERSION = "2025-09-03";

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export function checkAuth(req) {
  const want = process.env.APP_PASSCODE || "";
  const got = req.headers.get("x-passcode") || "";
  if (!want) return json({ error: "APP_PASSCODE is not set on the server." }, 500);
  const a = Buffer.from(want), b = Buffer.from(got);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json({ error: "Wrong passcode." }, 401);
  return null;
}

export async function notion(path, { method = "GET", body, raw } = {}) {
  const headers = { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, "Notion-Version": VERSION };
  if (body && !raw) headers["Content-Type"] = "application/json";
  const res = await fetch(NOTION + path, { method, headers, body: raw ? body : body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Notion ${res.status}`);
    err.status = res.status; err.code = data.code; throw err;
  }
  return data;
}

// Resolve the ordering database's data source + schema (cached per warm instance).
let schemaCache = null;
export async function getSchema() {
  if (schemaCache && Date.now() - schemaCache.at < 5 * 60e3) return schemaCache;
  let dsId = process.env.NOTION_DATA_SOURCE_ID;
  if (!dsId) {
    const db = await notion(`/databases/${process.env.NOTION_DATABASE_ID}`);
    dsId = db.data_sources?.[0]?.id;
    if (!dsId) throw new Error("Couldn't find a data source in that database. Is the integration connected to it?");
  }
  const ds = await notion(`/data_sources/${dsId}`);
  schemaCache = { at: Date.now(), dsId, props: ds.properties || {} };
  return schemaCache;
}

export const plain = rt => (rt || []).map(t => t.plain_text || "").join("");
export function titleOf(page) {
  const p = Object.values(page.properties || {}).find(v => v.type === "title");
  return p ? plain(p.title) : "";
}
export function readProp(p) {
  if (!p) return "";
  switch (p.type) {
    case "title": return plain(p.title);
    case "rich_text": return plain(p.rich_text);
    case "select": return p.select?.name || "";
    case "status": return p.status?.name || "";
    case "url": return p.url || "";
    default: return "";
  }
}

// Build a Notion property value from a plain value, based on the property's type.
export function propValue(type, v) {
  const s = String(v);
  switch (type) {
    case "title": return { title: [{ text: { content: s.slice(0, 2000) } }] };
    case "rich_text": return { rich_text: [{ text: { content: s.slice(0, 2000) } }] };
    case "select": return { select: { name: s.replace(/,/g, " ").slice(0, 100) } };
    case "status": return { status: { name: s } };
    case "multi_select": return { multi_select: [{ name: s.replace(/,/g, " ").slice(0, 100) }] };
    case "url": return { url: s };
    case "relation": return { relation: [{ id: s }] };
    case "date": return { date: { start: s } };
    case "number": return { number: Number(s) };
    default: return null;
  }
}

export const fail = (e) => json({ error: e.message || String(e), code: e.code }, e.status && e.status < 500 ? 400 : 502);
