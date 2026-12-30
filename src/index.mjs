/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * @syzygy-pqc/fueleu-ebdn-verify@1.1.0 — Offline FuelEU Maritime (Reg (EU) 2023/1805)
 * Electronic Bunker Delivery Note (e-BDN) & Real FIPS 204 ML-DSA-87 Verifier.
 *
 * Runtime dependencies: 1 (`@noble/post-quantum` for genuine FIPS 204 ML-DSA-87 signing & verification).
 * Published under Apache-2.0 (€0 Forever) by Standalone EU Entity Syzygy Holdings B.V.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';

export const PACKAGE_NAME = '@syzygy-pqc/fueleu-ebdn-verify';
export const PACKAGE_VERSION = '1.1.0';
export const PACKAGE_REPO_URL =
  'https://github.com/arrowv14342492abdoul-ship-it/syzygy-fueleu-ebdn-verify';

export const FIPS204_MLDSA87_SIG_BYTES = 4627;
export const FIPS204_MLDSA87_PUBKEY_BYTES = 2592;
export const FIPS204_MLDSA87_SECKEY_BYTES = 4896;

export const FUELEU_BASELINE_2020_GCO2E_PER_MJ = 91.16;
export const FUELEU_PENALTY_EUR_PER_T_VLSFO_EQ = 2400;
export const FUELEU_REFERENCE_LHV_MJ_PER_T = 41000;
export const AMMONIA_IDLH_PPM = 300;
export const AMMONIA_AEGL2_PPM = 160;

// IPCC AR4 100-year GWP values mandated by Reg (EU) 2023/1805 Annex I -> RED II Annex V Part C(4)
export const FUELEU_AR4_GWP = Object.freeze({ CO2: 1, CH4: 25, N2O: 298 });

// Exact Reg (EU) 2023/1805 Art. 4(2) reduction steps from 91.16 gCO2eq/MJ
export const FUELEU_GHG_REDUCTION_PCT = Object.freeze({
  2025: 2.0,   // 89.3368 gCO2eq/MJ
  2030: 6.0,   // 85.6904 gCO2eq/MJ
  2035: 14.5,  // 77.9418 gCO2eq/MJ
  2040: 31.0,  // 62.9004 gCO2eq/MJ
  2045: 62.0,  // 34.6408 gCO2eq/MJ
  2050: 80.0,  // 18.2320 gCO2eq/MJ
});

export const FUELEU_GHG_CAP_GCO2E_PER_MJ = Object.freeze({
  2025: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.02)).toFixed(4)),
  2026: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.02)).toFixed(4)),
  2027: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.02)).toFixed(4)),
  2028: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.02)).toFixed(4)),
  2029: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.02)).toFixed(4)),
  2030: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.06)).toFixed(4)),
  2035: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.145)).toFixed(4)),
  2040: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.31)).toFixed(4)),
  2045: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.62)).toFixed(4)),
  2050: Number((FUELEU_BASELINE_2020_GCO2E_PER_MJ * (1 - 0.80)).toFixed(4)),
});

/**
 * Compute exact Reg (EU) 2023/1805 Annex I + Annex II WtW intensity (gCO2eq/MJ) from raw factors using AR4 GWP.
 */
export function computeAnnexIiWtw({ lhvMjPerKg, wttGco2ePerMj, cfCo2, cfCh4, cfN2o, cSlip = 0 }) {
  const lcvMjPerG = lhvMjPerKg / 1000;
  const combusted = (1 - cSlip) * (cfCo2 * FUELEU_AR4_GWP.CO2 + cfCh4 * FUELEU_AR4_GWP.CH4 + cfN2o * FUELEU_AR4_GWP.N2O);
  const slipped = cSlip * FUELEU_AR4_GWP.CH4;
  const ttw = (combusted + slipped) / lcvMjPerG;
  return Number((wttGco2ePerMj + ttw).toFixed(4));
}

// Reg (EU) 2023/1805 Annex II default marine fuel pathways (exact AR4 GWP factors)
export const MARINE_FUEL_SPECS = Object.freeze({
  // LFO / VLSFO (ISO 8217 RMA-RMD): LCV 0.0410 MJ/g, WtT 13.2, Cf_CO2 3.151 -> WtW 91.3924 gCO2eq/MJ
  vlsfo: Object.freeze({
    annexIiPathway: 'LFO (ISO 8217 RMA-RMD / VLSFO)',
    lhvMjPerKg: 41.0,
    densityKgPerM3: 950,
    wttGco2ePerMj: 13.2,
    cfCo2: 3.151,
    cfCh4: 0.00005,
    cfN2o: 0.00018,
    cSlip: 0,
    defaultWtwGco2ePerMj: computeAnnexIiWtw({ lhvMjPerKg: 41.0, wttGco2ePerMj: 13.2, cfCo2: 3.151, cfCh4: 0.00005, cfN2o: 0.00018 }),
    uncertifiedFossilFallbackWtw: null,
    isRfnbo: false,
    isBiofuel: false,
  }),
  // HFO (ISO 8217 RME-RMK): LCV 0.0405 MJ/g, WtT 13.5, Cf_CO2 3.114 -> WtW 91.7442 gCO2eq/MJ
  hfo: Object.freeze({
    annexIiPathway: 'HFO (ISO 8217 RME-RMK)',
    lhvMjPerKg: 40.5,
    densityKgPerM3: 991,
    wttGco2ePerMj: 13.5,
    cfCo2: 3.114,
    cfCh4: 0.00005,
    cfN2o: 0.00018,
    cSlip: 0,
    defaultWtwGco2ePerMj: computeAnnexIiWtw({ lhvMjPerKg: 40.5, wttGco2ePerMj: 13.5, cfCo2: 3.114, cfCh4: 0.00005, cfN2o: 0.00018 }),
    uncertifiedFossilFallbackWtw: null,
    isRfnbo: false,
    isBiofuel: false,
  }),
  // MDO/MGO (ISO 8217 DMX-DMB): LCV 0.0427 MJ/g, WtT 14.4, Cf_CO2 3.206 -> WtW 90.7674 gCO2eq/MJ
  mgo: Object.freeze({
    annexIiPathway: 'MDO/MGO (ISO 8217 DMX-DMB)',
    lhvMjPerKg: 42.7,
    densityKgPerM3: 890,
    wttGco2ePerMj: 14.4,
    cfCo2: 3.206,
    cfCh4: 0.00005,
    cfN2o: 0.00018,
    cSlip: 0,
    defaultWtwGco2ePerMj: computeAnnexIiWtw({ lhvMjPerKg: 42.7, wttGco2ePerMj: 14.4, cfCo2: 3.206, cfCh4: 0.00005, cfN2o: 0.00018 }),
    uncertifiedFossilFallbackWtw: null,
    isRfnbo: false,
    isBiofuel: false,
  }),
  // LNG Otto dual-fuel medium-speed (3.1% methane slip)
  lng_otto_ms: Object.freeze({
    annexIiPathway: 'LNG (Otto dual-fuel medium-speed, 3.1% slip)',
    lhvMjPerKg: 49.1,
    densityKgPerM3: 450,
    wttGco2ePerMj: 18.5,
    cfCo2: 2.75,
    cfCh4: 0,
    cfN2o: 0.00011,
    cSlip: 0.031,
    defaultWtwGco2ePerMj: computeAnnexIiWtw({ lhvMjPerKg: 49.1, wttGco2ePerMj: 18.5, cfCo2: 2.75, cfCh4: 0, cfN2o: 0.00011, cSlip: 0.031 }),
    uncertifiedFossilFallbackWtw: null,
    isRfnbo: false,
    isBiofuel: false,
  }),
  // LNG Diesel slow-speed (0.2% methane slip)
  lng_diesel_ss: Object.freeze({
    annexIiPathway: 'LNG (Diesel slow-speed, 0.2% slip)',
    lhvMjPerKg: 49.1,
    densityKgPerM3: 450,
    wttGco2ePerMj: 18.5,
    cfCo2: 2.75,
    cfCh4: 0,
    cfN2o: 0.00011,
    cSlip: 0.002,
    defaultWtwGco2ePerMj: computeAnnexIiWtw({ lhvMjPerKg: 49.1, wttGco2ePerMj: 18.5, cfCo2: 2.75, cfCh4: 0, cfN2o: 0.00011, cSlip: 0.002 }),
    uncertifiedFossilFallbackWtw: null,
    isRfnbo: false,
    isBiofuel: false,
  }),
  // e-Methanol (RFNBO) — Art. 10(3): uncertified defaults to fossil methanol (~97.1 gCO2eq/MJ)
  green_methanol: Object.freeze({
    annexIiPathway: 'e-Methanol (RFNBO; Art. 10(3) fossil methanol fallback 97.1)',
    lhvMjPerKg: 19.9,
    densityKgPerM3: 792,
    defaultWtwGco2ePerMj: 14.0,
    uncertifiedFossilFallbackWtw: 97.1,
    isRfnbo: true,
    isBiofuel: false,
  }),
  // e-Ammonia (RFNBO) — Art. 10(3): uncertified defaults to fossil ammonia (~121.0 gCO2eq/MJ)
  green_ammonia: Object.freeze({
    annexIiPathway: 'e-Ammonia (RFNBO; Art. 10(3) fossil NH3 fallback 121.0)',
    lhvMjPerKg: 18.6,
    densityKgPerM3: 682,
    defaultWtwGco2ePerMj: 14.0,
    uncertifiedFossilFallbackWtw: 121.0,
    isRfnbo: true,
    isBiofuel: false,
  }),
  // Bio-FAME (RED III biofuel) — Art. 10(3): uncertified defaults to least-favourable fossil pathway (HFO 91.7442)
  bio_fame: Object.freeze({
    annexIiPathway: 'Biodiesel FAME (RED III; Art. 10(3) fossil fallback 91.7442)',
    lhvMjPerKg: 37.2,
    densityKgPerM3: 880,
    defaultWtwGco2ePerMj: 22.0,
    uncertifiedFossilFallbackWtw: 91.7442,
    isRfnbo: false,
    isBiofuel: true,
  }),
});

export function canonicalizeEbdn(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalizeEbdn).join(',')}]`;
  const keys = Object.keys(obj).sort();
  const entries = keys
    .filter((k) => obj[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalizeEbdn(obj[k])}`);
  return `{${entries.join(',')}}`;
}

export function computeEbdnDualDigest(payload, domain = 'SYZYGY-FUELEU-EBDN-V2') {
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

/** Generate a genuine FIPS 204 ML-DSA-87 keypair (optional 32-byte deterministic seed). */
export function generateFuelEuKeypair(seed32) {
  const kp = seed32 ? ml_dsa87.keygen(seed32) : ml_dsa87.keygen();
  return {
    publicKey: kp.publicKey,
    secretKey: kp.secretKey,
    publicKeyHex: Buffer.from(kp.publicKey).toString('hex'),
  };
}

/** Sign an e-BDN body with real FIPS 204 ML-DSA-87 over its SHA-512||SHA3-512 dual-family transcript. */
export function signFuelEuEbdn(ebdnBody, secretKey, publicKey, domain = 'SYZYGY-FUELEU-EBDN-V2') {
  const { attestation: _ignored, ...unsignedBody } = ebdnBody;
  const digest = computeEbdnDualDigest(unsignedBody, domain);
  const transcriptBytes = Buffer.from(digest.combinedHex, 'utf8');
  const sig = ml_dsa87.sign(transcriptBytes, secretKey);
  return {
    ...unsignedBody,
    attestation: {
      algorithm: 'FIPS-204-ML-DSA-87',
      domain,
      publicKeyHex: Buffer.from(publicKey).toString('hex'),
      signatureBase64: Buffer.from(sig).toString('base64'),
      signatureBytes: sig.length,
      sha512Hex: digest.sha512Hex,
      sha3_512Hex: digest.sha3_512Hex,
    },
  };
}

export function resolveFuelEuCap(year) {
  if (year <= 2029) return FUELEU_GHG_CAP_GCO2E_PER_MJ[2025]; // 89.3368 (-2%)
  if (year <= 2034) return FUELEU_GHG_CAP_GCO2E_PER_MJ[2030]; // 85.6904 (-6%)
  if (year <= 2039) return FUELEU_GHG_CAP_GCO2E_PER_MJ[2035]; // 77.9418 (-14.5%)
  if (year <= 2044) return FUELEU_GHG_CAP_GCO2E_PER_MJ[2040]; // 62.9004 (-31%)
  if (year <= 2049) return FUELEU_GHG_CAP_GCO2E_PER_MJ[2045]; // 34.6408 (-62%)
  return FUELEU_GHG_CAP_GCO2E_PER_MJ[2050];                   // 18.2320 (-80%)
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  return timingSafeEqual(Buffer.from(normA, 'utf8'), Buffer.from(normB, 'utf8'));
}

/**
 * Verifies a Coriolis mass-flow e-BDN custody note with real FIPS 204 ML-DSA-87 verification
 * and exact Reg (EU) 2023/1805 Annex I/II/IV compliance balance, Art. 2(1) voyage scope,
 * Art. 5(3) 2034 RFNBO sub-target, Art. 10(3) uncertified fossil fallback, and Art. 23(5) OPS rounding.
 */
export function verifyFuelEuEbdn(ebdn, options = {}) {
  const errors = [];
  const warnings = [];

  if (!ebdn || typeof ebdn !== 'object' || Array.isArray(ebdn)) {
    return { valid: false, errors: ['e-BDN payload must be a JSON object.'], warnings };
  }

  for (const req of ['ebdnId', 'imoNumber', 'portUnLocode', 'fuelType']) {
    if (typeof ebdn[req] !== 'string' || ebdn[req].trim().length === 0) {
      errors.push(`Missing required field: ${req}`);
    }
  }

  const spec = MARINE_FUEL_SPECS[ebdn.fuelType];
  if (!spec) {
    errors.push(`Unsupported fuelType: ${String(ebdn.fuelType)}`);
    return { valid: false, errors, warnings };
  }

  const massTonnes = Number(ebdn.coriolisMassTonnes);
  if (!Number.isFinite(massTonnes) || massTonnes <= 0) {
    errors.push('coriolisMassTonnes must be a positive finite number.');
  }

  const year = Number(ebdn.complianceYear ?? 2026);
  if (!Number.isInteger(year) || year < 2025 || year > 2055) {
    errors.push(`complianceYear must be an integer in [2025, 2055]; got ${ebdn.complianceYear}`);
  }

  // Art. 2(1) Voyage energy scope: 100% intra-EU/at-berth vs 50% extra-EU incoming/outgoing voyage
  const rawScope = String(ebdn.voyageScope ?? 'INTRA_EU').toUpperCase();
  let scopeFactor = 1.0;
  if (rawScope === 'EXTRA_EU') {
    scopeFactor = 0.5;
  } else if (rawScope !== 'INTRA_EU') {
    errors.push(`INVALID_VOYAGE_SCOPE: Expected 'INTRA_EU' or 'EXTRA_EU'; got '${ebdn.voyageScope}'.`);
  }

  // Validate consecutiveNonCompliantYears & OPS Art. 23(5) inputs (reject negative/NaN)
  const consecutiveYearsRaw = ebdn.consecutiveNonCompliantYears ?? 1;
  const consecutiveYears = Number(consecutiveYearsRaw);
  if (!Number.isInteger(consecutiveYears) || consecutiveYears < 1 || consecutiveYears > 25) {
    errors.push(`INVALID_CONSECUTIVE_YEARS: consecutiveNonCompliantYears must be an integer in [1, 25]; got ${consecutiveYearsRaw}.`);
  }

  const berthHotelLoadKw = Number(ebdn.berthHotelLoadKw ?? 0);
  const opsNonCompliantHoursRaw = Number(ebdn.opsNonCompliantHours ?? 0);
  if (!Number.isFinite(berthHotelLoadKw) || berthHotelLoadKw < 0) {
    errors.push(`INVALID_OPS_LOAD: berthHotelLoadKw must be a finite number >= 0; got ${ebdn.berthHotelLoadKw}.`);
  }
  if (!Number.isFinite(opsNonCompliantHoursRaw) || opsNonCompliantHoursRaw < 0) {
    errors.push(`INVALID_OPS_HOURS: opsNonCompliantHours must be a finite number >= 0; got ${ebdn.opsNonCompliantHours}.`);
  }

  // Verify Coriolis volumetric consistency if meteredVolumeM3 supplied (+/- 3% density tolerance)
  const expectedVolumeM3 = Number.isFinite(massTonnes) && massTonnes > 0 ? (massTonnes * 1000) / spec.densityKgPerM3 : 0;
  if (ebdn.meteredVolumeM3 !== undefined) {
    const vol = Number(ebdn.meteredVolumeM3);
    if (!Number.isFinite(vol) || vol <= 0) {
      errors.push(`INVALID_METERED_VOLUME: meteredVolumeM3 must be a positive finite number.`);
    } else {
      const relErr = expectedVolumeM3 > 0 ? Math.abs(vol - expectedVolumeM3) / expectedVolumeM3 : 1;
      if (relErr > 0.03) {
        errors.push(
          `CORIOLIS_DENSITY_MISMATCH: Metered volume ${vol} m3 diverges >3% from expected ${expectedVolumeM3.toFixed(1)} m3 for ${ebdn.fuelType}.`,
        );
      }
    }
  }

  // Enforce Port of Rotterdam May 2026 Ammonia QRA safety lock
  if (ebdn.fuelType === 'green_ammonia' && ebdn.ammoniaQraEsdVerified !== true) {
    errors.push(
      `AMMONIA_QRA_REQUIRED: Refrigerated NH3 bunkering (IDLH ${AMMONIA_IDLH_PPM} ppm / AEGL-2 ${AMMONIA_AEGL2_PPM} ppm) requires ammoniaQraEsdVerified=true.`,
    );
  }

  // Reg (EU) 2023/1805 Art. 10(3): Renewable/biofuel WITHOUT Proof-of-Sustainability MUST default to least-favourable fossil pathway!
  const posId = String(ebdn.rfnboPosCertificateId ?? ebdn.posCertificateId ?? '').trim();
  const hasCertifiedPos = posId.length > 0;
  let wtwGco2ePerMj;
  let fossilFallbackApplied = false;

  if (spec.isRfnbo || spec.isBiofuel) {
    if (!hasCertifiedPos) {
      fossilFallbackApplied = true;
      wtwGco2ePerMj = spec.uncertifiedFossilFallbackWtw;
      warnings.push(
        `UNCERTIFIED_RENEWABLE_FOSSIL_FALLBACK: Missing RED III/ISCC Proof-of-Sustainability certificate — Art. 10(3) enforces least-favourable fossil pathway (${wtwGco2ePerMj} gCO2eq/MJ) with 1x multiplier.`,
      );
    } else {
      wtwGco2ePerMj = Number(ebdn.certifiedWtwGco2ePerMj ?? spec.defaultWtwGco2ePerMj);
    }
  } else {
    // Fossil fuels use statutory Annex II default factors (Art. 10(1))
    wtwGco2ePerMj = Number(ebdn.certifiedWtwGco2ePerMj ?? spec.defaultWtwGco2ePerMj);
  }

  if (!Number.isFinite(wtwGco2ePerMj) || wtwGco2ePerMj <= 0) {
    errors.push(`INVALID_WTW_INTENSITY: WtW GHG intensity must be > 0; got ${wtwGco2ePerMj}.`);
  }

  // Real Cryptographic FIPS 204 ML-DSA-87 Verification via @noble/post-quantum
  const { attestation, ...unsignedBody } = ebdn;
  const attDomain =
    attestation && typeof attestation.domain === 'string' && attestation.domain.trim()
      ? attestation.domain.trim()
      : 'SYZYGY-FUELEU-EBDN-V2';
  const computedDigest = computeEbdnDualDigest(unsignedBody, attDomain);
  let cryptographicVerification = 'UNSIGNED';

  if (options.requireSignature && !attestation) {
    errors.push('MISSING_MLDSA87_ATTESTATION: Signature required (--require-signature) but attestation object is absent.');
  }

  if (attestation) {
    if (attestation.algorithm !== 'FIPS-204-ML-DSA-87') {
      errors.push(`UNSUPPORTED_ALGORITHM: Expected 'FIPS-204-ML-DSA-87'; got '${String(attestation.algorithm)}'.`);
    }

    if (attestation.sha512Hex && !timingSafeHexEqual(attestation.sha512Hex, computedDigest.sha512Hex)) {
      errors.push('DIGEST_MISMATCH_SHA512: e-BDN body modified after signing.');
    }
    if (attestation.sha3_512Hex && !timingSafeHexEqual(attestation.sha3_512Hex, computedDigest.sha3_512Hex)) {
      errors.push('DIGEST_MISMATCH_SHA3_512: e-BDN body modified after signing.');
    }

    const sigBuf =
      typeof attestation.signatureBase64 === 'string' && attestation.signatureBase64.trim().length > 0
        ? Buffer.from(attestation.signatureBase64, 'base64')
        : Buffer.alloc(0);

    if (sigBuf.byteLength !== FIPS204_MLDSA87_SIG_BYTES) {
      errors.push(
        `INVALID_MLDSA87_LENGTH: Expected ${FIPS204_MLDSA87_SIG_BYTES} bytes for FIPS 204 ML-DSA-87; got ${sigBuf.byteLength}.`,
      );
    }

    const embeddedPubHex = typeof attestation.publicKeyHex === 'string' ? attestation.publicKeyHex.trim() : '';
    const trustedPubHex = typeof options.trustedPublicKeyHex === 'string' ? options.trustedPublicKeyHex.trim() : '';

    if (trustedPubHex && embeddedPubHex && !timingSafeHexEqual(trustedPubHex, embeddedPubHex)) {
      errors.push('UNTRUSTED_SIGNER_PUBLIC_KEY: Attestation publicKeyHex does not match pinned trustedPublicKeyHex.');
    }

    const verifyPubHex = trustedPubHex || embeddedPubHex;
    if (!verifyPubHex || !/^[0-9a-fA-F]+$/.test(verifyPubHex)) {
      errors.push('MISSING_OR_INVALID_MLDSA87_PUBLIC_KEY: Real ML-DSA-87 verification requires a 2,592-byte hex publicKeyHex (or trustedPublicKeyHex).');
    } else {
      const pkBuf = Buffer.from(verifyPubHex, 'hex');
      if (pkBuf.byteLength !== FIPS204_MLDSA87_PUBKEY_BYTES) {
        errors.push(
          `INVALID_MLDSA87_PUBKEY_LENGTH: Expected ${FIPS204_MLDSA87_PUBKEY_BYTES} bytes for ML-DSA-87 public key; got ${pkBuf.byteLength}.`,
        );
      } else if (sigBuf.byteLength === FIPS204_MLDSA87_SIG_BYTES) {
        const transcriptBytes = new Uint8Array(Buffer.from(computedDigest.combinedHex, 'utf8'));
        let verified = false;
        try {
          verified = ml_dsa87.verify(new Uint8Array(sigBuf), transcriptBytes, new Uint8Array(pkBuf));
        } catch {
          verified = false;
        }
        if (!verified) {
          errors.push('MLDSA87_SIGNATURE_INVALID: Cryptographic FIPS 204 ML-DSA-87 signature verification FAILED.');
          cryptographicVerification = 'FAILED_INVALID_SIGNATURE';
        } else {
          cryptographicVerification = trustedPubHex
            ? 'VERIFIED_PINNED_ML_DSA_87'
            : 'VERIFIED_EMBEDDED_PUBKEY_ML_DSA_87';
        }
      }
    }
  }

  // FuelEU Compliance Balance & Penalty Math (Reg (EU) 2023/1805 Annex I & Annex IV)
  const rawEnergyMj = (Number.isFinite(massTonnes) && massTonnes > 0 ? massTonnes : 0) * spec.lhvMjPerKg * 1000;
  const inScopeEnergyMj = rawEnergyMj * scopeFactor;
  const cap = resolveFuelEuCap(Number.isInteger(year) ? year : 2026);
  const rfnboMult = spec.isRfnbo && hasCertifiedPos && year <= 2033 ? 2.0 : 1.0;
  const effectiveIntensity = Number.isFinite(wtwGco2ePerMj) && wtwGco2ePerMj > 0 ? wtwGco2ePerMj / rfnboMult : 0;

  // Annex IV Part A: Compliance Balance = (GHGIE_target - GHGIE_actual) * in-scope Energy
  const balanceTco2e = ((cap - effectiveIntensity) * inScopeEnergyMj) / 1e6;
  const safeConsec = Number.isInteger(consecutiveYears) && consecutiveYears >= 1 ? consecutiveYears : 1;
  const repeatMult = 1 + 0.1 * (safeConsec - 1);

  // Annex IV Part B: |CB| / (GHGIE_actual * 41,000) * 2,400 * (1 + (n-1)/10)
  const vlsfoEqDeficitTonnes =
    balanceTco2e < 0 && effectiveIntensity > 0
      ? (Math.abs(balanceTco2e) * 1e6) / (effectiveIntensity * FUELEU_REFERENCE_LHV_MJ_PER_T)
      : 0;
  const fuelEuPenaltyEur = vlsfoEqDeficitTonnes * FUELEU_PENALTY_EUR_PER_T_VLSFO_EQ * repeatMult;

  // Reg (EU) 2023/1805 Art. 23(5): OPS penalty rounds non-compliant hours UP to the nearest whole hour!
  const opsBilledHours = Number.isFinite(opsNonCompliantHoursRaw) && opsNonCompliantHoursRaw > 0
    ? Math.ceil(opsNonCompliantHoursRaw)
    : 0;
  const opsPenaltyEur =
    Number.isFinite(berthHotelLoadKw) && berthHotelLoadKw >= 0
      ? 1.5 * berthHotelLoadKw * opsBilledHours
      : 0;

  // Reg (EU) 2023/1805 Art. 5(3): 2% RFNBO sub-target check from 1 Jan 2034 (when triggered)
  const rfnboSubTargetApplicable = year >= 2034 && ebdn.rfnboSubTargetTriggered !== false;
  const rfnboSubTargetMet = !rfnboSubTargetApplicable || (spec.isRfnbo && hasCertifiedPos);
  if (!rfnboSubTargetMet) {
    warnings.push(
      `RFNBO_SUBTARGET_2034_SHORTFALL: Compliance year ${year} >= 2034 — Art. 5(3) 2% RFNBO sub-target requires certified RFNBO share or fleet pooling.`,
    );
  }

  const vlsfoGjPerM3 = (MARINE_FUEL_SPECS.vlsfo.lhvMjPerKg * MARINE_FUEL_SPECS.vlsfo.densityKgPerM3) / 1000;
  const fuelGjPerM3 = (spec.lhvMjPerKg * spec.densityKgPerM3) / 1000;

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    cryptographicVerification,
    digest: computedDigest,
    fuelEuSummary: {
      complianceYear: year,
      annexIiPathway: spec.annexIiPathway,
      voyageScope: rawScope,
      voyageScopeFactor: scopeFactor,
      capGco2ePerMj: cap,
      rawWtwGco2ePerMj: Number.isFinite(wtwGco2ePerMj) ? Number(wtwGco2ePerMj.toFixed(4)) : 0,
      effectiveWtwGco2ePerMj: Number(effectiveIntensity.toFixed(4)),
      fossilFallbackApplied,
      rfnboRewardMultiplier: rfnboMult,
      rfnboSubTargetMet,
      energyGj: Number((inScopeEnergyMj / 1000).toFixed(1)),
      complianceBalanceTco2e: Number(balanceTco2e.toFixed(2)),
      status: balanceTco2e >= 0 ? 'COMPLIANT_OR_SURPLUS' : 'DEFICIT_PENALTY_EXPOSED',
      fuelEuPenaltyEur: Number(fuelEuPenaltyEur.toFixed(2)),
      opsBilledHours,
      opsPenaltyEur: Number(opsPenaltyEur.toFixed(2)),
      tankVolumeMultiplierVsVlsfo: Number((vlsfoGjPerM3 / fuelGjPerM3).toFixed(2)),
      expectedVolumeM3: Number(expectedVolumeM3.toFixed(1)),
    },
  };
}

/** Build an OASIS SARIF 2.1.0 report from a FuelEU e-BDN verification result. */
export function buildFuelEuSarifReport(result, artifactUri = 'ebdn.json') {
  const sarifResults = [
    ...(result.errors ?? []).map((msg, i) => ({
      ruleId: msg.includes(':') ? msg.split(':')[0] : `FUELEU-ERR-${i + 1}`,
      level: 'error',
      message: { text: msg },
      locations: [{ physicalLocation: { artifactLocation: { uri: artifactUri } } }],
    })),
    ...(result.warnings ?? []).map((msg, i) => ({
      ruleId: msg.includes(':') ? msg.split(':')[0] : `FUELEU-WARN-${i + 1}`,
      level: 'warning',
      message: { text: msg },
      locations: [{ physicalLocation: { artifactLocation: { uri: artifactUri } } }],
    })),
  ];

  return {
    $schema:
      'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: PACKAGE_NAME,
            version: PACKAGE_VERSION,
            informationUri: PACKAGE_REPO_URL,
          },
        },
        invocations: [{ executionSuccessful: Boolean(result.valid) }],
        results: sarifResults,
      },
    ],
  };
}

/** Build an OWASP CycloneDX 1.6 Cryptography Bill of Materials (CBOM) for an audited e-BDN. */
export function buildFuelEuCycloneDxCbom(result, artifactName = 'fueleu-ebdn') {
  const hashHex = result.digest?.sha512Hex ?? createHash('sha256').update(artifactName).digest('hex');
  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: `urn:uuid:${hashHex.slice(0, 8)}-${hashHex.slice(8, 12)}-4${hashHex.slice(13, 16)}-a${hashHex.slice(17, 20)}-${hashHex.slice(20, 32)}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: {
        components: [
          {
            type: 'application',
            name: PACKAGE_NAME,
            version: PACKAGE_VERSION,
            licenses: [{ license: { id: 'Apache-2.0' } }],
            supplier: { name: 'Syzygy Holdings B.V.' },
          },
        ],
      },
      component: { type: 'data', name: artifactName, version: PACKAGE_VERSION },
    },
    components: [
      {
        type: 'cryptographic-asset',
        name: 'FIPS-204-ML-DSA-87',
        cryptoProperties: {
          assetType: 'algorithm',
          algorithmProperties: {
            primitive: 'signature',
            parameterSetIdentifier: 'ML-DSA-87',
            classicalSecurityLevel: 256,
            nistQuantumSecurityLevel: 5,
          },
        },
        properties: [
          { name: 'signatureLengthBytes', value: String(FIPS204_MLDSA87_SIG_BYTES) },
          { name: 'verificationStatus', value: String(result.cryptographicVerification ?? 'UNSIGNED') },
        ],
      },
      {
        type: 'cryptographic-asset',
        name: 'SHA-512||SHA3-512',
        cryptoProperties: {
          assetType: 'algorithm',
          algorithmProperties: {
            primitive: 'hash',
            parameterSetIdentifier: 'SHA-512+SHA3-512',
            classicalSecurityLevel: 512,
            nistQuantumSecurityLevel: 5,
          },
        },
      },
    ],
  };
}
