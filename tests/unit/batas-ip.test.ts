import { beforeEach, expect, it, vi } from "vitest";

import { batalkanHitungan, lolosBatasIp } from "@/lib/batas-ip";

let ip = "";
let nomor = 0;
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `${ip}, 10.0.0.1` }),
}));
beforeEach(() => {
  ip = `192.0.2.${++nomor}`;
});

it("satu sekolah yang masuk bersamaan dari satu IP tidak saling mengunci", async () => {
  for (let i = 0; i < 1000; i++) {
    expect(await lolosBatasIp()).toBe(true);
    await batalkanHitungan();
  }
});

it("yang gagal terus ditahan, tanpa ikut menahan IP lain", async () => {
  // Dihitung sebelum diperiksa, jadi kiriman yang berbarengan ikut tertahan.
  const hasil = await Promise.all(Array.from({ length: 400 }, lolosBatasIp));
  expect(hasil.filter(Boolean)).toHaveLength(300);
  expect(await lolosBatasIp()).toBe(false);
  ip = "198.51.100.1";
  expect(await lolosBatasIp()).toBe(true);
});
