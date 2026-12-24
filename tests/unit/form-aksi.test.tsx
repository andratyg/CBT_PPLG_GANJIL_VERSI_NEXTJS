// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { Component, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Isian } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import type { HasilAksi } from "@/lib/aksi";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Pengganti app/error.tsx, yang menghapus seluruh isi halaman. */
class HalamanError extends Component<{ children: ReactNode }, { digest?: string }> {
  state = { digest: undefined };
  static getDerivedStateFromError = ({ digest = "putus" }) => ({ digest });
  render() {
    return this.state.digest ? <p>Error {this.state.digest}</p> : this.props.children;
  }
}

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

  it("internet putus jadi pesan, dan isiannya tidak hilang", async () => {
    let sambung = false;
    render(
      <HalamanError>
        <FormAksi
          tombol="Simpan"
          aksi={async () => {
            if (!sambung) throw new TypeError("Failed to fetch");
            return { ok: true, pesan: "Disimpan." };
          }}
        >
          <Isian label="Nama" name="nama" />
        </FormAksi>
      </HalamanError>,
    );
    const isian = screen.getByLabelText<HTMLInputElement>("Nama");
    fireEvent.change(isian, { target: { value: "Ani" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Cek internet/);
    expect(isian.value).toBe("Ani");

    sambung = true;
    fireEvent.click(await screen.findByRole("button", { name: "Simpan" }));
    await screen.findByText("Disimpan.");
  });

  it("pengalihan halaman dari server tetap diteruskan", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <HalamanError>
        <FormAksi tombol="Lanjut" aksi={async () => redirect("/siswa")} />
      </HalamanError>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    await act(async () => {});
    await screen.findByText(/NEXT_REDIRECT;.*\/siswa/);
  });
});
