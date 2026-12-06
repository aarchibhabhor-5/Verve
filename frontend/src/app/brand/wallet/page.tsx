"use client";

import React, { useState } from "react";
import DepositButtonArtwork from "@/components/Wallet/DepositButtonArtwork";
import LedgerBridgeArtwork from "@/components/Wallet/LedgerBridgeArtwork";
import {
  INITIAL_WALLET,
  INITIAL_TRANSACTIONS,
  INITIAL_INVOICES,
  WalletTransactionRecord,
  InvoiceRecord,
  formatINR
} from "@/lib/brandMockData";
import {
  Wallet,
  Lock,
  CheckCircle2,
  Plus,
  Download,
  AlertTriangle,
  Sparkles,
  FileText,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck
} from "lucide-react";

type InvoiceFilter = "ALL" | "LOCKED" | "UNLOCKED" | "PAID" | "VOID";

const WALLET_HIGHLIGHTS = [
  "Segregated Campaign Reserves",
  "Immutable Ledger Audits",
  "Compliance Breach Resolution",
  "Statutory TDS Invoices"
];

const SECURITY_PAPER_STYLE: React.CSSProperties = {
  backgroundImage: "url('/textures/escrow-rosette-bg.png')",
  backgroundRepeat: "no-repeat",
  backgroundPosition: "center",
  backgroundSize: "cover"
};

export default function BrandWalletPage() {
  const [headerHovered, setHeaderHovered] = useState(false);
  const [walletBalancePaise, setWalletBalancePaise] = useState(INITIAL_WALLET.walletBalancePaise);
  const [lockedBalancePaise, setLockedBalancePaise] = useState(INITIAL_WALLET.lockedBalancePaise);
  const [transactions, setTransactions] = useState<WalletTransactionRecord[]>(INITIAL_TRANSACTIONS);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(INITIAL_INVOICES);
  const [invoiceFilter, setInvoiceFilter] = useState<InvoiceFilter>("ALL");

  const [depositOpen, setDepositOpen] = useState(false);
  const [depositINR, setDepositINR] = useState(50000);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (depositINR < 1000) return;
    const amountPaise = Math.round(depositINR * 100);
    const nextBalance = walletBalancePaise + amountPaise;
    setWalletBalancePaise(nextBalance);
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        type: "DEPOSIT",
        amountPaise,
        balanceAfterPaise: nextBalance,
        description: "Simulated Escrow Reserve Deposit",
        reference: `DEP-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
    setDepositOpen(false);
    showToast(`Deposited ${formatINR(amountPaise)} into Available Wallet.`);
  };

  const handleMarkPaid = (inv: InvoiceRecord) => {
    if (inv.status !== "UNLOCKED") return;
    setInvoices((prev) =>
      prev.map((i) =>
        i.id === inv.id
          ? { ...i, status: "PAID", paidAt: new Date().toISOString() }
          : i
      )
    );
    setTransactions((prev) => [
      {
        id: `tx-${Date.now()}`,
        type: "PAYOUT",
        amountPaise: -inv.totalAmountPaise,
        balanceAfterPaise: walletBalancePaise,
        description: `Invoice ${inv.number} marked PAID to ${inv.creatorName}`,
        reference: `PAY-${inv.number}`,
        createdAt: new Date().toISOString()
      },
      ...prev
    ]);
    showToast(`Invoice ${inv.number} marked PAID (${formatINR(inv.netAmountPaise)} net + 10% TDS).`);
  };

  const handleResolveBreach = (inv: InvoiceRecord, action: "REFUND" | "RELEASE") => {
    if (!inv.breachPendingResolution) return;
    const lockPaise = inv.totalAmountPaise;
    if (action === "REFUND") {
      const nextWallet = walletBalancePaise + lockPaise;
      setWalletBalancePaise(nextWallet);
      setLockedBalancePaise((l) => Math.max(0, l - lockPaise));
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === inv.id ? { ...i, status: "VOID", breachPendingResolution: false } : i
        )
      );
      setTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          type: "REFUND",
          amountPaise: lockPaise,
          balanceAfterPaise: nextWallet,
          description: `Breach Refund · ${inv.number} (${inv.creatorName}) returned to wallet`,
          reference: `REF-${inv.number}`,
          createdAt: new Date().toISOString()
        },
        ...prev
      ]);
      showToast(`Breach resolved: ${formatINR(lockPaise)} refunded to Available Wallet; invoice VOID.`);
    } else {
      setLockedBalancePaise((l) => Math.max(0, l - lockPaise));
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === inv.id ? { ...i, status: "UNLOCKED", breachPendingResolution: false } : i
        )
      );
      setTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          type: "ESCROW_RELEASE",
          amountPaise: lockPaise,
          balanceAfterPaise: walletBalancePaise,
          description: `Manual Override Release · ${inv.number} unlocked`,
          reference: `OVR-${inv.number}`,
          createdAt: new Date().toISOString()
        },
        ...prev
      ]);
      showToast(`Manual override: ${inv.number} unlocked for payout.`);
    }
  };

  const totalReservePaise = walletBalancePaise + lockedBalancePaise;
  const filteredInvoices = invoices.filter(
    (inv) => invoiceFilter === "ALL" || inv.status === invoiceFilter
  );

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] shadow-retro-lg px-4 py-3 rounded-xl flex items-center gap-3 font-mono text-xs">
          <Sparkles className="w-4 h-4 text-[#EAA023]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div
        onMouseEnter={() => setHeaderHovered(true)}
        onMouseLeave={() => setHeaderHovered(false)}
        className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 sm:p-8 shadow-retro-lg hover:border-[#EAA023] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-6"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 bg-[#E8F1EC] border border-[#173020]/30 rounded-full px-3 py-0.5 text-[11px] font-mono font-bold text-[#173020]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>[OWNER / FINANCE_REVIEWER] · SIMULATED LEDGER</span>
          </div>
          <h2 className="font-instrument text-4xl sm:text-5xl text-[#1C1715] tracking-tight">
            Escrow Wallet &amp; Invoices
          </h2>

          <div
            className={`grid transition-[grid-template-rows] ease-out ${
              headerHovered ? "grid-rows-[1fr] pt-2 duration-700" : "grid-rows-[0fr] duration-300"
            }`}
          >
            <ol className="overflow-hidden space-y-2">
              {WALLET_HIGHLIGHTS.map((item, idx) => (
                <li
                  key={item}
                  style={{
                    marginLeft: `${idx * 16}px`,
                    transitionDelay: headerHovered ? `${idx * 380}ms` : "0ms"
                  }}
                  className={`flex items-center gap-2.5 text-xs sm:text-sm font-sans font-medium text-[#453E3B] transition-all ease-out ${
                    headerHovered
                      ? "opacity-100 translate-y-0 duration-500"
                      : "opacity-0 -translate-y-1.5 duration-200"
                  }`}
                >
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-3 h-3 -mt-2 border-l-2 border-b-2 border-[#1C1715]/30 rounded-bl-sm shrink-0"
                    />
                  )}
                  <span
                    className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-[#FAF6EE] shrink-0 ${
                      idx % 2 === 0 ? "bg-[#173020]" : "bg-[#5E1015]"
                    }`}
                  >
                    0{idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className="flex flex-col items-center shrink-0 group">
          <DepositButtonArtwork />
          <button
            onClick={() => setDepositOpen(true)}
            className="retro-btn relative z-20 px-5 py-3 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs hover:bg-[#490C10] flex items-center gap-2 shadow-retro shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Deposit Funds (Simulated)</span>
          </button>
        </div>
      </div>

      {/* 3 Balance Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] lg:text-[11px] xl:text-xs text-[#766E6A]">
            <span className="font-bold whitespace-nowrap">[TOTAL_RESERVE]</span>
            <Wallet className="w-4 h-4 text-[#1C1715] shrink-0" />
          </div>
          <p className="font-newsreader font-bold text-3xl md:text-2xl lg:text-3xl xl:text-4xl leading-tight tracking-tight text-[#1C1715] tabular-nums">
            {formatINR(totalReservePaise)}
          </p>
          <p className="text-xs font-mono text-[#766E6A]">Available + Active Escrow Locks</p>
        </div>

        <div className="bg-[#173020] text-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] lg:text-[11px] xl:text-xs text-emerald-300">
            <span className="font-bold whitespace-nowrap">[LOCKED_IN_ESCROW]</span>
            <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="font-newsreader font-bold text-3xl md:text-2xl lg:text-3xl xl:text-4xl leading-tight tracking-tight text-[#FAF6EE] tabular-nums">
            {formatINR(lockedBalancePaise)}
          </p>
          <p className="text-xs font-mono text-[#FAF6EE]/75">
            Protected until 200 OK audits complete
          </p>
        </div>

        <div className="bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-5 sm:p-6 shadow-retro min-w-0 overflow-hidden flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] lg:text-[11px] xl:text-xs text-[#5E1015]">
            <span className="font-bold whitespace-nowrap">[AVAILABLE_WALLET]</span>
            <CheckCircle2 className="w-4 h-4 text-[#5E1015] shrink-0" />
          </div>
          <p className="font-newsreader font-bold text-3xl md:text-2xl lg:text-3xl xl:text-4xl leading-tight tracking-tight text-[#142B1D] tabular-nums">
            {formatINR(walletBalancePaise)}
          </p>
          <p className="text-xs font-mono text-[#766E6A]">Ready to commit to new creators</p>
        </div>
      </div>

      {/* Isometric Card, Coin & Ledger Artwork between Summary Cards and Invoices */}
      <div className="!my-4 flex items-center justify-center">
        <LedgerBridgeArtwork />
      </div>

      {/* Invoices Table with TDS & Breach Resolution */}
      <div
        style={{
          backgroundImage: "url('/textures/crumpled-paper.jpg')",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
          backgroundSize: "cover"
        }}
        className="bg-[#FAF6EE] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b-2 border-[#1C1715]">
          <div>
            <h3 className="font-instrument text-3xl text-[#1C1715]">
              Creator Invoices &amp; Breach Resolution
            </h3>
            <p className="text-xs font-mono text-[#766E6A]">
              Illustrative 10% TDS breakdown · Resolve frozen breach invoices directly below
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#FAF6EE] border border-[#1C1715]/25 rounded-xl font-mono text-xs">
            {(["ALL", "LOCKED", "UNLOCKED", "PAID", "VOID"] as const).map((status) => (
              <button
                key={status}
                onClick={() => setInvoiceFilter(status)}
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  invoiceFilter === status
                    ? "bg-[#5E1015] text-[#FAF6EE]"
                    : "text-[#766E6A] hover:text-[#1C1715]"
                }`}
              >
                [{status}]
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-[#1C1715] font-mono text-[11px] uppercase text-[#766E6A]">
                <th className="py-3 pr-4">Invoice</th>
                <th className="py-3 px-3">Creator &amp; Campaign</th>
                <th className="py-3 px-3">Gross (Base + Bonus)</th>
                <th className="py-3 px-3">TDS (10%)</th>
                <th className="py-3 px-3">Net Payable</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C1715]/10">
              {filteredInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#FAF6EE]/70">
                  <td className="py-4 pr-4 font-mono font-bold text-[#1C1715]">
                    {inv.number}
                  </td>
                  <td className="py-4 px-3">
                    <p className="font-bold text-[#1C1715]">{inv.creatorName}</p>
                    <p className="font-mono text-[11px] text-[#766E6A]">{inv.campaignTitle}</p>
                  </td>
                  <td className="py-4 px-3 font-mono">
                    <span className="font-bold text-[#1C1715]">{formatINR(inv.totalAmountPaise)}</span>
                    {inv.clickBonusPaise > 0 && (
                      <span className="block text-[10px] text-[#173020]">
                        ({formatINR(inv.baseAmountPaise)} + {formatINR(inv.clickBonusPaise)} CPC)
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-3 font-mono text-[#766E6A]">
                    -{formatINR(inv.tdsAmountPaise)}
                  </td>
                  <td className="py-4 px-3 font-newsreader font-bold text-lg text-[#142B1D]">
                    {formatINR(inv.netAmountPaise)}
                  </td>
                  <td className="py-4 px-3 font-mono">
                    {inv.breachPendingResolution ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-300 font-bold text-[10px]">
                        <AlertTriangle className="w-3 h-3" />
                        [BREACH_FROZEN]
                      </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          inv.status === "PAID"
                            ? "bg-[#173020] text-[#FAF6EE]"
                            : inv.status === "UNLOCKED"
                            ? "bg-[#E8F1EC] text-[#173020]"
                            : inv.status === "VOID"
                            ? "bg-[#FAF6EE] text-[#766E6A] line-through"
                            : "bg-[#FFF4DD] text-[#B8780E]"
                        }`}
                      >
                        [{inv.status}]
                      </span>
                    )}
                  </td>
                  <td className="py-4 pl-3 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
                      {inv.breachPendingResolution && (
                        <>
                          <button
                            onClick={() => handleResolveBreach(inv, "REFUND")}
                            className="px-2.5 py-1 rounded-lg border border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-bold hover:bg-[#490C10]"
                          >
                            Refund Escrow
                          </button>
                          <button
                            onClick={() => handleResolveBreach(inv, "RELEASE")}
                            className="px-2.5 py-1 rounded-lg border border-[#1C1715] bg-[#FAF6EE] text-[#173020] font-bold hover:bg-[#E8F1EC]"
                          >
                            Override Release
                          </button>
                        </>
                      )}
                      {inv.status === "UNLOCKED" && (
                        <button
                          onClick={() => handleMarkPaid(inv)}
                          className="px-2.5 py-1 rounded-lg border border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-bold hover:bg-[#0F2217]"
                        >
                          Mark Paid
                        </button>
                      )}
                      <button
                        onClick={() => setPreviewInvoice(inv)}
                        className="px-2.5 py-1 rounded-lg border border-[#1C1715]/30 bg-[#FFFDF9] text-[#1C1715] font-bold hover:border-[#1C1715] inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Ledger History */}
      <div
        style={SECURITY_PAPER_STYLE}
        className="bg-[#E5F6EE] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro space-y-4"
      >
        <div className="border-b-2 border-[#1C1715] pb-3 flex items-center justify-between">
          <h3 className="font-instrument text-3xl text-[#1C1715]">Wallet Ledger</h3>
          <span className="text-[11px] font-mono font-bold text-[#766E6A]">
            {transactions.length} entries
          </span>
        </div>

        <div className="divide-y divide-[#1C1715]/10">
          {transactions.map((tx) => {
            const isCredit = tx.amountPaise > 0;
            return (
              <div
                key={tx.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg border border-[#1C1715] flex items-center justify-center shrink-0 ${
                      isCredit ? "bg-[#E8F1EC] text-[#173020]" : "bg-[#F8ECEE] text-[#5E1015]"
                    }`}
                  >
                    {isCredit ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-[#1C1715]">[{tx.type}]</span>
                      <span className="text-[11px] text-[#766E6A]">{tx.reference}</span>
                    </div>
                    <p className="font-sans text-[#453E3B] mt-0.5">{tx.description}</p>
                  </div>
                </div>

                <div className="sm:text-right font-mono shrink-0">
                  <p
                    className={`font-bold text-sm ${
                      isCredit ? "text-[#173020]" : "text-[#5E1015]"
                    }`}
                  >
                    {isCredit ? "+" : "-"}
                    {formatINR(Math.abs(tx.amountPaise))}
                  </p>
                  <p className="text-[10px] text-[#766E6A]">
                    Bal: {formatINR(tx.balanceAfterPaise)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Deposit Modal */}
      {depositOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1715]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDepositOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1C1715]/15 pb-3">
              <h3 className="font-instrument text-3xl text-[#1C1715]">Simulated Wallet Top-Up</h3>
              <button
                onClick={() => setDepositOpen(false)}
                className="p-1.5 rounded-lg border border-[#1C1715] bg-[#FAF6EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-sans text-[#453E3B]">
              Simulated ledger top-up for campaign escrow testing (no real money is transferred).
            </p>
            <form onSubmit={handleDeposit} className="space-y-4">
              <div>
                <label className="block text-xs font-mono font-bold text-[#1C1715] mb-1.5">
                  Deposit Amount (INR ₹)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={depositINR}
                  onChange={(e) => setDepositINR(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-[#1C1715] bg-[#FAF6EE] font-mono text-lg font-bold text-[#142B1D]"
                />
              </div>
              <div className="flex gap-2">
                {[25000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDepositINR(preset)}
                    className="flex-1 py-1.5 rounded-lg border border-[#1C1715] bg-[#FAF6EE] font-mono text-xs font-bold hover:bg-[#E8F1EC]"
                  >
                    +₹{(preset / 1000).toFixed(0)}k
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="retro-btn w-full py-3 rounded-xl border-2 border-[#1C1715] bg-[#173020] text-[#FAF6EE] font-mono font-bold text-xs shadow-retro hover:bg-[#0F2217]"
              >
                Confirm Simulated Deposit
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Invoice PDF Preview Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1715]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewInvoice(null)}
        >
          <div
            className="w-full max-w-lg bg-[#FFFDF9] border-2 border-[#1C1715] rounded-retro-xl p-6 shadow-retro-lg space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b-2 border-[#1C1715] pb-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-[#5E1015]">
                  [VERVE_INVOICE_PDF · SIMULATED]
                </p>
                <h3 className="font-instrument text-3xl text-[#1C1715]">{previewInvoice.number}</h3>
              </div>
              <button
                onClick={() => setPreviewInvoice(null)}
                className="p-1.5 rounded-lg border border-[#1C1715] bg-[#FAF6EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs font-mono bg-[#FAF6EE] p-4 rounded-xl border border-[#1C1715]/20">
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Brand Org:</span>
                <strong>SkinCare Co.</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Creator:</span>
                <strong>
                  {previewInvoice.creatorName} ({previewInvoice.creatorHandle})
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Campaign:</span>
                <strong>{previewInvoice.campaignTitle}</strong>
              </div>
              <div className="pt-2 border-t border-[#1C1715]/15 flex justify-between">
                <span className="text-[#766E6A]">Base Fee:</span>
                <strong>{formatINR(previewInvoice.baseAmountPaise)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Verified Click Bonus:</span>
                <strong>{formatINR(previewInvoice.clickBonusPaise)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#766E6A]">Gross Total:</span>
                <strong>{formatINR(previewInvoice.totalAmountPaise)}</strong>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>TDS (10% illustrative):</span>
                <strong>-{formatINR(previewInvoice.tdsAmountPaise)}</strong>
              </div>
              <div className="pt-2 border-t border-[#1C1715]/15 flex justify-between text-base text-[#142B1D]">
                <span className="font-bold">Net Payable:</span>
                <strong>{formatINR(previewInvoice.netAmountPaise)}</strong>
              </div>
            </div>

            <button
              onClick={() => {
                showToast(`Downloaded ${previewInvoice.number}.pdf`);
                setPreviewInvoice(null);
              }}
              className="retro-btn w-full py-3 rounded-xl border-2 border-[#1C1715] bg-[#5E1015] text-[#FAF6EE] font-mono font-bold text-xs flex items-center justify-center gap-2 shadow-retro"
            >
              <FileText className="w-4 h-4" />
              <span>Download Audit Invoice PDF</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
