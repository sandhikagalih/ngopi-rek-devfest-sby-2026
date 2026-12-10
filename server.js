// Server kecil "Ngopi Rek!": menyajikan website + API pesanan untuk layar dapur.
// Tanpa framework, cukup Node.js. Jalankan: npm start → http://localhost:3000

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gabungResep, hitungHarga, ringkasResep, RESEP_AWAL, MENU } from "./public/menu.js";

const PORT = Number(process.env.PORT) || 3000;
const ROOT = fileURLToPath(new URL("./public/", import.meta.url));
const TIPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json" };

const pesanan = [];
const pendengar = new Set(); // koneksi layar dapur (Server-Sent Events)

function kirimJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(data));
}

function siarkan(event, data) {
  for (const res of pendengar) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function bacaBody(req) {
  let isi = "";
  for await (const potong of req) isi += potong;
  return isi ? JSON.parse(isi) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,DELETE", "Access-Control-Allow-Headers": "Content-Type" });
    return res.end();
  }

  // ---------- API ----------
  if (url.pathname === "/api/menu") return kirimJson(res, 200, MENU);

  if (url.pathname === "/api/orders" && req.method === "GET") return kirimJson(res, 200, pesanan);

  if (url.pathname === "/api/orders" && req.method === "POST") {
    try {
      const body = await bacaBody(req);
      const resep = gabungResep(RESEP_AWAL, body.resep);
      if (!resep.minuman) throw new Error("Minuman belum dipilih");
      if (!body.nama) throw new Error("Nama pemesan wajib diisi");
      const baru = {
        id: pesanan.length + 1,
        nama: String(body.nama).slice(0, 40),
        catatan: String(body.catatan || "").slice(0, 120),
        resep,
        ringkasan: ringkasResep(resep),
        harga: hitungHarga(resep),
        sumber: ["MCP", "WebMCP", "Manual"].includes(body.sumber) ? body.sumber : "Manual",
        waktu: new Date().toISOString(),
      };
      pesanan.push(baru);
      siarkan("pesanan", baru);
      console.log(`☕ Pesanan #${baru.id} (${baru.sumber}) untuk ${baru.nama}: ${baru.ringkasan}`);
      return kirimJson(res, 201, baru);
    } catch (err) {
      return kirimJson(res, 400, { error: err.message });
    }
  }

  if (url.pathname === "/api/orders" && req.method === "DELETE") {
    pesanan.length = 0;
    siarkan("reset", {});
    return kirimJson(res, 200, { ok: true });
  }

  if (url.pathname === "/api/stream") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "Access-Control-Allow-Origin": "*" });
    res.write("retry: 2000\n\n");
    pendengar.add(res);
    req.on("close", () => pendengar.delete(res));
    return;
  }

  // ---------- File statis ----------
  let path = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = normalize(join(ROOT, decodeURIComponent(path)));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  try {
    const isi = await readFile(file);
    res.writeHead(200, { "Content-Type": TIPE[extname(file)] || "application/octet-stream" });
    res.end(isi);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Halaman tidak ditemukan");
  }
});

server.listen(PORT, () => {
  console.log(`\n☕ Ngopi Rek! jalan di http://localhost:${PORT}`);
  console.log(`🍳 Layar dapur:        http://localhost:${PORT}/dapur.html\n`);
});
