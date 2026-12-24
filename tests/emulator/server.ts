import { spawn } from "node:child_process";
import { once } from "node:events";
import { Window } from "happy-dom";
import { expect, vi } from "vitest";

const PORT = 3100;
export const SITUS = `http://localhost:${PORT}`;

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

/**
 * Pengganti browser: menyimpan cookie, mengikuti pengalihan, dan mengirim
 * formulir seperti browser yang JavaScript-nya mati.
 */
export class Pengunjung {
  private cookie = new Map<string, string>();
  alamat = "/";
  status = 0;
  dokumen = new Window().document;

  get teks() {
    return this.dokumen.body.textContent ?? "";
  }

  pasangCookie(nama: string, nilai: string) {
    this.cookie.set(nama, nilai);
  }

  punyaCookie(nama: string) {
    return this.cookie.has(nama);
  }

  async buka(alamat: string, kiriman?: FormData): Promise<this> {
    const jawaban = await fetch(new URL(alamat, SITUS), {
      method: kiriman ? "POST" : "GET",
      body: kiriman,
      redirect: "manual",
      headers: {
        cookie: [...this.cookie].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(kiriman && { origin: SITUS }),
      },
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
    jendela.document.write(await jawaban.text());
    this.dokumen = jendela.document;
    return this;
  }

  /** Mengisi formulir yang punya tombol itu, lalu mengirimnya. */
  async kirim(tombol: string, isian: Record<string, string | File> = {}) {
    const form = [...this.dokumen.querySelectorAll("form")].find((f) =>
      [...f.querySelectorAll("button")].some((b) => b.textContent === tombol),
    );
    if (!form) throw new Error(`Tidak ada tombol "${tombol}" di ${this.alamat}`);
    const data = new FormData();
    for (const isi of form.querySelectorAll("input, select")) {
      const { name, value } = isi as unknown as { name: string; value: string };
      if (name) data.set(name, value);
    }
    for (const [nama, nilai] of Object.entries(isian)) {
      if (!data.has(nama)) throw new Error(`Tidak ada isian "${nama}"`);
      data.set(nama, nilai);
    }
    return this.buka(this.alamat, data);
  }
}
