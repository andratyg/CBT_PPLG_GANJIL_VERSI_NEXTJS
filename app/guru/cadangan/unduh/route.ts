import { catatUnduhan, tulisCadangan } from "@/features/cadangan/cadangan.service";
import { wajibAdmin } from "@/lib/sesi";
import { headerUnduhan } from "@/lib/unduhan";

export async function GET() {
  await catatUnduhan(await wajibAdmin());
  const potongan = tulisCadangan();
  const penyandi = new TextEncoder();
  const isi = new ReadableStream<Uint8Array>({
    async pull(aliran) {
      const { done, value } = await potongan.next();
      if (done) aliran.close();
      else aliran.enqueue(penyandi.encode(value));
    },
    async cancel() {
      await potongan.return(undefined);
    },
  });
  const hari = new Date().toISOString().slice(0, 10);
  return new Response(isi, {
    headers: headerUnduhan(`cadangan-cbt-${hari}.json`, "application/json"),
  });
}
