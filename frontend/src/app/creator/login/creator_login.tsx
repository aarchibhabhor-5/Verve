import Link from "next/link";
import CreatorLoginForm from "@/components/Auth/CreatorLoginForm";
import FloatingStickersBackground from "@/components/Auth/FloatingStickersBackground";

export default function CreatorLoginPage() {
  return (
    <div className="relative min-h-screen creator-clay-bg text-[#322C2A] flex flex-col justify-between p-4 sm:p-8 overflow-hidden">
      <FloatingStickersBackground />

      {/* Decorative ambient Toy Clay spheres */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-16 -left-12 w-64 h-64 rounded-full bg-gradient-to-br from-[#DFC7C1]/65 to-[#CBA8A0]/30 shadow-[inset_0_16px_30px_rgba(255,255,255,0.75)]" />
        <div className="absolute bottom-8 -right-10 w-56 h-56 rounded-full bg-gradient-to-br from-[#CBDAD2]/65 to-[#A7C0B3]/30 shadow-[inset_0_14px_28px_rgba(255,255,255,0.75)]" />
      </div>

      <header className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-syne font-black text-2xl tracking-tight text-[#322C2A] leading-none">
            VERVE<span className="text-[#BA685F]">✦</span>
          </span>
          <span className="clay-pill bg-[#EFE1C4] px-2.5 py-0.5 text-[10px] font-jetbrains font-bold uppercase tracking-wider text-[#5C4726]">
            CREATOR
          </span>
        </Link>

        <Link
          href="/"
          className="clay-btn clay-btn-white px-4 py-2 text-xs font-jetbrains font-bold text-[#322C2A]"
        >
          ← Back to Home
        </Link>
      </header>

      <main className="relative z-10 max-w-lg w-full mx-auto my-8">
        <CreatorLoginForm />
      </main>

      <footer className="relative z-10 max-w-5xl w-full mx-auto text-center text-[11px] font-jetbrains text-[#756D67]">
        Verve Protocol · Automated Escrow &amp; Creator Compliance
      </footer>
    </div>
  );
}
