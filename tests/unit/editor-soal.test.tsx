// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EditorSoal } from "@/features/kuis/editor-soal";
import { bacaBerkasSoal, simpanDaftarSoal } from "@/features/kuis/soal.actions";
import type { Soal } from "@/features/kuis/soal.schema";

vi.mock("@/features/kuis/soal.actions", () => ({
  simpanDaftarSoal: vi.fn(),
  bacaBerkasSoal: vi.fn(),
}));

const PG: Soal = {
  id: "aaaaaaaa",
  jenis: "pg",
  pertanyaan: "2 + 2 = ...",
  pilihan: { A: "3", B: "4", C: "5", D: "6" },
  kunci: "B",
  bobot: null,
};
const ESAI: Soal = { id: "bbbbbbbb", jenis: "esai", pertanyaan: "Jelaskan.", bobot: 5 };

const klik = (nama: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name: nama }));
const ketik = (label: string, value: string, ke = 0) =>
  fireEvent.change(screen.getAllByLabelText(label)[ke], { target: { value } });

beforeEach(() => {
  vi.mocked(simpanDaftarSoal).mockResolvedValue({ ok: true, pesan: "Tersimpan." });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("mengirim soal yang diketik dan diurutkan guru", async () => {
  render(<EditorSoal kuisId="k1" awal={[ESAI]} terkunci={false} />);
  klik("Tambah pilihan ganda");
  ketik("Pertanyaan", PG.pertanyaan, 1);
  for (const [huruf, teks] of Object.entries(PG.pilihan)) ketik(`Pilihan ${huruf}`, teks);
  fireEvent.click(screen.getByLabelText("Kunci B"));
  fireEvent.click(screen.getAllByRole("button", { name: "Naikkan" })[1]);
  klik("Simpan 2 soal");

  await screen.findByText("Tersimpan.");
  expect(simpanDaftarSoal).toHaveBeenCalledWith("k1", [
    { ...PG, id: expect.stringMatching(/^[0-9a-f]{8}$/) },
    ESAI,
  ]);
  expect(screen.queryByText(/belum disimpan/)).toBeNull();
});

it("yang diketik selama menyimpan tetap ditandai belum disimpan", async () => {
  const server = Promise.withResolvers<{ ok: true; pesan: string }>();
  vi.mocked(simpanDaftarSoal).mockReturnValue(server.promise);
  render(<EditorSoal kuisId="k1" awal={[PG]} terkunci={false} />);
  ketik("Pertanyaan", "Versi satu");
  klik("Simpan 1 soal");
  ketik("Pertanyaan", "Versi dua");
  server.resolve({ ok: true, pesan: "Tersimpan." });

  await screen.findByText("Tersimpan.");
  expect(screen.getByText(/belum disimpan/)).toBeTruthy();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Simpan 1 soal" })).toHaveProperty(
      "disabled",
      false,
    ),
  );
});

it("impor menambah ke daftar, atau menunjukkan baris yang salah", async () => {
  render(<EditorSoal kuisId="k1" awal={[ESAI]} terkunci={false} />);
  const form = screen.getByLabelText("Berkas .xlsx").closest("form")!;

  vi.mocked(bacaBerkasSoal).mockResolvedValueOnce({ soal: [], galat: ["Baris 3: salah."] });
  fireEvent.submit(form);
  await screen.findByText("Baris 3: salah.");
  expect(screen.getAllByLabelText("Pertanyaan")).toHaveLength(1);

  vi.mocked(bacaBerkasSoal).mockResolvedValueOnce({ soal: [PG], galat: [] });
  fireEvent.submit(form);
  await screen.findByText(/1 soal masuk ke daftar/);
  expect(screen.getAllByLabelText("Pertanyaan")).toHaveLength(2);
  expect(screen.queryByText("Baris 3: salah.")).toBeNull();
});

it("setelah ada yang mengerjakan, soal tidak bisa ditambah atau dihapus", () => {
  render(<EditorSoal kuisId="k1" awal={[PG]} terkunci />);
  expect(screen.queryByRole("button", { name: /Tambah|Hapus/ })).toBeNull();
  expect(screen.queryByLabelText("Berkas .xlsx")).toBeNull();
  expect(screen.getByLabelText("Pertanyaan")).toBeTruthy();
});

it("internet putus waktu menyimpan atau mengimpor tidak menghilangkan ketikan", async () => {
  vi.mocked(simpanDaftarSoal).mockRejectedValueOnce(new TypeError("Failed to fetch"));
  vi.mocked(bacaBerkasSoal).mockRejectedValueOnce(new TypeError("Failed to fetch"));
  render(<EditorSoal kuisId="k1" awal={[PG]} terkunci={false} />);
  ketik("Pertanyaan", "Ketikan panjang");
  klik("Simpan 1 soal");
  expect((await screen.findByRole("alert")).textContent).toMatch(/Cek internet/);
  expect(screen.getByLabelText<HTMLTextAreaElement>("Pertanyaan").value).toBe(
    "Ketikan panjang",
  );
  expect(screen.getByText(/belum disimpan/)).toBeTruthy();

  fireEvent.submit(screen.getByLabelText("Berkas .xlsx").closest("form")!);
  await screen.findByText(/Pilih ulang berkasnya/);
  expect(screen.getAllByLabelText("Pertanyaan")).toHaveLength(1);
});

it("bertanya dulu kalau guru menekan tautan selagi ada yang belum disimpan", () => {
  const yakin = vi.fn(() => false);
  vi.stubGlobal("confirm", yakin);
  render(
    <>
      <a href="#lain">Kembali</a>
      <EditorSoal kuisId="k1" awal={[PG]} terkunci={false} />
    </>,
  );
  const tekan = () => fireEvent.click(screen.getByText("Kembali"));
  expect(tekan()).toBe(true);
  expect(yakin).not.toHaveBeenCalled();

  ketik("Pertanyaan", "Ketikan panjang");
  expect(tekan()).toBe(false);
  yakin.mockReturnValue(true);
  expect(tekan()).toBe(true);
  vi.unstubAllGlobals();
});
