// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Isian } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import type { HasilAksi } from "@/lib/aksi";

afterEach(cleanup);

function pasang(jawaban: HasilAksi, kosongkan = false) {
  const diterima: string[] = [];
  render(
    <FormAksi
      tombol="Simpan"
      kosongkan={kosongkan}
      aksi={async (_, form) => {
        diterima.push(String(form.get("nama")));
        return jawaban;
      }}
    >
      <Isian label="Nama" name="nama" />
    </FormAksi>,
  );
  const isian = screen.getByLabelText<HTMLInputElement>("Nama");
  fireEvent.change(isian, { target: { value: "Ani" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  return { diterima, isian };
}

describe("FormAksi", () => {
  it("mempertahankan isian kalau ditolak", async () => {
    const { diterima, isian } = pasang({ ok: false, pesan: "Belum benar." }, true);
    expect((await screen.findByRole("alert")).textContent).toBe("Belum benar.");
    expect(isian.value).toBe("Ani");
    expect(diterima).toEqual(["Ani"]);
  });

  it("mengosongkan isian setelah berhasil kalau diminta", async () => {
    const { isian } = pasang({ ok: true, pesan: "Ditambahkan." }, true);
    await screen.findByText("Ditambahkan.");
    expect(isian.value).toBe("");
  });

  it("selain itu isiannya dibiarkan", async () => {
    const { isian } = pasang({ ok: true, pesan: "Disimpan." });
    await screen.findByText("Disimpan.");
    expect(isian.value).toBe("Ani");
  });
});
