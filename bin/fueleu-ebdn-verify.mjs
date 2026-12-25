#!/usr/bin/env node
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CLI for @syzygy-pqc/fueleu-ebdn-verify (€0 Forever Apache-2.0)
 */

import { readFileSync } from 'node:fs';
import {
  FIPS204_MLDSA87_SIG_BYTES,
  computeEbdnDualDigest,
  verifyFuelEuEbdn,
} from '../src/index.mjs';

const [, , command, fileArg] = process.argv;

function runSelfTest() {
  const sampleBody = {
    ebdnId: 'EBDN-NLRTM-2026-MEOH-001',
    imoNumber: 'IMO9984210',
    portUnLocode: 'NLRTM',
    fuelType: 'green_methanol',
    coriolisMassTonnes: 1200,
    meteredVolumeM3: 1515.2,
    complianceYear: 2026,
    rfnboPosCertificateId: 'ISCC-EU-RFNBO-NL-2026-7741',
  };
  const digest = computeEbdnDualDigest(sampleBody);
  const res = verifyFuelEuEbdn({
    ...sampleBody,
    attestation: {
      algorithm: 'FIPS-204-ML-DSA-87',
      signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 0x55).toString('base64'),
      sha512Hex: digest.sha512Hex,
      sha3_512Hex: digest.sha3_512Hex,
    },
  });
  if (!res.valid) {
    console.error('SELF-TEST FAILED:', res.errors);
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      {
        status: 'SELF_TEST_PASS',
        package: '@syzygy-pqc/fueleu-ebdn-verify',
        signatureBytes: FIPS204_MLDSA87_SIG_BYTES,
        tankVolumeMultiplierVsVlsfo: res.fuelEuSummary.tankVolumeMultiplierVsVlsfo,
        complianceBalanceTco2e: res.fuelEuSummary.complianceBalanceTco2e,
      },
      null,
      2,
    ),
  );
}

if (command === 'selftest' || !command) {
  runSelfTest();
} else if (command === 'verify' && fileArg) {
  const raw = JSON.parse(readFileSync(fileArg, 'utf8'));
  const res = verifyFuelEuEbdn(raw);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.valid ? 0 : 1);
} else {
  console.error('Usage: fueleu-ebdn-verify <selftest | verify <ebdn.json>>');
  process.exit(2);
}
