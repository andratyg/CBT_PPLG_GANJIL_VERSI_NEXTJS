import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Window } from "happy-dom";
import { expect, vi } from "vitest";

const PORT = 3100;
export const SITUS = `http://localhost:${PORT}`;

/** Lewat dari jeda minimal antarkiriman di server. */
export const jedaKiriman = () => new Promise((r) => setTimeout(r, 1600));

/** Menyalakan hasil `next build` sungguhan. Mengembalikan fungsi mematikannya. */
export async function nyalakanServer(): Promise<() => Promise<void>> {
  const server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
    { stdio: "inherit", env: { ...process.env, NODE_ENV: "production" } },
  );
  await vi.waitFor(
    async () => expect((await fetch(`${SITUS}/masuk`)).status).toBe(200),
    { timeout: 30_000, interval: 200 },
  );
  return async () => {
    const mati = once(server, "exit");
    server.kill();
    await mati;
  };
}

// Pembungkus kiriman yang sama dengan yang dipakai React di browser.
const { encodeReply } = createRequire(import.meta.url)(
  "next/dist/compiled/react-server-dom-turbopack/client.node",
) as { encodeReply(isi: unknown[]): Promise<FormData | string> };

const daftarAksi = () =>
  (
    JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")) as {
      node: Record<string, { exportedName?: string }>;
    }
  ).node;

/** Nama semua Server Action di hasil build, urut abjad. */
export const semuaAksi = () =>
  Object.values(daftarAksi())
    .map(({ exportedName }) => exportedName ?? "?")
    .sort();

/** Id Server Action di hasil build, seperti yang dipakai browser. */
function idAksi(nama: string): string {
  const node = daftarAksi();
  const id = Object.keys(node).find((k) => node[k].exportedName === nama);
  if (!id) throw new Error(`Server Action ${nama} tidak ada di build.`);
  return id;
}

/**
 * Pengganti browser: menyimpan cookie, mengikuti pengalihan, dan mengirim
 * formulir seperti browser yang JavaScript-nya mati.
 */
export class Pengunjung {
  private cookie = new Map<string, string>();
  alamat = "/";
  status = 0;
  dokumen = new Window().document;
  /** HTML apa adanya, termasuk data yang dikirim ke komponen browser. */
  mentah = "";

  /** Sama seperti `mentah`, tanpa garis miring yang menyamarkan nama kolomnya. */
  get data() {
    return this.mentah.replaceAll("\\", "");
  }

  get teks() {
    return this.dokumen.body.textContent ?? "";
  }

  pasangCookie(nama: string, nilai: string) {
    this.cookie.set(nama, nilai);
  }

  punyaCookie(nama: string) {
    return this.cookie.has(nama);
  }

  isiCookie(nama: string) {
    return this.cookie.get(nama);
  }

  private get kepala() {
    return {
      cookie: [...this.cookie].map(([k, v]) => `${k}=${v}`).join("; "),
      origin: SITUS,
    };
  }

  /** Meniru fetch dari komponen browser. */
  api(alamat: string, method: string, isi?: unknown) {
    return fetch(SITUS + alamat, {
      method,
      headers: { ...this.kepala, "Content-Type": "application/json" },
      body: typeof isi === "string" ? isi : JSON.stringify(isi),
    });
  }

  /** Meniru komponen browser yang memanggil Server Action langsung. */
  async aksi(nama: string, ...isian: unknown[]): Promise<string> {
    const jawaban = await fetch(new URL(this.alamat, SITUS), {
      method: "POST",
      redirect: "manual",
      headers: { ...this.kepala, "Next-Action": idAksi(nama) },
      body: await encodeReply(isian),
    });
    return jawaban.text();
  }

  async buka(alamat: string, kiriman?: FormData): Promise<this> {
    const jawaban = await fetch(new URL(alamat, SITUS), {
      method: kiriman ? "POST" : "GET",
      body: kiriman,
      redirect: "manual",
      headers: this.kepala,
    });
    for (const baris of jawaban.headers.getSetCookie()) {
      const [nama, nilai] = baris.split(";")[0].split("=");
      if (nilai) this.cookie.set(nama, nilai);
      else this.cookie.delete(nama);
    }
    const tujuan = jawaban.headers.get("location");
    if (tujuan) return this.buka(tujuan);

    this.alamat = new URL(alamat, SITUS).pathname;
    this.status = jawaban.status;
    const jendela = new Window();
    this.mentah = await jawaban.text();
    jendela.document.write(this.mentah);
    this.dokumen = jendela.document;
    return this;
  }

  /** Mengisi formulir yang punya tombol itu, lalu mengirimnya. */
  async kirim(
    tombol: string,
    isian: Record<string, string | string[] | File> = {},
  ) {
    const form = [...this.dokumen.querySelectorAll("form")].find((f) =>
      [...f.querySelectorAll("button")].some((b) => b.textContent === tombol),
    );
    if (!form) throw new Error(`Tidak ada tombol "${tombol}" di ${this.alamat}`);
    const data = new FormData();
    const dikenal = new Set<string>();
    for (const isi of form.querySelectorAll("input, select")) {
      const { name, value, type, checked } = isi as unknown as HTMLInputElement;
      if (!name) continue;
      dikenal.add(name);
      if (type === "checkbox" && !checked) continue;
      data.append(name, value);
    }
    for (const [nama, nilai] of Object.entries(isian)) {
      if (!dikenal.has(nama)) throw new Error(`Tidak ada isian "${nama}"`);
      data.delete(nama);
      for (const n of [nilai].flat()) data.append(nama, n);
    }
    return this.buka(this.alamat, data);
  }
}
