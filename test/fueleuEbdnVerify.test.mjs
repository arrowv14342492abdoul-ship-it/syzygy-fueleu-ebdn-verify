import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIPS204_MLDSA87_SIG_BYTES,
  computeEbdnDualDigest,
  verifyFuelEuEbdn,
} from '../src/index.mjs';

test('computes exact 2026 FuelEU VLSFO penalty (~€900k on 15,000 t in-scope)', () => {
  const res = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NLRTM-2026-VLSFO-01',
    imoNumber: 'IMO9876543',
    portUnLocode: 'NLRTM',
    fuelType: 'vlsfo',
    coriolisMassTonnes: 15000,
    complianceYear: 2026,
    consecutiveNonCompliantYears: 1,
  });
  assert.equal(res.valid, true);
  assert.equal(res.fuelEuSummary.status, 'DEFICIT_PENALTY_EXPOSED');
  assert.ok(res.fuelEuSummary.fuelEuPenaltyEur > 895000 && res.fuelEuSummary.fuelEuPenaltyEur < 905000);
  assert.equal(res.fuelEuSummary.tankVolumeMultiplierVsVlsfo, 1);
});

test('verifies green methanol e-BDN with 2.44x volume, 2x RFNBO surplus & 4,627 B ML-DSA-87 seal', () => {
  const body = {
    ebdnId: 'EBDN-NLRTM-2026-MEOH-02',
    imoNumber: 'IMO9984210',
    portUnLocode: 'NLRTM',
    fuelType: 'green_methanol',
    coriolisMassTonnes: 1200,
    meteredVolumeM3: 1515.2,
    complianceYear: 2026,
    rfnboPosCertificateId: 'ISCC-EU-RFNBO-2026-009',
  };
  const digest = computeEbdnDualDigest(body);
  const res = verifyFuelEuEbdn({
    ...body,
    attestation: {
      algorithm: 'FIPS-204-ML-DSA-87',
      signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 9).toString('base64'),
      sha512Hex: digest.sha512Hex,
      sha3_512Hex: digest.sha3_512Hex,
    },
  });
  assert.equal(res.valid, true);
  assert.equal(res.fuelEuSummary.rfnboRewardMultiplier, 2);
  assert.equal(res.fuelEuSummary.tankVolumeMultiplierVsVlsfo, 2.44);
  assert.equal(res.fuelEuSummary.status, 'COMPLIANT_OR_SURPLUS');
});

test('enforces Rotterdam ammonia QRA safety gate and 3.03x volumetric tank penalty', () => {
  const blocked = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NLRTM-2026-NH3-NOQRA',
    imoNumber: 'IMO9991112',
    portUnLocode: 'NLRTM',
    fuelType: 'green_ammonia',
    coriolisMassTonnes: 800,
    complianceYear: 2026,
    ammoniaQraEsdVerified: false,
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors.some((e) => e.includes('AMMONIA_QRA_REQUIRED')));

  const approved = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NLRTM-2026-NH3-OK',
    imoNumber: 'IMO9991112',
    portUnLocode: 'NLRTM',
    fuelType: 'green_ammonia',
    coriolisMassTonnes: 800,
    complianceYear: 2026,
    ammoniaQraEsdVerified: true,
    rfnboPosCertificateId: 'ISCC-EU-NH3-2026-102',
  });
  assert.equal(approved.valid, true);
  assert.equal(approved.fuelEuSummary.tankVolumeMultiplierVsVlsfo, 3.03);
});

test('detects Coriolis mass-vs-volume blending fraud and repeat-year multiplier', () => {
  const fraud = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NLRTM-2026-FRAUD',
    imoNumber: 'IMO9876543',
    portUnLocode: 'NLRTM',
    fuelType: 'green_methanol',
    coriolisMassTonnes: 1000,
    meteredVolumeM3: 1050, // VLSFO density instead of methanol 1262.6 m3!
    complianceYear: 2026,
  });
  assert.equal(fraud.valid, false);
  assert.ok(fraud.errors.some((e) => e.includes('CORIOLIS_DENSITY_MISMATCH')));

  const repeat3 = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NLRTM-2030-REP3',
    imoNumber: 'IMO9876543',
    portUnLocode: 'NLRTM',
    fuelType: 'vlsfo',
    coriolisMassTonnes: 15000,
    complianceYear: 2030,
    consecutiveNonCompliantYears: 3, // 1.2x multiplier
    berthHotelLoadKw: 4000,
    opsNonCompliantHours: 100,
  });
  assert.equal(repeat3.valid, true);
  assert.equal(repeat3.fuelEuSummary.opsPenaltyEur, 600000);
  assert.ok(repeat3.fuelEuSummary.fuelEuPenaltyEur > 2750000);
});
