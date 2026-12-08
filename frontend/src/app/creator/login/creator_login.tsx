import Link from "next/link";
import CreatorLoginForm from "@/components/Auth/CreatorLoginForm";

export default function CreatorLoginPage() {
  return (
    <div className="min-h-screen bg-[#FAF6EE] text-[#1C1715] flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-syne font-black text-2xl tracking-tight text-[#1C1715] leading-none">
            VERVE<span className="text-[#EAA023]">✦</span>
          </span>
          <span className="text-[10px] font-jetbrains font-bold uppercase tracking-wider bg-[#FFF4DD] border-2 border-[#EAA023] px-2 py-0.5 rounded-md text-[#B8780E]">
            [CREATOR]
          </span>
        </Link>

        <Link
          href="/"
          className="text-xs font-jetbrains font-bold text-[#453E3B] hover:text-[#881A20] transition-colors"
        >
          ← Back to Home
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8">
        <CreatorLoginForm />
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] font-jetbrains text-[#766E6A]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}
