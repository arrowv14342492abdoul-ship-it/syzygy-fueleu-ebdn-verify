import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FIPS204_MLDSA87_PUBKEY_BYTES,
  FIPS204_MLDSA87_SIG_BYTES,
  FUELEU_GHG_CAP_GCO2E_PER_MJ,
  MARINE_FUEL_SPECS,
  PACKAGE_VERSION,
  buildFuelEuCycloneDxCbom,
  buildFuelEuSarifReport,
  computeAnnexIiWtw,
  computeEbdnDualDigest,
  generateFuelEuKeypair,
  resolveFuelEuCap,
  signFuelEuEbdn,
  verifyFuelEuEbdn,
} from '../src/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, '../bin/fueleu-ebdn-verify.mjs');
const PKG_JSON = JSON.parse(readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));

const KP_A = generateFuelEuKeypair(new Uint8Array(32).fill(0x11));
const KP_B = generateFuelEuKeypair(new Uint8Array(32).fill(0x22));

function sampleGreenMethanol(overrides = {}) {
  return {
    ebdnId: 'EBDN-NLRTM-2026-MEOH-101',
    imoNumber: 'IMO9984210',
    portUnLocode: 'NLRTM',
    fuelType: 'green_methanol',
    coriolisMassTonnes: 1200,
    meteredVolumeM3: 1515.2,
    complianceYear: 2026,
    voyageScope: 'INTRA_EU',
    rfnboPosCertificateId: 'ISCC-EU-RFNBO-NL-2026-7741',
    ...overrides,
  };
}

test('01. package.json v1.1.0 declares exact single dependency @noble/post-quantum', () => {
  assert.equal(PACKAGE_VERSION, '1.1.0');
  assert.equal(PKG_JSON.version, '1.1.0');
  assert.deepEqual(Object.keys(PKG_JSON.dependencies), ['@noble/post-quantum']);
});

test('02. exact Reg (EU) 2023/1805 Art. 4(2) GHG intensity caps from 91.16 gCO2eq/MJ', () => {
  assert.equal(FUELEU_GHG_CAP_GCO2E_PER_MJ[2025], 89.3368);
  assert.equal(resolveFuelEuCap(2026), 89.3368);
  assert.equal(resolveFuelEuCap(2030), 85.6904);
  assert.equal(resolveFuelEuCap(2035), 77.9418);
  assert.equal(resolveFuelEuCap(2040), 62.9004);
  assert.equal(resolveFuelEuCap(2045), 34.6408);
  assert.equal(resolveFuelEuCap(2050), 18.232);
});

test('03. exact Annex II AR4 WtW for VLSFO (LFO): LCV=41.0 MJ/kg, WtW=91.3924 gCO2eq/MJ', () => {
  assert.equal(MARINE_FUEL_SPECS.vlsfo.lhvMjPerKg, 41.0);
  assert.equal(MARINE_FUEL_SPECS.vlsfo.defaultWtwGco2ePerMj, 91.3924);
  const res = verifyFuelEuEbdn({
    ebdnId: 'EBDN-VLSFO-01',
    imoNumber: 'IMO9876543',
    portUnLocode: 'NLRTM',
    fuelType: 'vlsfo',
    coriolisMassTonnes: 15000,
    complianceYear: 2026,
  });
  assert.equal(res.valid, true);
  assert.equal(res.fuelEuSummary.status, 'DEFICIT_PENALTY_EXPOSED');
  // 15,000 t * 41,000 MJ/t = 615M MJ; CB = (89.3368 - 91.3924) * 615 = -1,264.194 tCO2e
  // Penalty = 1,264.194e6 / (91.3924 * 41000) * 2400 = €809,759.xx
  assert.ok(res.fuelEuSummary.fuelEuPenaltyEur > 809000 && res.fuelEuSummary.fuelEuPenaltyEur < 811000);
});

test('04. exact Annex II AR4 WtW for HFO: LCV=40.5 MJ/kg, WtW=91.7442 gCO2eq/MJ', () => {
  assert.equal(MARINE_FUEL_SPECS.hfo.lhvMjPerKg, 40.5);
  assert.equal(MARINE_FUEL_SPECS.hfo.defaultWtwGco2ePerMj, 91.7442);
  const res = verifyFuelEuEbdn({
    ebdnId: 'EBDN-HFO-01',
    imoNumber: 'IMO9876543',
    portUnLocode: 'NLRTM',
    fuelType: 'hfo',
    coriolisMassTonnes: 15000,
    complianceYear: 2026,
  });
  assert.equal(res.valid, true);
  assert.ok(res.fuelEuSummary.fuelEuPenaltyEur > 932000 && res.fuelEuSummary.fuelEuPenaltyEur < 935000);
});

test('05. exact Annex II AR4 WtW for MGO: LCV=42.7 MJ/kg, WtW=90.7674 gCO2eq/MJ', () => {
  assert.equal(MARINE_FUEL_SPECS.mgo.defaultWtwGco2ePerMj, 90.7674);
  assert.equal(
    computeAnnexIiWtw({ lhvMjPerKg: 42.7, wttGco2ePerMj: 14.4, cfCo2: 3.206, cfCh4: 0.00005, cfN2o: 0.00018 }),
    90.7674,
  );
});

test('06. Annex II LNG Otto medium-speed (3.1% methane slip) vs Diesel slow-speed (0.2% slip)', () => {
  assert.ok(MARINE_FUEL_SPECS.lng_otto_ms.defaultWtwGco2ePerMj > 89.0 && MARINE_FUEL_SPECS.lng_otto_ms.defaultWtwGco2ePerMj < 89.5);
  assert.ok(MARINE_FUEL_SPECS.lng_diesel_ss.defaultWtwGco2ePerMj > 75.8 && MARINE_FUEL_SPECS.lng_diesel_ss.defaultWtwGco2ePerMj < 76.4);
  const ms = verifyFuelEuEbdn({ ebdnId: 'LNG-MS', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'lng_otto_ms', coriolisMassTonnes: 500, complianceYear: 2026 });
  const ss = verifyFuelEuEbdn({ ebdnId: 'LNG-SS', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'lng_diesel_ss', coriolisMassTonnes: 500, complianceYear: 2026 });
  assert.ok(ss.fuelEuSummary.complianceBalanceTco2e > ms.fuelEuSummary.complianceBalanceTco2e);
});

test('07. Art. 10(3) uncertified green_methanol falls back to fossil methanol 97.1 gCO2eq/MJ (NO surplus loophole!)', () => {
  const uncert = verifyFuelEuEbdn(sampleGreenMethanol({ rfnboPosCertificateId: undefined }));
  assert.equal(uncert.valid, true);
  assert.equal(uncert.fuelEuSummary.fossilFallbackApplied, true);
  assert.equal(uncert.fuelEuSummary.rawWtwGco2ePerMj, 97.1);
  assert.equal(uncert.fuelEuSummary.rfnboRewardMultiplier, 1);
  assert.equal(uncert.fuelEuSummary.status, 'DEFICIT_PENALTY_EXPOSED');
  assert.ok(uncert.fuelEuSummary.fuelEuPenaltyEur > 0);
  assert.ok(uncert.warnings.some((w) => w.includes('UNCERTIFIED_RENEWABLE_FOSSIL_FALLBACK')));
});

test('08. Art. 10(3) uncertified green_ammonia falls back to fossil ammonia 121.0 gCO2eq/MJ', () => {
  const uncert = verifyFuelEuEbdn({
    ebdnId: 'EBDN-NH3-UNCERT',
    imoNumber: 'IMO9991112',
    portUnLocode: 'NLRTM',
    fuelType: 'green_ammonia',
    coriolisMassTonnes: 800,
    complianceYear: 2026,
    ammoniaQraEsdVerified: true,
  });
  assert.equal(uncert.valid, true);
  assert.equal(uncert.fuelEuSummary.fossilFallbackApplied, true);
  assert.equal(uncert.fuelEuSummary.rawWtwGco2ePerMj, 121.0);
  assert.equal(uncert.fuelEuSummary.status, 'DEFICIT_PENALTY_EXPOSED');
});

test('09. Art. 10(3) uncertified bio_fame falls back to 91.7442 gCO2eq/MJ while certified FAME passes', () => {
  const uncert = verifyFuelEuEbdn({ ebdnId: 'FAME-U', imoNumber: 'IMO2', portUnLocode: 'NLRTM', fuelType: 'bio_fame', coriolisMassTonnes: 500, complianceYear: 2026 });
  assert.equal(uncert.fuelEuSummary.rawWtwGco2ePerMj, 91.7442);
  assert.equal(uncert.fuelEuSummary.status, 'DEFICIT_PENALTY_EXPOSED');

  const cert = verifyFuelEuEbdn({ ebdnId: 'FAME-C', imoNumber: 'IMO2', portUnLocode: 'NLRTM', fuelType: 'bio_fame', coriolisMassTonnes: 500, complianceYear: 2026, posCertificateId: 'ISCC-EU-BIO-2026-01' });
  assert.equal(cert.fuelEuSummary.rawWtwGco2ePerMj, 22.0);
  assert.equal(cert.fuelEuSummary.status, 'COMPLIANT_OR_SURPLUS');
});

test('10. Real FIPS 204 ML-DSA-87 sign & verify passes with pinned trustedPublicKeyHex', () => {
  assert.equal(KP_A.publicKey.length, FIPS204_MLDSA87_PUBKEY_BYTES);
  const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
  assert.equal(signed.attestation.signatureBytes, FIPS204_MLDSA87_SIG_BYTES);
  const res = verifyFuelEuEbdn(signed, { trustedPublicKeyHex: KP_A.publicKeyHex, requireSignature: true });
  assert.equal(res.valid, true);
  assert.equal(res.cryptographicVerification, 'VERIFIED_PINNED_ML_DSA_87');
  assert.equal(res.fuelEuSummary.rfnboRewardMultiplier, 2);
});

test('11. ADVERSARIAL: 4,627 garbage 0x55 bytes signature MUST FAIL', () => {
  const body = sampleGreenMethanol();
  const digest = computeEbdnDualDigest(body);
  const res = verifyFuelEuEbdn(
    {
      ...body,
      attestation: {
        algorithm: 'FIPS-204-ML-DSA-87',
        publicKeyHex: KP_A.publicKeyHex,
        signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 0x55).toString('base64'),
        sha512Hex: digest.sha512Hex,
        sha3_512Hex: digest.sha3_512Hex,
      },
    },
    { trustedPublicKeyHex: KP_A.publicKeyHex, requireSignature: true },
  );
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('MLDSA87_SIGNATURE_INVALID')));
});

test('12. ADVERSARIAL: 4,627 all-zero 0x00 bytes signature MUST FAIL', () => {
  const body = sampleGreenMethanol();
  const digest = computeEbdnDualDigest(body);
  const res = verifyFuelEuEbdn({
    ...body,
    attestation: {
      algorithm: 'FIPS-204-ML-DSA-87',
      publicKeyHex: KP_A.publicKeyHex,
      signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 0x00).toString('base64'),
      sha512Hex: digest.sha512Hex,
      sha3_512Hex: digest.sha3_512Hex,
    },
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('MLDSA87_SIGNATURE_INVALID')));
});

test('13. ADVERSARIAL: 1-byte tamper of signed e-BDN body MUST FAIL', () => {
  const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
  const tampered = { ...signed, coriolisMassTonnes: 1201 };
  const res = verifyFuelEuEbdn(tampered, { trustedPublicKeyHex: KP_A.publicKeyHex, requireSignature: true });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('DIGEST_MISMATCH_SHA512')));
  assert.ok(res.errors.some((e) => e.includes('MLDSA87_SIGNATURE_INVALID')));
});

test('14. ADVERSARIAL: 1-bit flip inside valid ML-DSA-87 signature MUST FAIL', () => {
  const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
  const sigBuf = Buffer.from(signed.attestation.signatureBase64, 'base64');
  sigBuf[100] ^= 0x01;
  const flipped = { ...signed, attestation: { ...signed.attestation, signatureBase64: sigBuf.toString('base64') } };
  const res = verifyFuelEuEbdn(flipped, { trustedPublicKeyHex: KP_A.publicKeyHex });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('MLDSA87_SIGNATURE_INVALID')));
});

test('15. ADVERSARIAL: Attacker self-signing with KP_B MUST FAIL when KP_A is pinned', () => {
  const attackerSigned = signFuelEuEbdn(sampleGreenMethanol(), KP_B.secretKey, KP_B.publicKey);
  const res = verifyFuelEuEbdn(attackerSigned, { trustedPublicKeyHex: KP_A.publicKeyHex, requireSignature: true });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('UNTRUSTED_SIGNER_PUBLIC_KEY')));
});

test('16. ADVERSARIAL: Missing publicKeyHex in attestation MUST FAIL', () => {
  const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
  const noPk = { ...signed, attestation: { ...signed.attestation, publicKeyHex: undefined } };
  const res = verifyFuelEuEbdn(noPk);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('MISSING_OR_INVALID_MLDSA87_PUBLIC_KEY')));
});

test('17. ADVERSARIAL: --require-signature rejects unsigned e-BDN', () => {
  const res = verifyFuelEuEbdn(sampleGreenMethanol(), { requireSignature: true });
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('MISSING_MLDSA87_ATTESTATION')));
});

test('18. Art. 2(1) EXTRA_EU voyage applies exact 50% energy scope factor', () => {
  const intra = verifyFuelEuEbdn({ ebdnId: 'V1', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'vlsfo', coriolisMassTonnes: 10000, complianceYear: 2026, voyageScope: 'INTRA_EU' });
  const extra = verifyFuelEuEbdn({ ebdnId: 'V2', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'vlsfo', coriolisMassTonnes: 10000, complianceYear: 2026, voyageScope: 'EXTRA_EU' });
  assert.equal(extra.fuelEuSummary.voyageScopeFactor, 0.5);
  assert.ok(Math.abs(extra.fuelEuSummary.fuelEuPenaltyEur * 2 - intra.fuelEuSummary.fuelEuPenaltyEur) < 0.05);
});

test('19. Art. 2(1) rejects invalid voyageScope string', () => {
  const bad = verifyFuelEuEbdn(sampleGreenMethanol({ voyageScope: 'OUTER_SPACE' }));
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.some((e) => e.includes('INVALID_VOYAGE_SCOPE')));
});

test('20. Art. 23(5) OPS penalty rounds non-compliant hours UP via Math.ceil', () => {
  const res = verifyFuelEuEbdn({
    ebdnId: 'OPS-1',
    imoNumber: 'IMO9',
    portUnLocode: 'NLRTM',
    fuelType: 'vlsfo',
    coriolisMassTonnes: 1000,
    complianceYear: 2030,
    berthHotelLoadKw: 4000,
    opsNonCompliantHours: 10.1, // MUST ceil to 11 hours -> 1.5 * 4000 * 11 = €66,000!
  });
  assert.equal(res.valid, true);
  assert.equal(res.fuelEuSummary.opsBilledHours, 11);
  assert.equal(res.fuelEuSummary.opsPenaltyEur, 66000);
});

test('21. Art. 23(5) rejects negative or NaN berthHotelLoadKw / opsNonCompliantHours', () => {
  const negLoad = verifyFuelEuEbdn(sampleGreenMethanol({ berthHotelLoadKw: -5000, opsNonCompliantHours: 10 }));
  assert.equal(negLoad.valid, false);
  assert.ok(negLoad.errors.some((e) => e.includes('INVALID_OPS_LOAD')));

  const negHrs = verifyFuelEuEbdn(sampleGreenMethanol({ berthHotelLoadKw: 1000, opsNonCompliantHours: -2 }));
  assert.equal(negHrs.valid, false);
  assert.ok(negHrs.errors.some((e) => e.includes('INVALID_OPS_HOURS')));
});

test('22. Art. 5(3) 2034 2% RFNBO sub-target triggers warning on fossil fuel & disables 2x RFNBO multiplier after 2033', () => {
  const fossil2034 = verifyFuelEuEbdn({ ebdnId: 'F34', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'vlsfo', coriolisMassTonnes: 1000, complianceYear: 2034 });
  assert.equal(fossil2034.fuelEuSummary.rfnboSubTargetMet, false);
  assert.ok(fossil2034.warnings.some((w) => w.includes('RFNBO_SUBTARGET_2034_SHORTFALL')));

  const rfnbo2034 = verifyFuelEuEbdn(sampleGreenMethanol({ complianceYear: 2034 }));
  assert.equal(rfnbo2034.fuelEuSummary.rfnboSubTargetMet, true);
  assert.equal(rfnbo2034.fuelEuSummary.rfnboRewardMultiplier, 1); // 2x multiplier ends 31 Dec 2033!
});

test('23. Rotterdam ammonia QRA safety gate & tank volumetric penalty', () => {
  const blocked = verifyFuelEuEbdn({ ebdnId: 'NH3-BLK', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'green_ammonia', coriolisMassTonnes: 800, complianceYear: 2026, ammoniaQraEsdVerified: false });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors.some((e) => e.includes('AMMONIA_QRA_REQUIRED')));

  const ok = verifyFuelEuEbdn({ ebdnId: 'NH3-OK', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'green_ammonia', coriolisMassTonnes: 800, complianceYear: 2026, ammoniaQraEsdVerified: true, rfnboPosCertificateId: 'ISCC-NH3-1' });
  assert.equal(ok.valid, true);
  assert.ok(ok.fuelEuSummary.tankVolumeMultiplierVsVlsfo >= 3.0);
});

test('24. Coriolis mass-vs-volume >3% density mismatch detection', () => {
  const fraud = verifyFuelEuEbdn(sampleGreenMethanol({ coriolisMassTonnes: 1000, meteredVolumeM3: 1050 }));
  assert.equal(fraud.valid, false);
  assert.ok(fraud.errors.some((e) => e.includes('CORIOLIS_DENSITY_MISMATCH')));
});

test('25. Repeat-offender multiplier Art. 23(2) 1 + 0.1*(n-1) & negative consecutive years rejection', () => {
  const y1 = verifyFuelEuEbdn({ ebdnId: 'R1', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'vlsfo', coriolisMassTonnes: 5000, complianceYear: 2030, consecutiveNonCompliantYears: 1 });
  const y3 = verifyFuelEuEbdn({ ebdnId: 'R3', imoNumber: 'IMO1', portUnLocode: 'NLRTM', fuelType: 'vlsfo', coriolisMassTonnes: 5000, complianceYear: 2030, consecutiveNonCompliantYears: 3 });
  assert.ok(Math.abs(y3.fuelEuSummary.fuelEuPenaltyEur / y1.fuelEuSummary.fuelEuPenaltyEur - 1.2) < 1e-4);

  const badY = verifyFuelEuEbdn(sampleGreenMethanol({ consecutiveNonCompliantYears: 0 }));
  assert.equal(badY.valid, false);
  assert.ok(badY.errors.some((e) => e.includes('INVALID_CONSECUTIVE_YEARS')));
});

test('26. Rejects non-object, array, missing required fields, and unsupported fuelType', () => {
  assert.equal(verifyFuelEuEbdn(null).valid, false);
  assert.equal(verifyFuelEuEbdn([]).valid, false);
  assert.equal(verifyFuelEuEbdn({ fuelType: 'coal' }).valid, false);
  assert.equal(verifyFuelEuEbdn({ fuelType: 'vlsfo', coriolisMassTonnes: -10 }).valid, false);
});

test('27. OASIS SARIF 2.1.0 & CycloneDX 1.6 CBOM exporters emit valid schema objects', () => {
  const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
  const res = verifyFuelEuEbdn(signed, { trustedPublicKeyHex: KP_A.publicKeyHex, requireSignature: true });
  const sarif = buildFuelEuSarifReport(res, 'ebdn-test.json');
  assert.equal(sarif.version, '2.1.0');
  assert.equal(sarif.runs[0].tool.driver.name, '@syzygy-pqc/fueleu-ebdn-verify');
  assert.equal(sarif.runs[0].invocations[0].executionSuccessful, true);

  const cbom = buildFuelEuCycloneDxCbom(res, 'EBDN-1');
  assert.equal(cbom.bomFormat, 'CycloneDX');
  assert.equal(cbom.specVersion, '1.6');
  assert.ok(cbom.components.some((c) => c.name === 'FIPS-204-ML-DSA-87'));
});

test('28. CLI `--quiet selftest` and `selftest --quiet` both succeed with exit 0', () => {
  const out1 = JSON.parse(execFileSync('node', [CLI_PATH, '--quiet', 'selftest'], { encoding: 'utf8' }));
  assert.equal(out1.status, 'SELF_TEST_PASS');
  assert.equal(out1.forgedDummySigRejected, true);
  assert.equal(out1.cryptographicVerification, 'VERIFIED_PINNED_ML_DSA_87');

  const out2 = JSON.parse(execFileSync('node', [CLI_PATH, 'selftest', '--quiet'], { encoding: 'utf8' }));
  assert.equal(out2.status, 'SELF_TEST_PASS');
});

test('29. CLI `verify` with pinned pubkey + SARIF + CBOM writes valid artifacts & exits 0', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'fueleu-cli-'));
  try {
    const ebdnFile = path.join(tmpDir, 'ebdn.json');
    const sarifFile = path.join(tmpDir, 'out.sarif');
    const cbomFile = path.join(tmpDir, 'out.cdx.json');
    const signed = signFuelEuEbdn(sampleGreenMethanol(), KP_A.secretKey, KP_A.publicKey);
    writeFileSync(ebdnFile, JSON.stringify(signed), 'utf8');
    const out = JSON.parse(
      execFileSync(
        'node',
        [CLI_PATH, 'verify', ebdnFile, '--trusted-pubkey', KP_A.publicKeyHex, '--require-signature', '--sarif', sarifFile, '--cbom', cbomFile, '--quiet'],
        { encoding: 'utf8' },
      ),
    );
    assert.equal(out.valid, true);
    assert.equal(JSON.parse(readFileSync(sarifFile, 'utf8')).version, '2.1.0');
    assert.equal(JSON.parse(readFileSync(cbomFile, 'utf8')).specVersion, '1.6');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('30. CLI `verify` exits 2 on invalid signature and exits 1 on missing/malformed JSON', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'fueleu-err-'));
  try {
    const badSigFile = path.join(tmpDir, 'forged.json');
    const badJsonFile = path.join(tmpDir, 'broken.json');
    const body = sampleGreenMethanol();
    const digest = computeEbdnDualDigest(body);
    writeFileSync(
      badSigFile,
      JSON.stringify({
        ...body,
        attestation: {
          algorithm: 'FIPS-204-ML-DSA-87',
          publicKeyHex: KP_A.publicKeyHex,
          signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 0x55).toString('base64'),
          sha512Hex: digest.sha512Hex,
          sha3_512Hex: digest.sha3_512Hex,
        },
      }),
      'utf8',
    );
    writeFileSync(badJsonFile, '{invalid-json', 'utf8');

    let forgedExit = 0;
    try {
      execFileSync('node', [CLI_PATH, 'verify', badSigFile, '--quiet'], { stdio: 'pipe' });
    } catch (e) {
      forgedExit = e.status;
    }
    assert.equal(forgedExit, 2);

    let badJsonExit = 0;
    try {
      execFileSync('node', [CLI_PATH, 'verify', badJsonFile, '--quiet'], { stdio: 'pipe' });
    } catch (e) {
      badJsonExit = e.status;
    }
    assert.equal(badJsonExit, 1);

    let missingExit = 0;
    try {
      execFileSync('node', [CLI_PATH, 'verify', path.join(tmpDir, 'does-not-exist.json'), '--quiet'], { stdio: 'pipe' });
    } catch (e) {
      missingExit = e.status;
    }
    assert.equal(missingExit, 1);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('31. CLI `version` outputs @syzygy-pqc/fueleu-ebdn-verify@1.1.0', () => {
  const out = execFileSync('node', [CLI_PATH, 'version', '--quiet'], { encoding: 'utf8' }).trim();
  assert.equal(out, '@syzygy-pqc/fueleu-ebdn-verify@1.1.0');
});
