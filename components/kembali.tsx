import Link from "next/link";

export function Kembali({ ke, children }: { ke: string; children: string }) {
  return (
    <Link href={ke} className="mb-4 inline-block text-teal-tua underline">
      Kembali ke {children}
    </Link>
  );
}
