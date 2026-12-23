import { Isian } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";

import { masukSebagaiSiswa } from "./akses.actions";

export function FormMasukSiswa() {
  return (
    <FormAksi aksi={masukSebagaiSiswa} tombol="Masuk" className="mt-4 grid gap-4">
      <Isian
        label="NIS"
        name="nis"
        required
        inputMode="numeric"
        maxLength={20}
        autoComplete="off"
      />
      <Isian
        label="Kode"
        name="kode"
        type="password"
        required
        maxLength={50}
        autoComplete="off"
        bantuan="Baru pertama masuk? Kodenya NIS-mu."
      />
    </FormAksi>
  );
}
