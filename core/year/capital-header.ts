/** Firestore field is capitalCarryFoward (typo); some docs may only have capitalCarryForward. */
export function normalizeCapitalCarryFoward(data: Record<string, unknown>): number {
  const typo = data.capitalCarryFoward;
  if (typo != null && typo !== "") {
    return Number(typo) || 0;
  }
  if (data.capitalCarryForward != null) {
    return Number(data.capitalCarryForward) || 0;
  }
  return 0;
}