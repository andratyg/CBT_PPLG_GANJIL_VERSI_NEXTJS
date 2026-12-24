// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";

import { BersihkanLokal } from "@/features/pengerjaan/bersihkan-lokal";

const kunci = () => Object.keys({ ...localStorage }).sort();

beforeEach(() => {
  localStorage.clear();
  for (const k of [
    "aksara:k1:111-1",
    "aksara:k1:111-1:lapor",
    "aksara:k2:111-1",
    "aksara:k1:1112-1",
    "aksara:k1:1112-1:dibuka",
    "punya-situs-lain",
  ]) {
    localStorage.setItem(k, "x");
  }
});
afterEach(cleanup);

it("jawaban siswa sebelumnya dibuang dari komputer yang dipakai bergantian", () => {
  render(<BersihkanLokal nis="111" />);
  expect(kunci()).toEqual([
    "aksara:k1:111-1",
    "aksara:k1:111-1:lapor",
    "aksara:k2:111-1",
    "punya-situs-lain",
  ]);
});

it("jawaban sendiri dibuang setelah ujiannya selesai, ujian lain tidak", () => {
  render(<BersihkanLokal nis="111" kuisId="k1" sesiId="111-1" />);
  expect(kunci()).toEqual(["aksara:k2:111-1", "punya-situs-lain"]);
});
