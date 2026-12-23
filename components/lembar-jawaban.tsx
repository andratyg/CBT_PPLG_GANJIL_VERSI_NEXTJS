const PILIHAN = ["A", "B", "C", "D"];
// Jawaban hiasan, satu huruf per baris.
const TERISI = "CADBBACD";

/** Hiasan berbentuk lembar jawaban. Bukan data ujian. */
export function LembarJawaban() {
  return (
    <div aria-hidden className="grid w-fit gap-3 text-kertas">
      {[...TERISI].map((terisi, baris) => (
        <div key={baris} className="flex items-center gap-3">
          <span className="w-6 text-right text-sm tabular-nums opacity-60">
            {baris + 1}
          </span>
          {PILIHAN.map((huruf) => (
            <span
              key={huruf}
              className={`grid size-9 place-items-center rounded-full border text-sm ${
                huruf === terisi
                  ? "border-bata bg-bata font-semibold"
                  : "border-kertas/40 opacity-70"
              }`}
            >
              {huruf}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
