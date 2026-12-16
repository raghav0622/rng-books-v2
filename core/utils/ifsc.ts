/**
 * IFSC (Indian Financial System Code), 11 characters:
 *   SBIN 0 001234
 *   ^^^^ bank code (4 letters)
 *        ^ always zero (kept for future use)
 *          ^^^^^^ branch code (6 letters or digits)
 */
export const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** Bank codes (first 4 letters of the IFSC) of the banks people use most. */
export const IFSC_BANKS: Record<string, { name: string; kind: BankKind }> = {
  // Public sector banks
  SBIN: { name: "State Bank of India", kind: "Public sector" },
  BARB: { name: "Bank of Baroda", kind: "Public sector" },
  BKID: { name: "Bank of India", kind: "Public sector" },
  CNRB: { name: "Canara Bank", kind: "Public sector" },
  CBIN: { name: "Central Bank of India", kind: "Public sector" },
  IDIB: { name: "Indian Bank", kind: "Public sector" },
  IOBA: { name: "Indian Overseas Bank", kind: "Public sector" },
  MAHB: { name: "Bank of Maharashtra", kind: "Public sector" },
  PUNB: { name: "Punjab National Bank", kind: "Public sector" },
  PSIB: { name: "Punjab & Sind Bank", kind: "Public sector" },
  UCBA: { name: "UCO Bank", kind: "Public sector" },
  UBIN: { name: "Union Bank of India", kind: "Public sector" },
  // Private sector banks
  HDFC: { name: "HDFC Bank", kind: "Private sector" },
  ICIC: { name: "ICICI Bank", kind: "Private sector" },
  UTIB: { name: "Axis Bank", kind: "Private sector" },
  KKBK: { name: "Kotak Mahindra Bank", kind: "Private sector" },
  INDB: { name: "IndusInd Bank", kind: "Private sector" },
  YESB: { name: "Yes Bank", kind: "Private sector" },
  IDFB: { name: "IDFC First Bank", kind: "Private sector" },
  FDRL: { name: "Federal Bank", kind: "Private sector" },
  SIBL: { name: "South Indian Bank", kind: "Private sector" },
  KARB: { name: "Karnataka Bank", kind: "Private sector" },
  KVBL: { name: "Karur Vysya Bank", kind: "Private sector" },
  CIUB: { name: "City Union Bank", kind: "Private sector" },
  TMBL: { name: "Tamilnad Mercantile Bank", kind: "Private sector" },
  LAVB: { name: "Lakshmi Vilas Bank", kind: "Private sector" },
  DCBL: { name: "DCB Bank", kind: "Private sector" },
  RATN: { name: "RBL Bank", kind: "Private sector" },
  JAKA: { name: "Jammu & Kashmir Bank", kind: "Private sector" },
  DLXB: { name: "Dhanlaxmi Bank", kind: "Private sector" },
  CSBK: { name: "CSB Bank", kind: "Private sector" },
  NTBL: { name: "Nainital Bank", kind: "Private sector" },
  BDBL: { name: "Bandhan Bank", kind: "Private sector" },
  IBKL: { name: "IDBI Bank", kind: "Private sector" },
  // Small finance and payments banks
  AUBL: { name: "AU Small Finance Bank", kind: "Small finance" },
  ESFB: { name: "Equitas Small Finance Bank", kind: "Small finance" },
  UJVN: { name: "Ujjivan Small Finance Bank", kind: "Small finance" },
  SURY: { name: "Suryoday Small Finance Bank", kind: "Small finance" },
  JSFB: { name: "Jana Small Finance Bank", kind: "Small finance" },
  ESMF: { name: "ESAF Small Finance Bank", kind: "Small finance" },
  UTKS: { name: "Utkarsh Small Finance Bank", kind: "Small finance" },
  AIRP: { name: "Airtel Payments Bank", kind: "Payments bank" },
  IPOS: { name: "India Post Payments Bank", kind: "Payments bank" },
  PYTM: { name: "Paytm Payments Bank", kind: "Payments bank" },
  FINO: { name: "Fino Payments Bank", kind: "Payments bank" },
  // Foreign banks
  SCBL: { name: "Standard Chartered Bank", kind: "Foreign" },
  HSBC: { name: "HSBC", kind: "Foreign" },
  CITI: { name: "Citibank", kind: "Foreign" },
  DBSS: { name: "DBS Bank India", kind: "Foreign" },
  DEUT: { name: "Deutsche Bank", kind: "Foreign" },
  // Others
  APGB: { name: "Andhra Pradesh Grameena Vikas Bank", kind: "Regional rural" },
  PKGB: { name: "Karnataka Grameena Bank", kind: "Regional rural" },
  SVCB: { name: "SVC Co-operative Bank", kind: "Co-operative" },
  SRCB: { name: "Saraswat Co-operative Bank", kind: "Co-operative" },
  COSB: { name: "Cosmos Co-operative Bank", kind: "Co-operative" },
  ABHY: { name: "Abhyudaya Co-operative Bank", kind: "Co-operative" },
  NKGS: { name: "NKGSB Co-operative Bank", kind: "Co-operative" },
  TJSB: { name: "TJSB Sahakari Bank", kind: "Co-operative" },
  HCBL: { name: "Hasti Co-operative Bank", kind: "Co-operative" },
  RBIS: { name: "Reserve Bank of India", kind: "Central bank" },
};

export type BankKind =
  | "Public sector"
  | "Private sector"
  | "Small finance"
  | "Payments bank"
  | "Foreign"
  | "Regional rural"
  | "Co-operative"
  | "Central bank";

export type IfscInfo = {
  code: string;
  valid: boolean;
  bankCode: string;
  branchCode: string;
  bank?: string;
  kind?: BankKind;
};

/** Upper-case, no spaces: what people type ("sbin 0001234") becomes "SBIN0001234". */
export function normalizeIfsc(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/g, "").toUpperCase() : value;
}

export function parseIfsc(value?: string | null): IfscInfo | null {
  const code = (normalizeIfsc(value ?? "") as string) || "";
  if (!code) return null;
  const valid = IFSC_PATTERN.test(code);
  const bankCode = code.slice(0, 4);
  const known = IFSC_BANKS[bankCode];
  return {
    code,
    valid,
    bankCode,
    branchCode: code.slice(5),
    bank: known?.name,
    kind: known?.kind,
  };
}

export const IFSC_ERROR = "IFSC is 11 characters: 4 letters, a 0, then 6 letters or digits (e.g. SBIN0001234)";

/** Helper line under the IFSC field. */
export function ifscHint(value: unknown): string {
  const info = parseIfsc(typeof value === "string" ? value : "");
  if (!info) return "Bank and branch are read from the code, e.g. SBIN0001234";
  if (info.code.length < 11) {
    const bank = info.code.length >= 4 ? IFSC_BANKS[info.bankCode]?.name : undefined;
    return `${bank ? bank + " · " : ""}${11 - info.code.length} more characters`;
  }
  if (!info.valid) return IFSC_ERROR;
  return info.bank
    ? `${info.bank} (${info.kind}) · branch ${info.branchCode}`
    : `Bank code ${info.bankCode} · branch ${info.branchCode}`;
}

/** "HDFC Bank · HDFC0001234" or just the code when the bank is not in the list. */
export function ifscLabel(value?: string | null) {
  const info = parseIfsc(value);
  if (!info) return "";
  return info.bank ? `${info.code} · ${info.bank}` : info.code;
}
