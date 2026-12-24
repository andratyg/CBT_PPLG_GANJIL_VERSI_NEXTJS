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

const ok = (sisaDetik = 600, selesai = false) => Response.json({ sisaDetik, selesai });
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
