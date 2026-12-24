import { Isian, Pilihan } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import type { Rombel } from "@/features/rombel/rombel.schema";
import type { HasilAksi } from "@/lib/aksi";
import { isianWib } from "@/lib/waktu";

import { TIPE, type PengaturanKuis } from "./kuis.schema";

const BAWAAN: PengaturanKuis = {
  judul: "",
  tipe: "ujian",
  rombelIds: [],
  durasiMenit: 60,
  kkm: 75,
  mulaiPada: null,
  selesaiPada: null,
  acakSoal: true,
  tampilkanNilai: true,
  antiContek: true,
  maksPelanggaran: 3,
};

function Centang({
  label,
  ...sisa
}: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex items-center gap-3">
      <input type="checkbox" className="size-5 accent-bata" {...sisa} />
      {label}
    </label>
  );
}

export function FormKuis({
  aksi,
  tombol,
  kelas,
  isi = BAWAAN,
}: {
  aksi: (lama: HasilAksi, form: FormData) => Promise<HasilAksi>;
  tombol: string;
  kelas: Rombel[];
  isi?: PengaturanKuis;
}) {
  return (
    <FormAksi aksi={aksi} tombol={tombol} className="grid gap-5">
      <Isian label="Judul" name="judul" required maxLength={200} defaultValue={isi.judul} />
      <Pilihan label="Jenis" name="tipe" defaultValue={isi.tipe}>
        <option value="ujian">{TIPE.ujian}, cuma sekali</option>
        <option value="kuis">{TIPE.kuis}, boleh diulang</option>
      </Pilihan>
      <fieldset>
        <legend className="mb-2 font-semibold">Kelas</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {kelas.map(({ id, nama }) => (
            <Centang
              key={id}
              label={nama}
              name="rombelIds"
              value={id}
              defaultChecked={isi.rombelIds.includes(id)}
            />
          ))}
        </div>
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Isian
          label="Durasi (menit)"
          name="durasiMenit"
          type="number"
          required
          min={1}
          max={300}
          defaultValue={isi.durasiMenit}
        />
        <Isian
          label="KKM"
          name="kkm"
          type="number"
          required
          min={0}
          max={100}
          defaultValue={isi.kkm}
        />
        <Isian
          label="Mulai (WIB)"
          name="mulaiPada"
          type="datetime-local"
          defaultValue={isianWib(isi.mulaiPada)}
          bantuan="Boleh kosong."
        />
        <Isian
          label="Selesai (WIB)"
          name="selesaiPada"
          type="datetime-local"
          defaultValue={isianWib(isi.selesaiPada)}
          bantuan="Boleh kosong. Lewat jam ini semua ujian berhenti."
        />
      </div>
      <Centang
        label="Acak urutan soal dan pilihan tiap siswa"
        name="acakSoal"
        defaultChecked={isi.acakSoal}
      />
      <Centang
        label="Siswa langsung melihat nilainya"
        name="tampilkanNilai"
        defaultChecked={isi.tampilkanNilai}
      />
      <fieldset className="grid gap-4 border-t border-garis pt-5">
        <legend className="sr-only">Anti-contek</legend>
        <Centang
          label="Wajib layar penuh dan catat pelanggaran"
          name="antiContek"
          defaultChecked={isi.antiContek}
        />
        <Isian
          label="Kumpulkan otomatis setelah berapa pelanggaran"
          name="maksPelanggaran"
          type="number"
          required
          min={0}
          max={20}
          defaultValue={isi.maksPelanggaran}
          bantuan="Isi 1 kalau sekali keluar langsung dikumpulkan, atau 0 kalau cuma mau dicatat."
        />
      </fieldset>
    </FormAksi>
  );
}
