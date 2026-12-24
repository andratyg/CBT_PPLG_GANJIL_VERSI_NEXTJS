// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { simpanPengguna } from "@/features/auth/auth.service";
import { FormMasuk } from "@/features/auth/form-masuk";
import { clientAuth } from "@/lib/firebase-client";

const { masukGuru } = vi.hoisted(() => ({ masukGuru: vi.fn() }));
vi.mock("@/features/auth/auth.actions", () => ({ masukGuru }));

const akun = { email: "form@contoh.test", password: "password-tes" };

beforeAll(async () => {
  vi.stubEnv(
    "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL",
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`,
  );
  await simpanPengguna({ ...akun, nama: "Form", peran: "guru" });
});
beforeEach(() => {
  masukGuru.mockReset().mockResolvedValue({ pesan: "" });
});
afterEach(cleanup);

function isiDanKirim(email: string, password: string) {
  render(<FormMasuk />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole("button", { name: "Masuk" }));
}

describe("FormMasuk", () => {
  it("mengirim ID token ke server, bukan password, lalu keluar dari Firebase", async () => {
    isiDanKirim(akun.email, akun.password);
    await waitFor(() => expect(masukGuru).toHaveBeenCalledOnce());

    const [token, ...lain] = masukGuru.mock.calls[0];
    expect(token.split(".")).toHaveLength(3);
    expect(token).not.toContain(akun.password);
    expect(lain).toEqual([]);
    expect(clientAuth().currentUser).toBeNull();
    expect(localStorage).toHaveLength(0);
  });

  it("menampilkan pesan saat password salah dan mempertahankan email", async () => {
    isiDanKirim(akun.email, "salah-banget");
    await screen.findByText("Email atau password salah.");
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe(akun.email);
    expect(masukGuru).not.toHaveBeenCalled();
  });

  it("tidak menghubungi server kalau emailnya salah tulis", async () => {
    isiDanKirim("guru", "x");
    await screen.findByText(/Tulis email yang benar/);
    expect(masukGuru).not.toHaveBeenCalled();
  });

  it("menampilkan penolakan dari server", async () => {
    masukGuru.mockResolvedValue({ pesan: "Akun ini belum terdaftar sebagai guru." });
    isiDanKirim(akun.email, akun.password);
    await screen.findByText("Akun ini belum terdaftar sebagai guru.");
  });

  it("internet putus setelah password benar jadi pesan, bukan halaman error", async () => {
    masukGuru.mockRejectedValue(new TypeError("Failed to fetch"));
    isiDanKirim(akun.email, akun.password);
    await screen.findByText(/Cek internet/);
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe(akun.email);
  });
});
