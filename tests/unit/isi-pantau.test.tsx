// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { dengarSesi } from "@/features/pengerjaan/dengar-sesi";
import { IsiPantau } from "@/features/pengerjaan/isi-pantau";
import type { SesiPantau } from "@/features/pengerjaan/pantauan";
import { paksaKumpulSiswa } from "@/features/pengerjaan/pengawasan.actions";

vi.mock("@/features/pengerjaan/dengar-sesi", () => ({ dengarSesi: vi.fn() }));
vi.mock("@/features/pengerjaan/pengawasan.actions", () => ({
  siapkanPantauan: async () => ({ tiket: "tiket", kini: 1_000_000 }),
  paksaKumpulSiswa: vi.fn(async () => ({ ok: true, pesan: "Dihentikan." })),
  izinkanPindahPerangkat: vi.fn(),
  bukaLagiUjian: vi.fn(),
}));

const sesi = (nis: string, ubahan: Partial<SesiPantau> = {}): SesiPantau => ({
  id: `${nis}-1`,
  nis,
  nama: `Siswa ${nis}`,
  percobaan: 1,
  selesai: false,
  batasPada: 1_600_000,
  tandaTerakhir: 1_000_000,
  terjawab: 4,
  pelanggaran: [],
  dihentikan: null,
  ...ubahan,
});
const berhenti = vi.fn();
let kirim: (semua: SesiPantau[], terputus?: boolean) => void;
let gagalkan: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(dengarSesi).mockImplementation(async (_id, _tiket, berubah, gagal) => {
    kirim = (semua, terputus = false) => berubah(semua, terputus);
    gagalkan = gagal;
    return berhenti;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

async function pasang(semua: SesiPantau[]) {
  const layar = render(
    <IsiPantau
      kuisId="k1"
      jumlahSoal={10}
      siswa={["1", "2", "3"].map((nis) => ({ nis, nama: `Siswa ${nis}`, kelas: "XI A" }))}
    />,
  );
  await act(() => vi.advanceTimersByTimeAsync(0));
  act(() => kirim(semua));
  return layar;
}
const baris = (nama: string) => screen.getByText(nama).closest("li")!;

it("menunjukkan keadaan tiap siswa dan berubah sendiri", async () => {
  const { unmount } = await pasang([
    sesi("1"),
    sesi("2", { pelanggaran: [{ jenis: "pindah-tab", pada: 0 }] }),
  ]);
  expect(baris("Siswa 1").textContent).toMatch(/4 dari 10 dijawab.*sisa 10:00.*Mengerjakan/);
  expect(baris("Siswa 2").textContent).toMatch(/1 pelanggaran, terakhir pindah tab/);
  expect(baris("Siswa 3").textContent).toMatch(/Belum mulai/);

  await act(() => vi.advanceTimersByTimeAsync(151_000));
  expect(baris("Siswa 1").textContent).toMatch(/Terputus/);
  act(() => kirim([sesi("1", { selesai: true })]));
  expect(baris("Siswa 1").textContent).toMatch(/Sudah mengumpulkan/);

  unmount();
  expect(berhenti).toHaveBeenCalledOnce();
});

it("bisa menyaring yang perlu dilihat", async () => {
  await pasang([sesi("1"), sesi("2", { dihentikan: "guru" })]);
  fireEvent.click(screen.getByRole("checkbox", { name: /perlu dilihat \(1\)/ }));
  expect(screen.queryByText("Siswa 1")).toBeNull();
  expect(screen.getByText("Siswa 2")).toBeTruthy();
});

it("tindakan mengenai siswa di barisnya, dan yang selesai tidak bisa dihentikan", async () => {
  await pasang([sesi("1"), sesi("2"), sesi("3", { selesai: true })]);
  const tombol = (nama: string) =>
    within(baris(nama)).queryByRole("button", { name: "Kumpulkan sekarang", hidden: true });
  expect(tombol("Siswa 3")).toBeNull();
  fireEvent.click(tombol("Siswa 2")!);
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(vi.mocked(paksaKumpulSiswa).mock.calls[0].slice(0, 2)).toEqual(["k1", "2-1"]);
});

it("memberi tahu kalau sambungannya putus", async () => {
  await pasang([]);
  act(() => gagalkan());
  expect(screen.getByRole("alert").textContent).toMatch(/Muat ulang/);
});

it("internet guru yang putus tidak terlihat seperti semua siswa terputus", async () => {
  await pasang([sesi("1")]);
  expect(screen.queryByRole("alert")).toBeNull();
  act(() => kirim([sesi("1")], true));
  expect(screen.getByRole("alert").textContent).toMatch(/Internetmu terputus/);
  act(() => kirim([sesi("1")]));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("siswa di luar daftar kelas tetap kelihatan", async () => {
  await pasang([sesi("9")]);
  expect(baris("Siswa 9").textContent).toMatch(/Mengerjakan/);
});
