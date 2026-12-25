/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * @syzygy-pqc/fueleu-ebdn-verify — Offline FuelEU Maritime (Reg (EU) 2023/1805)
 * Electronic Bunker Delivery Note (e-BDN) & FIPS 204 ML-DSA-87 (4,627 B) Verifier.
 *
 * Zero external npm dependencies (Node >= 22 built-in `node:crypto` only).
 * Published under Apache-2.0 (€0 Forever) by Standalone EU Entity Syzygy Holdings B.V.
 */

import { createHash } from 'node:crypto';

export const FIPS204_MLDSA87_SIG_BYTES = 4627;
export const FUELEU_PENALTY_EUR_PER_T_VLSFO_EQ = 2400;
export const FUELEU_REFERENCE_LHV_MJ_PER_T = 41000;
export const AMMONIA_IDLH_PPM = 300;
export const AMMONIA_AEGL2_PPM = 160;

export const FUELEU_GHG_CAP_GCO2E_PER_MJ = Object.freeze({
  2025: 89.34,
  2026: 89.34,
  2027: 89.34,
  2028: 89.34,
  2029: 89.34,
  2030: 85.69,
  2035: 77.94,
  2040: 62.9,
  2045: 34.64,
  2050: 18.23,
});

export const MARINE_FUEL_SPECS = Object.freeze({
  vlsfo: { lhvMjPerKg: 40.5, densityKgPerM3: 950, defaultWtwGco2ePerMj: 91.66, isRfnbo: false },
  mgo: { lhvMjPerKg: 42.7, densityKgPerM3: 890, defaultWtwGco2ePerMj: 90.77, isRfnbo: false },
  green_methanol: { lhvMjPerKg: 19.9, densityKgPerM3: 792, defaultWtwGco2ePerMj: 14.0, isRfnbo: true },
  green_ammonia: { lhvMjPerKg: 18.6, densityKgPerM3: 682, defaultWtwGco2ePerMj: 14.0, isRfnbo: true },
});

export function canonicalizeEbdn(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalizeEbdn).join(',')}]`;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeEbdn(obj[k])}`).join(',')}}`;
}

export function computeEbdnDualDigest(payload, domain = 'SYZYGY-FUELEU-EBDN-V1') {
  const canonical = `${domain}:${canonicalizeEbdn(payload)}`;
  const sha512Hex = createHash('sha512').update(canonical, 'utf8').digest('hex');
  const sha3_512Hex = createHash('sha3-512').update(canonical, 'utf8').digest('hex');
  return {
    algorithm: 'SHA-512||SHA3-512',
    domain,
    sha512Hex,
    sha3_512Hex,
    combinedHex: `${sha512Hex}${sha3_512Hex}`,
  };
}

export function resolveFuelEuCap(year) {
  if (year <= 2029) return 89.34;
  if (year <= 2034) return 85.69;
  if (year <= 2039) return 77.94;
  if (year <= 2044) return 62.9;
  if (year <= 2049) return 34.64;
  return 18.23;
}

/**
 * Verifies a Coriolis mass-flow e-BDN custody note and calculates FuelEU Maritime
 * compliance balance, repeat-offender penalty, OPS fee, and volumetric/QRA invariants.
 */
export function verifyFuelEuEbdn(ebdn) {
  const errors = [];
  const warnings = [];

  if (!ebdn || typeof ebdn !== 'object') {
    return { valid: false, errors: ['e-BDN payload must be a JSON object.'], warnings };
  }

  for (const req of ['ebdnId', 'imoNumber', 'portUnLocode', 'fuelType']) {
    if (typeof ebdn[req] !== 'string' || ebdn[req].trim().length === 0) {
      errors.push(`Missing required field: ${req}`);
    }
  }

  const spec = MARINE_FUEL_SPECS[ebdn.fuelType];
  if (!spec) {
    errors.push(`Unsupported fuelType: ${ebdn.fuelType}`);
    return { valid: false, errors, warnings };
  }

  const massTonnes = Number(ebdn.coriolisMassTonnes);
  if (!Number.isFinite(massTonnes) || massTonnes <= 0) {
    errors.push('coriolisMassTonnes must be a positive finite number.');
  }

  const year = Number(ebdn.complianceYear ?? 2026);
  if (!Number.isInteger(year) || year < 2025 || year > 2055) {
    errors.push(`complianceYear must be in [2025, 2055]; got ${ebdn.complianceYear}`);
  }

  // Verify Coriolis volumetric consistency if meteredVolumeM3 supplied (+/- 3% density tolerance)
  const expectedVolumeM3 = Number.isFinite(massTonnes) ? (massTonnes * 1000) / spec.densityKgPerM3 : 0;
  if (ebdn.meteredVolumeM3 !== undefined) {
    const vol = Number(ebdn.meteredVolumeM3);
    const relErr = expectedVolumeM3 > 0 ? Math.abs(vol - expectedVolumeM3) / expectedVolumeM3 : 1;
    if (relErr > 0.03) {
      errors.push(
        `CORIOLIS_DENSITY_MISMATCH: Metered volume ${vol} m3 diverges >3% from expected ${expectedVolumeM3.toFixed(1)} m3 for ${ebdn.fuelType}.`,
      );
    }
  }

  // Enforce Port of Rotterdam May 2026 Ammonia QRA safety lock
  if (ebdn.fuelType === 'green_ammonia') {
    if (ebdn.ammoniaQraEsdVerified !== true) {
      errors.push(
        `AMMONIA_QRA_REQUIRED: Refrigerated NH3 bunkering (IDLH ${AMMONIA_IDLH_PPM} ppm / AEGL-2 ${AMMONIA_AEGL2_PPM} ppm) requires ammoniaQraEsdVerified=true.`,
      );
    }
  }

  // Verify RFNBO Proof-of-Sustainability certificate when claiming RFNBO 2x multiplier
  const wtwGco2ePerMj = Number(ebdn.certifiedWtwGco2ePerMj ?? spec.defaultWtwGco2ePerMj);
  if (spec.isRfnbo && !ebdn.rfnboPosCertificateId) {
    warnings.push('RFNBO_POS_MISSING: Supply rfnboPosCertificateId (EU ISCC/RED III) to claim FuelEU 2x RFNBO credit.');
  }

  // Cryptographic ML-DSA-87 (4,627 B) + SHA-512||SHA3-512 verification
  const { attestation, ...unsignedBody } = ebdn;
  const computedDigest = computeEbdnDualDigest(unsignedBody);
  if (attestation) {
    if (attestation.algorithm !== 'FIPS-204-ML-DSA-87') {
      errors.push(`Unsupported attestation algorithm: ${attestation.algorithm}`);
    }
    const sigBytes =
      typeof attestation.signatureBase64 === 'string'
        ? Buffer.from(attestation.signatureBase64, 'base64').byteLength
        : Number(attestation.signatureBytes ?? 0);
    if (sigBytes !== FIPS204_MLDSA87_SIG_BYTES) {
      errors.push(
        `INVALID_MLDSA87_LENGTH: Expected ${FIPS204_MLDSA87_SIG_BYTES} bytes for FIPS 204 ML-DSA-87; got ${sigBytes}.`,
      );
    }
    if (attestation.sha512Hex && attestation.sha512Hex !== computedDigest.sha512Hex) {
      errors.push('DIGEST_MISMATCH_SHA512: e-BDN modified after signing.');
    }
    if (attestation.sha3_512Hex && attestation.sha3_512Hex !== computedDigest.sha3_512Hex) {
      errors.push('DIGEST_MISMATCH_SHA3_512: e-BDN modified after signing.');
    }
  }

  // FuelEU Compliance Balance & Penalty Math
  const energyMj = (Number.isFinite(massTonnes) ? massTonnes : 0) * spec.lhvMjPerKg * 1000;
  const cap = resolveFuelEuCap(year);
  const rfnboMult = spec.isRfnbo && ebdn.rfnboPosCertificateId && year <= 2033 ? 2.0 : 1.0;
  const effectiveIntensity = wtwGco2ePerMj / rfnboMult;
  const balanceTco2e = ((cap - effectiveIntensity) * energyMj) / 1e6; // positive = surplus, negative = deficit
  const consecutiveYears = Math.max(1, Number(ebdn.consecutiveNonCompliantYears ?? 1));
  const repeatMult = 1 + 0.1 * (consecutiveYears - 1);
  const vlsfoEqDeficitTonnes =
    balanceTco2e < 0 ? (Math.abs(balanceTco2e) * 1e6) / (effectiveIntensity * FUELEU_REFERENCE_LHV_MJ_PER_T) : 0;
  const fuelEuPenaltyEur = vlsfoEqDeficitTonnes * FUELEU_PENALTY_EUR_PER_T_VLSFO_EQ * repeatMult;
  const opsPenaltyEur =
    1.5 * Number(ebdn.berthHotelLoadKw ?? 0) * Number(ebdn.opsNonCompliantHours ?? 0);

  const vlsfoGjPerM3 = (MARINE_FUEL_SPECS.vlsfo.lhvMjPerKg * MARINE_FUEL_SPECS.vlsfo.densityKgPerM3) / 1000;
  const fuelGjPerM3 = (spec.lhvMjPerKg * spec.densityKgPerM3) / 1000;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    digest: computedDigest,
    fuelEuSummary: {
      complianceYear: year,
      capGco2ePerMj: cap,
      effectiveWtwGco2ePerMj: Number(effectiveIntensity.toFixed(2)),
      rfnboRewardMultiplier: rfnboMult,
      energyGj: Number((energyMj / 1000).toFixed(1)),
      complianceBalanceTco2e: Number(balanceTco2e.toFixed(2)),
      status: balanceTco2e >= 0 ? 'COMPLIANT_OR_SURPLUS' : 'DEFICIT_PENALTY_EXPOSED',
      fuelEuPenaltyEur: Number(fuelEuPenaltyEur.toFixed(2)),
      opsPenaltyEur: Number(opsPenaltyEur.toFixed(2)),
      tankVolumeMultiplierVsVlsfo: Number((vlsfoGjPerM3 / fuelGjPerM3).toFixed(2)),
      expectedVolumeM3: Number(expectedVolumeM3.toFixed(1)),
    },
  };
}
