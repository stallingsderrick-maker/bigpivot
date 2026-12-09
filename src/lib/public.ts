// Public-safe selectors. NEVER include raw EIN, W-9 files, or bank routing numbers.
export const publicContractorSelect = {
  id: true,
  legalName: true,
  dbaName: true,
  entityType: true,
  primaryTrade: true,
  laraLicenseNumber: true,
  laraVerified: true,
  glCoverageAmount: true,
  glExpiresAt: true,
  usesSubcontractors: true,
  hasPerformanceBond: true,
  davisBaconReady: true,
  hudCapitalFundReady: true,
  net45Capacity: true,
  badgesJson: true,
  bio: true,
  serviceRadiusMiles: true,
  zipCode: true,
  yearsInBusiness: true,
  googleRating: true,
  googleReviewCount: true,
  verificationStatus: true,
  avgResponseHours: true,
  completedJobs: true,
  disputesCount: true,
  ownerFirstName: true,
} as const;

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
}
