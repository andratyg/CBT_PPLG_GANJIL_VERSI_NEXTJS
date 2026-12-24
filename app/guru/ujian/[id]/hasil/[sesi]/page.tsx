import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Isian, Kartu } from "@/components/dasar";
import { FormAksi } from "@/components/form-aksi";
import { Kembali } from "@/components/kembali";
import { ambilKuis, ambilSoal } from "@/features/kuis/kuis.service";
import { esaiTerisi } from "@/features/kuis/nilai";
import { HURUF } from "@/features/kuis/soal.schema";
import {
  bukaLagiUjian,
  nilaiEsaiSiswa,
} from "@/features/pengerjaan/pengawasan.actions";
import { PELANGGARAN } from "@/features/pengerjaan/pengerjaan.schema";
import { esaiBerikutnya, sesiSiswa } from "@/features/pengerjaan/sesi.service";
import { wajibGuru } from "@/lib/sesi";
import { waktuWib } from "@/lib/waktu";

export const metadata: Metadata = { title: "Jawaban siswa" };

export default async function HalamanJawabanSiswa({
  params,
}: PageProps<"/guru/ujian/[id]/hasil/[sesi]">) {
  const guru = await wajibGuru();
  const { id, sesi: sesiId } = await params;
  const kuis = await ambilKuis(id, guru);
  if (!kuis) notFound();
  // Id sesi berbentuk "nis-percobaan".
  const nis = sesiId.slice(0, sesiId.lastIndexOf("-"));
  const [semua, soal, berikutnya] = await Promise.all([
    sesiSiswa(id, nis),
    ambilSoal(id),
    esaiBerikutnya(id, nis),
  ]);
  const sesi = semua.find((s) => s.id === sesiId);
  if (!sesi) notFound();

  const { hasil, jawaban } = sesi;
  const percobaanLain = semua.filter((s) => s.id !== sesi.id);
  const esai = soal
    .map((s, i) => ({ ...s, nomor: i + 1 }))
    .filter((s) => s.jenis === "esai");
  const adaYangDinilai = hasil && esai.some((s) => esaiTerisi(s, jawaban));

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Kembali ke={`/guru/ujian/${id}/hasil`}>hasil ujian</Kembali>
      <h1 className="font-judul text-4xl font-semibold text-papan">{sesi.nama}</h1>
      <p className="mt-2">
        {kuis.judul}. Mulai {waktuWib(sesi.mulaiPada)}
        {sesi.dikumpulkanPada && `, dikumpulkan ${waktuWib(sesi.dikumpulkanPada)}`}.
      </p>
      {percobaanLain.length > 0 && (
        <p className="mt-1">
          Ini percobaan ke-{sesi.percobaan}. Lihat juga{" "}
          {percobaanLain.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ", "}
              <Link
                href={`/guru/ujian/${id}/hasil/${s.id}`}
                className="text-teal-tua underline"
              >
                percobaan ke-{s.percobaan}
              </Link>
            </span>
          ))}
          .
        </p>
      )}

      <div className="mt-8 grid gap-6">
        <Kartu judul="Nilai">
          {hasil ? (
            <>
              <p className="font-judul text-6xl font-semibold text-papan">{hasil.nilai}</p>
              <p className="mt-2">
                {hasil.benar} dari {hasil.jumlahPg} pilihan ganda benar.
                {hasil.menungguEsai && " Masih sementara, karena esainya belum dinilai."}
              </p>
            </>
          ) : (
            <p>Masih mengerjakan. Ini jawaban terakhir yang tersimpan di server.</p>
          )}
        </Kartu>

        {(sesi.pelanggaran.length > 0 || sesi.dihentikan) && (
          <Kartu judul="Pelanggaran">
            {sesi.dihentikan && (
              <p className="mb-3">
                {sesi.dihentikan.oleh === "guru"
                  ? "Dihentikan guru"
                  : "Dikumpulkan otomatis karena batas pelanggarannya tercapai"}
                , {waktuWib(sesi.dihentikan.pada)}.
              </p>
            )}
            {sesi.pelanggaran.length > 0 && (
              <ol className="mb-4 grid list-decimal gap-1 pl-6">
                {sesi.pelanggaran.map(({ jenis, pada }, i) => (
                  <li key={i}>
                    {PELANGGARAN[jenis]}, {waktuWib(pada)}
                  </li>
                ))}
              </ol>
            )}
            {sesi.dihentikan && (
              <>
                <p className="mb-3">
                  Kalau ini salah paham, buka lagi ujiannya. Sisa waktunya dikembalikan dan
                  catatan pelanggarannya dihapus.
                </p>
                <FormAksi
                  aksi={bukaLagiUjian.bind(null, id, sesi.id)}
                  tombol="Buka lagi"
                  gaya="biasa"
                />
              </>
            )}
          </Kartu>
        )}

        {esai.length > 0 && (
          <Kartu judul="Esai">
            {adaYangDinilai ? (
              <FormAksi
                aksi={nilaiEsaiSiswa.bind(null, id, sesi.id)}
                tombol="Simpan nilai esai"
                className="grid gap-6"
              >
                {esai.map((s) => (
                  <div key={s.id}>
                    <p className="font-semibold whitespace-pre-wrap">
                      {s.nomor}. {s.pertanyaan}
                    </p>
                    {esaiTerisi(s, jawaban) ? (
                      <>
                        <p className="my-3 rounded-lg border border-garis bg-white p-3 whitespace-pre-wrap">
                          {jawaban[s.id]}
                        </p>
                        <div className="w-40">
                          <Isian
                            label="Nilai, 0 sampai 100"
                            name={`esai-${s.id}`}
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={sesi.nilaiEsai[s.id] ?? ""}
                          />
                        </div>
                      </>
                    ) : (
                      <p className="mt-1">Tidak dijawab, jadi nilainya 0.</p>
                    )}
                  </div>
                ))}
              </FormAksi>
            ) : (
              <ul className="grid gap-4">
                {esai.map((s) => (
                  <li key={s.id}>
                    <p className="font-semibold whitespace-pre-wrap">
                      {s.nomor}. {s.pertanyaan}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">
                      {jawaban[s.id]?.trim() || "Belum dijawab."}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {berikutnya && (
              <Link
                href={`/guru/ujian/${id}/hasil/${berikutnya.id}`}
                className="mt-5 inline-block font-semibold text-teal-tua underline"
              >
                Nilai berikutnya: {berikutnya.nama}
              </Link>
            )}
          </Kartu>
        )}

        <Kartu judul="Pilihan ganda">
          <ol className="grid gap-5">
            {soal.map((s, i) => {
              if (s.jenis !== "pg") return null;
              const dipilih = HURUF.find((h) => h === jawaban[s.id]);
              const benar = dipilih === s.kunci;
              return (
                <li key={s.id}>
                  <p className="whitespace-pre-wrap">
                    {i + 1}. {s.pertanyaan}
                  </p>
                  <p
                    className={`mt-1 font-semibold ${benar ? "text-teal-tua" : "text-bata-tua"}`}
                  >
                    {dipilih
                      ? `${benar ? "Benar" : "Salah"}, menjawab ${dipilih}. ${s.pilihan[dipilih]}`
                      : "Tidak dijawab"}
                  </p>
                  {!benar && (
                    <p>
                      Kuncinya {s.kunci}. {s.pilihan[s.kunci]}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </Kartu>
      </div>
    </main>
  );
}
