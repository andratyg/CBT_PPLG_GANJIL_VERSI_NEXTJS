// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IsiLembarUjian } from "@/features/pengerjaan/isi-lembar-ujian";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

type Panggilan = {
  alamat: string;
  metode: string;
  isi: { urut: number; jawaban: object };
  /** Dikirim dengan keepalive, jadi tetap sampai walau halamannya ditutup. */
  titip?: true;
};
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
    const p: Panggilan = {
      alamat,
      metode: opsi.method!,
      isi: JSON.parse(String(opsi.body)),
      ...(opsi.keepalive && { titip: true }),
    };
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
      terakhir={null}
      babak={0}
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
  let batas: number;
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
    batas = 3;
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
      return ok(600, tercatat >= batas, tercatat);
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

  const sembunyikan = async (detik = 3) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    await maju(detik);
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    fireEvent(document, new Event("visibilitychange"));
    await maju(3);
  };
  /** Urutan kejadian di browser waktu halaman ditutup atau dimuat ulang. */
  const tutupHalaman = () => {
    fireEvent(window, new Event("pagehide"));
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    cleanup();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
  };

  it("keluar lagi selagi dijeda tetap dihitung, dan di batasnya dikumpulkan", async () => {
    batas = 4;
    await pasangTerawasi({ maksPelanggaran: 4 });
    for (let kali = 1; kali <= 3; kali++) {
      await sembunyikan();
      expect(screen.getByRole("alert").textContent).toContain(`${kali} dari 4`);
    }
    expect(replace).not.toHaveBeenCalled();
    await sembunyikan();
    expect(laporan()).toHaveLength(4);
    expect(replace).toHaveBeenCalledWith("/siswa/ujian/k1/hasil");
  });

  it("sekali keluar dihitung sekali, walau lama dan memicu beberapa kejadian", async () => {
    const fokus = vi.spyOn(document, "hasFocus").mockReturnValue(false);
    await pasangTerawasi();
    fireEvent(window, new Event("blur"));
    await maju(30);
    await sembunyikan(30);
    expect(laporan()).toHaveLength(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["keluar-jendela"] });

    fokus.mockReturnValue(true);
    fireEvent(window, new Event("focus"));
    fokus.mockReturnValue(false);
    fireEvent(window, new Event("blur"));
    await maju(3);
    expect(laporan()).toHaveLength(2);
    fokus.mockRestore();
  });

  it("menutup atau memuat ulang halaman langsung dihitung, sekali", async () => {
    await pasangTerawasi();
    fireEvent.click(screen.getByRole("radio", { name: /ani/ }));
    tutupHalaman();
    await maju(3);
    expect(panggilan).toEqual([
      {
        alamat: "/api/ujian/k1/pelanggaran",
        metode: "POST",
        titip: true,
        isi: {
          urut: 1,
          jawaban: { aaaaaaaa: "A" },
          jenis: ["keluar-halaman"],
          dasar: 0,
        },
      },
    ]);

    // Titipannya sudah sampai waktu halamannya terbuka lagi.
    panggilan = [];
    pasang({ antiContek: true, pelanggaran: 1, terakhir: "keluar-halaman" });
    expect(screen.getByRole("alert").textContent).toMatch(/memuat ulang.*1 dari 3/);
    await maju(5);
    expect(laporan()).toHaveLength(0);
    // Memuat ulang bukan jalan buat pindah tab tanpa tercatat.
    await sembunyikan();
    expect(laporan()).toHaveLength(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["pindah-tab"], dasar: 1 });
  });

  it("titipan yang tidak sampai dikirim ulang begitu halamannya dibuka", async () => {
    await pasangTerawasi();
    tutupHalaman();
    panggilan = [];
    pasang({ antiContek: true });
    expect(screen.getByRole("alert").textContent).toMatch(/memuat ulang.*1 dari 3/);
    await maju(1);
    expect(laporan()).toHaveLength(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["keluar-halaman"], dasar: 0 });
  });

  it("memuat ulang selagi dijeda juga dihitung", async () => {
    await pasangTerawasi();
    await sembunyikan();
    tutupHalaman();
    expect(laporan()).toHaveLength(2);
    expect(laporan()[1].isi).toMatchObject({ jenis: ["keluar-halaman"], dasar: 1 });
  });

  it("menutup tab yang sudah ditinggal tidak dihitung dua kali", async () => {
    await pasangTerawasi();
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    fireEvent(document, new Event("visibilitychange"));
    await maju(10);
    tutupHalaman();
    await maju(3);
    expect(laporan()).toHaveLength(1);
  });

  it("tombol kembali dihitung, lalu halamannya dimuat dari awal", async () => {
    const muatUlang = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    await pasangTerawasi();
    fireEvent(window, new Event("popstate"));
    tutupHalaman();
    await maju(3);
    expect(laporan()).toHaveLength(1);
    expect(laporan()[0]).toMatchObject({ titip: true, isi: { jenis: ["keluar-halaman"] } });
    expect(muatUlang).toHaveBeenCalledOnce();
    muatUlang.mockRestore();
  });

  it("sebelum soalnya tampil, atau setelah dikumpulkan, keluar tidak dihitung", async () => {
    pasang({ antiContek: true });
    await sembunyikan();
    tutupHalaman();
    expect(laporan()).toHaveLength(0);

    server = () => new Promise(() => {});
    await pasangTerawasi();
    fireEvent.click(screen.getByRole("button", { name: "Kumpulkan" }));
    fireEvent.click(screen.getByRole("button", { name: "Ya, kumpulkan" }));
    tutupHalaman();
    await maju(3);
    expect(laporan()).toHaveLength(0);
  });

  it("tombol kembali selagi mengumpulkan tidak memutus pengirimannya", async () => {
    const muatUlang = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    await pasangTerawasi();
    server = () => Promise.reject(new TypeError("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Kumpulkan" }));
    fireEvent.click(screen.getByRole("button", { name: "Ya, kumpulkan" }));
    fireEvent(window, new Event("popstate"));
    server = () => Response.json({ selesai: true });
    await maju(5);
    expect(muatUlang).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/siswa/ujian/k1/hasil");
    muatUlang.mockRestore();
  });

  it("layar tidak dibiarkan mati sendiri, karena itu terhitung pindah tab", async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ release }));
    vi.stubGlobal("navigator", { wakeLock: { request } });
    await pasangTerawasi();
    expect(request).toHaveBeenCalledExactlyOnceWith("screen");

    // Browser melepasnya sendiri begitu tabnya ditinggal, jadi diminta lagi.
    await sembunyikan();
    expect(request).toHaveBeenCalledTimes(2);

    release.mockClear();
    cleanup();
    expect(release).toHaveBeenCalledOnce();
  });

  it("browser yang menolak menjaga layar tetap bisa dipakai ujian", async () => {
    vi.stubGlobal("navigator", {
      wakeLock: { request: () => Promise.reject(new Error("baterai tipis")) },
    });
    await pasangTerawasi();
    expect(screen.getByText("Satu?")).toBeTruthy();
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

  it("yang sudah sampai lewat titipan tidak dikirim lagi", async () => {
    localStorage.setItem(
      "aksara:k1:111-1:lapor",
      JSON.stringify({ babak: 0, dasar: 0, jenis: ["cetak", "pindah-tab"] }),
    );
    pasang({ antiContek: true, pelanggaran: 1 });
    await maju(1);
    expect(laporan()[0].isi).toMatchObject({ jenis: ["pindah-tab"], dasar: 1 });
  });

  it("yang sudah dimaafkan guru lewat Buka lagi tidak ikut terkirim lagi", async () => {
    await pasangTerawasi({ maksPelanggaran: 1 });
    tutupHalaman();
    panggilan = [];
    pasang({ antiContek: true, maksPelanggaran: 1, babak: 1 });
    expect(screen.queryByRole("alert")).toBeNull();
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
