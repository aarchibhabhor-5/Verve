import Link from "next/link";
import BrandLoginForm from "@/components/Auth/BrandLoginForm";

export default function BrandLoginPage() {
  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-bebas text-3xl tracking-tight text-[#5E1015] leading-none">
            VERVE.
          </span>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F8ECEE] border border-[#1C1715] px-2 py-0.5 rounded-full text-[#5E1015]">
            BRAND PORTAL
          </span>
        </Link>

        <Link
          href="/"
          className="text-xs font-mono font-bold text-[#453E3B] hover:text-[#5E1015] transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8">
        <BrandLoginForm />
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-mono text-[#766E6A]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}
