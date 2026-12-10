// Tes cepat MCP server tanpa Gemini CLI: daftar tool + satu pesanan.
// Jalankan server dulu (npm start), lalu: npm test

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "tes-ngopi-rek", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: "node", args: ["mcp/server.js"] }));

const { tools } = await client.listTools();
console.log("Tool tersedia:", tools.map((t) => t.name).join(", "));

const hasil = await client.callTool({
  name: "pesan_kopi",
  arguments: { nama: "Tes MCP", minuman: "kopi_susu", ukuran: "besar", level_gula: "less", topping: ["boba"] },
});
console.log(hasil.isError ? "GAGAL:" : "OK:", hasil.content[0].text);

const salah = await client.callTool({ name: "pesan_kopi", arguments: { nama: "Tes", minuman: "teh_tarik" } });
console.log("Input salah ditolak:", salah.isError === true);

await client.close();
process.exit(hasil.isError ? 1 : 0);
