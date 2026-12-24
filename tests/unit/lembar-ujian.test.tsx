// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IsiLembarUjian } from "@/features/pengerjaan/isi-lembar-ujian";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

type Panggilan = { alamat: string; metode: string; isi: { urut: number; jawaban: object } };
let panggilan: Panggilan[];
let server: (p: Panggilan) => Response | Promise<Response>;

const ok = (sisaDetik = 600, selesai = false, pelanggaran = 0) =>
  Response.json({ sisaDetik, selesai, pelanggaran });
const maju = (detik: number) => act(() => vi.advanceTimersByTimeAsync(detik * 1000));
const kiriman = (metode: string) => panggilan.filter((p) => p.metode === metode);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance"] });
  localStorage.clear();
  replace.mockReset();
  panggilan = [];
  server = () => ok();
  vi.stubGlobal("fetch", async (alamat: string, opsi: RequestInit) => {
    const p = { alamat, metode: opsi.method!, isi: JSON.parse(String(opsi.body)) };
    panggilan.push(p);
    return server(p);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const pasang = (ubahan = {}) =>
  render(
    <IsiLembarUjian
      kuisId="k1"
      sesiId="111-1"
      judul="UTS"
      sisaDetik={600}
      pelanggaran={0}
      antiContek={false}
      maksPelanggaran={3}
      server={{ urut: 0, jawaban: {} }}
      soal={[
        {
          id: "aaaaaaaa",
          pertanyaan: "Satu?",
          pilihan: [
            { huruf: "C", teks: "cici" },
            { huruf: "A", teks: "ani" },
          ],
        },
        { id: "bbbbbbbb", pertanyaan: "Dua?", pilihan: null },
      ]}
      {...ubahan}
    />,
  );

describe("lembar ujian", () => {
  it("menyimpan ke browser tiap klik, dan ke server sekaligus tiap menit", async () => {
    pasang();
    fireEvent.click(screen.getByRole("radio", { name: /cici/ }));
    expect(JSON.parse(localStorage.getItem("aksara:k1:111-1")!)).toEqual({
      urut: 1,
      jawaban: { aaaaaaaa: "C" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "esaiku" } });
    expect(panggilan).toEqual([]);

    await maju(60);
    expect(panggilan).toEqual([
      {
        alamat: "/api/ujian/k1",
        metode: "PUT",
        isi: { urut: 2, jawaban: { aaaaaaaa: "C", bbbbbbbb: "esaiku" } },
      },
    ]);
    await maju(240);
    expect(panggilan.length).toBeLessThanOrEqual(5);
  });

  it("setelah dimuat ulang memakai jawaban browser kalau lebih baru", () => {
    localStorage.setItem(
      "aksara:k1:111-1",
      JSON.stringify({ urut: 5, jawaban: { aaaaaaaa: "A" } }),
    );
    pasang({ server: { urut: 3, jawaban: { aaaaaaaa: "C" } } });
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /ani/ }).checked).toBe(true);
    cleanup();
    pasang({ server: { urut: 9, jawaban: { aaaaaaaa: "C" } } });
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /cici/ }).checked).toBe(true);
  });

  it("dibuka di dua tab: jawaban dari tab lain ikut masuk", async () => {
    pasang();
    localStorage.setItem(
      "aksara:k1:111-1",
      JSON.stringify({ urut: 7, jawaban: { aaaaaaaa: "A" } }),
    );
    fireEvent(window, new Event("storage"));
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /ani/ }).checked).toBe(true);
    await maju(60);
    expect(panggilan[0].isi).toEqual({ urut: 7, jawaban: { aaaaaaaa: "A" } });
  });

  it("internet putus: memberi tahu, mencoba lagi, dan tidak kehilangan jawaban", async () => {
    server = () => Promise.reject(new TypeError("offline"));
    pasang();
    fireEvent.click(screen.getByRole("radio", { name: /ani/ }));
    await maju(60);
    expect(screen.getByRole("status").textContent).toMatch(/Internet terputus/);

    server = () => ok();
    await maju(15);
    expect(screen.getByRole("status").textContent).toMatch(/tersimpan otomatis/);
    expect(panggilan.at(-1)!.isi.jawaban).toEqual({ aaaaaaaa: "A" });
  });

  it("waktu habis: langsung mengumpulkan sekali, lalu membuka hasil", async () => {
    pasang({ sisaDetik: 5 });
    fireEvent.click(screen.getByRole("radio", { name: /ani/ }));
    await maju(10);
    expect(kiriman("POST")).toHaveLength(1);
    expect(kiriman("POST")[0]).toMatchObject({
      alamat: "/api/ujian/k1/kumpul",
      isi: { jawaban: { aaaaaaaa: "A" } },
    });
    expect(replace).toHaveBeenCalledWith("/siswa/ujian/k1/hasil");
    expect(localStorage).toHaveLength(0);
    await maju(300);
    expect(kiriman("PUT")).toHaveLength(0);
  });

  it("waktu habis saat internet putus: terus mencoba sampai terkirim", async () => {
    server = () => Promise.reject(new TypeError("offline"));
    pasang({ sisaDetik: 2 });
    await maju(12);
    expect(screen.getByRole("status").textContent).toMatch(/Jangan tutup/);
    expect(replace).not.toHaveBeenCalled();
    server = () => ok();
    await maju(6);
    expect(replace).toHaveBeenCalledOnce();
  });

  it("jam mengikuti server, bukan hitungan browser", async () => {
    server = () => ok(120);
    pasang({ sisaDetik: 3000 });
    await maju(61);
    expect(screen.getByRole("timer").textContent).toMatch(/^(02:00|01:\d\d)$/);
  });

  it("berhenti kalau sesinya diambil alih perangkat lain", async () => {
    server = () => new Response(null, { status: 409 });
    pasang();
    await maju(60);
    expect(screen.getByRole("status").textContent).toMatch(/perangkat lain/);
    const jumlah = panggilan.length;
    await maju(1000);
    expect(panggilan).toHaveLength(jumlah);
  });

  it("mengumpulkan butuh konfirmasi dan menyebut yang belum dijawab", async () => {
    pasang();
    fireEvent.click(screen.getByRole("radio", { name: /ani/ }));
    fireEvent.click(screen.getByRole("button", { name: "Kumpulkan" }));
    expect(screen.getByText(/Masih ada 1 soal/)).toBeTruthy();
    expect(panggilan).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Ya, kumpulkan" }));
    await maju(1);
    expect(kiriman("POST")).toHaveLength(1);
  });
});

describe("anti-contek", () => {
  let penuh: boolean;
  const laporan = () => panggilan.filter((p) => p.alamat.endsWith("/pelanggaran"));
  const tekan = async (nama: string) => {
    fireEvent.click(screen.getByRole("button", { name: nama }));
    await maju(0);
  };
  async function pasangTerawasi(ubahan = {}) {
    pasang({ antiContek: true, ...ubahan });
    await tekan("Masuk layar penuh");
  }
  function keluarLayarPenuh() {
    penuh = false;
    fireEvent(document, new Event("fullscreenchange"));
  }

  beforeEach(() => {
    penuh = false;
    for (const [nama, get] of [
      ["fullscreenEnabled", () => true],
      ["fullscreenElement", () => (penuh ? document.documentElement : null)],
    ] as const) {
      Object.defineProperty(document, nama, { configurable: true, get });
    }
    document.documentElement.requestFullscreen = async () => {
      penuh = true;
    };
    document.exitFullscreen = async () => {
      penuh = false;
    };
    let tercatat = 0;
    server = (p) => {
      const { jenis } = p.isi as { jenis?: string[] };
      tercatat += jenis?.length ?? 0;
      return ok(600, tercatat >= 3, tercatat);
    };
  });

  it("soal baru tampil setelah layar penuh, dan keluar lagi waktu selesai", async () => {
    pasang({ antiContek: true });
    expect(screen.queryByText("Satu?")).toBeNull();
    await tekan("Masuk layar penuh");
    expect(penuh).toBe(true);
    expect(screen.getByText("Satu?")).toBeTruthy();
    cleanup();
    expect(penuh).toBe(false);
  });

  it("browser yang menolak layar penuh tidak membuka soal", async () => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error("tidak"));
    pasang({ antiContek: true });
    await tekan("Masuk layar penuh");
    expect(screen.queryByText("Satu?")).toBeNull();
    expect(screen.getByRole("alert").textContent).toMatch(/menolak layar penuh/);
  });

  it("satu gerakan dihitung sekali, dilaporkan bersama jawaban, dan soal ditutup", async () => {
    await pasangTerawasi();
    fireEvent.click(screen.getByRole("radio", { name: /ani/ }));
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    fireEvent(window, new Event("blur"));
    keluarLayarPenuh();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    await maju(1);

    expect(laporan()).toHaveLength(1);
    expect(laporan()[0].isi).toEqual({
      urut: 1,
      jawaban: { aaaaaaaa: "A" },
      jenis: ["pindah-tab"],
      dasar: 0,
    });
    expect(screen.queryByText("Satu?")).toBeNull();
    expect(screen.getByRole("alert").textContent).toMatch(/Pindah tab.*1 dari 3/);
    await tekan("Kembali ke ujian");
    expect(screen.getByRole<HTMLInputElement>("radio", { name: /ani/ }).checked).toBe(true);
  });

  it("salin tempel dicegah dan dicatat", async () => {
    await pasangTerawasi();
    const tempel = new Event("paste", { cancelable: true, bubbles: true });
    fireEvent(document.body, tempel);
    await maju(1);
    expect(tempel.defaultPrevented).toBe(true);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["salin-tempel"] });
  });

  it("setelah batasnya tercapai langsung ke hasil", async () => {
    await pasangTerawasi();
    for (let i = 0; i < 3; i++) {
      keluarLayarPenuh();
      await maju(3);
      if (i < 2) await tekan("Kembali ke ujian");
    }
    expect(laporan()).toHaveLength(3);
    expect(replace).toHaveBeenCalledWith("/siswa/ujian/k1/hasil");
  });

  it("pelanggaran saat internet putus menyusul, tanpa dihitung dua kali", async () => {
    await pasangTerawasi();
    const normal = server;
    server = () => Promise.reject(new TypeError("offline"));
    keluarLayarPenuh();
    await maju(3);
    await tekan("Kembali ke ujian");
    keluarLayarPenuh();
    await maju(3);
    server = normal;
    await maju(20);
    expect(laporan().at(-1)!.isi).toMatchObject({
      jenis: ["keluar-layar-penuh", "keluar-layar-penuh"],
      dasar: 0,
    });
    const jumlah = laporan().length;
    await maju(120);
    expect(laporan()).toHaveLength(jumlah);
    expect(screen.getByRole("alert").textContent).toMatch(/2 dari 3/);
  });

  it("melanggar selagi menyimpan menunggu giliran, tidak dikirim berbarengan", async () => {
    await pasangTerawasi();
    const normal = server;
    let [berjalan, terbanyak] = [0, 0];
    server = async (p) => {
      terbanyak = Math.max(terbanyak, ++berjalan);
      await new Promise((r) => setTimeout(r, 5000));
      berjalan -= 1;
      return normal(p);
    };
    while (panggilan.length === 0) await maju(1);
    keluarLayarPenuh();
    await maju(20);
    expect(laporan()).toHaveLength(1);
    expect(terbanyak).toBe(1);
  });

  it("memuat ulang halaman bukan pelanggaran", async () => {
    await pasangTerawasi();
    fireEvent(window, new Event("pagehide"));
    keluarLayarPenuh();
    await maju(3);
    expect(laporan()).toHaveLength(0);
  });

  const sembunyikan = async () => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    await maju(3);
  };

  it("pindah tab setelah memuat ulang tetap tercatat, sekali", async () => {
    pasang({ antiContek: true });
    await sembunyikan();
    expect(laporan()).toHaveLength(0);

    await tekan("Masuk layar penuh");
    cleanup();
    pasang({ antiContek: true });
    fireEvent(window, new Event("pagehide"));
    await sembunyikan();
    expect(laporan()).toHaveLength(0);
    cleanup();
    pasang({ antiContek: true });
    await sembunyikan();
    await sembunyikan();
    expect(laporan()).toHaveLength(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["pindah-tab"] });
    expect(screen.getByRole("alert").textContent).toMatch(/Pindah tab.*1 dari 3/);
  });

  it("pelanggaran yang belum terkirim tidak hilang karena memuat ulang", async () => {
    await pasangTerawasi();
    const normal = server;
    server = () => Promise.reject(new TypeError("offline"));
    keluarLayarPenuh();
    await maju(3);
    cleanup();

    server = normal;
    panggilan = [];
    pasang({ antiContek: true });
    await maju(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["keluar-layar-penuh"], dasar: 0 });
    cleanup();

    panggilan = [];
    pasang({ antiContek: true, pelanggaran: 1 });
    await maju(120);
    expect(laporan()).toHaveLength(0);
  });

  it("yang sudah sampai lewat titipan, atau sudah dimaafkan guru, tidak dikirim lagi", async () => {
    const simpan = (dasar: number) =>
      localStorage.setItem(
        "aksara:k1:111-1:lapor",
        JSON.stringify({ dasar, jenis: ["cetak", "pindah-tab"] }),
      );
    simpan(0);
    pasang({ antiContek: true, pelanggaran: 1 });
    await maju(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["pindah-tab"], dasar: 1 });
    cleanup();

    panggilan = [];
    simpan(2);
    pasang({ antiContek: true, pelanggaran: 0 });
    await maju(120);
    expect(laporan()).toHaveLength(0);
  });

  it("tanpa anti-contek tidak ada yang diawasi", async () => {
    pasang();
    fireEvent(document.body, new Event("paste", { cancelable: true, bubbles: true }));
    fireEvent(document, new Event("fullscreenchange"));
    await maju(3);
    expect(laporan()).toHaveLength(0);
    expect(screen.getByText("Satu?")).toBeTruthy();
  });
});
