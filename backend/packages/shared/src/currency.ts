/** Converts INR rupees to integer paise without floating-point drift. */
export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr) || inr < 0) {
    throw new RangeError(`Expected non-negative finite INR amount, received ${inr}`);
  }
  return Math.round(inr * 100);
}

/** Converts integer paise to INR formatted display string matching frontend formatINR(). */
export function formatINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export interface TdsBreakdown {
  baseAmountPaise: number;
  clickBonusPaise: number;
  grossTotalPaise: number;
  tdsRate: number;
  tdsAmountPaise: number;
  netPayablePaise: number;
  excessRefundPaise: number;
}

/** Computes exact integer paise payout, capped CPC bonus, Sec 194J TDS, and wallet refund. */
export function calculateSettlementMath(params: {
  baseAmountPaise: number;
  verifiedClicks: number;
  cpcRatePaise: number;
  maxBonusPaise: number;
  escrowLockedPaise: number;
  tdsRate?: number;
}): TdsBreakdown {
  const tdsRate = params.tdsRate ?? 0.1;
  const rawBonus = Math.max(0, params.verifiedClicks) * Math.max(0, params.cpcRatePaise);
  const clickBonusPaise = Math.min(rawBonus, Math.max(0, params.maxBonusPaise));
  const grossTotalPaise = Math.max(0, params.baseAmountPaise) + clickBonusPaise;
  const tdsAmountPaise = Math.round(grossTotalPaise * tdsRate);
  const netPayablePaise = grossTotalPaise - tdsAmountPaise;
  const excessRefundPaise = Math.max(0, params.escrowLockedPaise - grossTotalPaise);

  return {
    baseAmountPaise: params.baseAmountPaise,
    clickBonusPaise,
    grossTotalPaise,
    tdsRate,
    tdsAmountPaise,
    netPayablePaise,
    excessRefundPaise
  };
}
