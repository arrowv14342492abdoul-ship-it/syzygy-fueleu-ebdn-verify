#!/usr/bin/env node
/* SYZYGY_W87_LICENSE_PLG_HOOK */
import {
  resolveSyzygyLicense as __syzResolveLic,
  verifySyzygyLicenseOffline as __syzVerifyLic,
  formatCiAttestationBadge as __syzFmtBadge,
  emitProUpgradeCta as __syzEmitCta,
} from './_syzygyLicenseClient.mjs';
try {
  const __syzArgv = process.argv.slice(2);
  const __syzJson = __syzArgv.includes('--json') || __syzArgv.includes('--sarif') || __syzArgv.some((a) => a.startsWith('--format=json') || a.startsWith('--format=sarif'));
  const __syzQuiet = __syzArgv.includes('--quiet') || process.env.SYZYGY_QUIET === '1';
  const __syzLic = __syzResolveLic(__syzArgv, process.env);
  if (__syzLic.present && __syzLic.certificate) {
    const __syzV = __syzVerifyLic(__syzLic.certificate, { crlObj: __syzLic.crl, env: process.env });
    const __syzBadge = __syzFmtBadge(__syzV);
    if (__syzBadge && !__syzJson && !__syzQuiet) process.stderr.write(`${__syzBadge}\n`);
  }
  process.on('exit', (code) => {
    try {
      __syzEmitCta({ pkgSlug: 'fueleu-ebdn-verify', starterSkuId: 'syz-cbam-sme-starter-mo', cliffSlug: 'fueleu-wbso-jan31', quiet: __syzQuiet, jsonMode: __syzJson, exitCode: typeof code === 'number' ? code : 0 });
    } catch {}
  });
} catch {}
/* END_SYZYGY_W87_LICENSE_PLG_HOOK */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CLI for @syzygy-pqc/fueleu-ebdn-verify@1.1.0 (€0 Forever Apache-2.0)
 * Exit codes: 0 = PASS, 2 = Non-compliant / invalid e-BDN or signature, 1 = CLI / JSON / IO error.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import {
  FIPS204_MLDSA87_SIG_BYTES,
  PACKAGE_NAME,
  PACKAGE_VERSION,
  buildFuelEuCycloneDxCbom,
  buildFuelEuSarifReport,
  generateFuelEuKeypair,
  signFuelEuEbdn,
  verifyFuelEuEbdn,
} from '../src/index.mjs';

const BOOLEAN_FLAGS = new Set(['--quiet', '--json', '--strict', '--require-signature', '--version', '-v', '--help', '-h']);
const VALUE_FLAGS = new Set(['--trusted-pubkey', '--sarif', '--cbom', '--license', '--crl', '--format']);

function parseCliArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (BOOLEAN_FLAGS.has(arg)) {
      flags[arg.replace(/^-+/, '')] = true;
    } else if (VALUE_FLAGS.has(arg)) {
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) {
        throw new Error(`Missing value for option ${arg}`);
      }
      flags[arg.slice(2)] = val;
      i += 1;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }
  return { command: positionals[0] || 'selftest', fileArg: positionals[1], flags };
}

function runSelfTest() {
  const seed = new Uint8Array(32).fill(0x42);
  const kp = generateFuelEuKeypair(seed);
  const sampleBody = {
    ebdnId: 'EBDN-NLRTM-2026-MEOH-001',
    imoNumber: 'IMO9984210',
    portUnLocode: 'NLRTM',
    fuelType: 'green_methanol',
    coriolisMassTonnes: 1200,
    meteredVolumeM3: 1515.2,
    complianceYear: 2026,
    voyageScope: 'INTRA_EU',
    rfnboPosCertificateId: 'ISCC-EU-RFNBO-NL-2026-7741',
  };
  const signed = signFuelEuEbdn(sampleBody, kp.secretKey, kp.publicKey);
  const res = verifyFuelEuEbdn(signed, {
    trustedPublicKeyHex: kp.publicKeyHex,
    requireSignature: true,
  });

  // Negative crypto self-test: 4,627 garbage 0x55 bytes MUST be rejected!
  const forged = verifyFuelEuEbdn(
    {
      ...sampleBody,
      attestation: {
        ...signed.attestation,
        signatureBase64: Buffer.alloc(FIPS204_MLDSA87_SIG_BYTES, 0x55).toString('base64'),
      },
    },
    { trustedPublicKeyHex: kp.publicKeyHex, requireSignature: true },
  );

  if (!res.valid || forged.valid) {
    console.error('SELF-TEST FAILED:', { validErrors: res.errors, forgedValid: forged.valid });
    process.exit(2);
  }

  console.log(
    JSON.stringify(
      {
        status: 'SELF_TEST_PASS',
        package: PACKAGE_NAME,
        version: PACKAGE_VERSION,
        cryptographicVerification: res.cryptographicVerification,
        signatureBytes: FIPS204_MLDSA87_SIG_BYTES,
        forgedDummySigRejected: !forged.valid,
        tankVolumeMultiplierVsVlsfo: res.fuelEuSummary.tankVolumeMultiplierVsVlsfo,
        complianceBalanceTco2e: res.fuelEuSummary.complianceBalanceTco2e,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

function main() {
  let parsed;
  try {
    parsed = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`CLI argument error: ${err.message}`);
    process.exit(1);
  }

  const { command, fileArg, flags } = parsed;

  if (flags.version || flags.v || command === 'version') {
    console.log(`${PACKAGE_NAME}@${PACKAGE_VERSION}`);
    process.exit(0);
  }

  if (flags.help || flags.h || command === 'help') {
    console.log(
      'Usage: fueleu-ebdn-verify <selftest | version | verify <ebdn.json> [--trusted-pubkey <hex>] [--require-signature] [--sarif <out.sarif>] [--cbom <out.cdx.json>] [--strict] [--quiet] [--json]>',
    );
    process.exit(0);
  }

  if (command === 'selftest') {
    runSelfTest();
    return;
  }

  if (command === 'verify') {
    if (!fileArg) {
      console.error('Missing required e-BDN JSON file path. Usage: fueleu-ebdn-verify verify <ebdn.json>');
      process.exit(1);
    }
    let raw;
    try {
      raw = JSON.parse(readFileSync(fileArg, 'utf8'));
    } catch (err) {
      console.error(`Failed to read/parse e-BDN JSON '${fileArg}': ${err.message}`);
      process.exit(1);
    }

    const res = verifyFuelEuEbdn(raw, {
      trustedPublicKeyHex: flags['trusted-pubkey'],
      requireSignature: Boolean(flags['require-signature']),
    });

    if (flags.sarif) {
      writeFileSync(flags.sarif, `${JSON.stringify(buildFuelEuSarifReport(res, fileArg), null, 2)}\n`, 'utf8');
    }
    if (flags.cbom) {
      writeFileSync(flags.cbom, `${JSON.stringify(buildFuelEuCycloneDxCbom(res, raw?.ebdnId || fileArg), null, 2)}\n`, 'utf8');
    }

    console.log(JSON.stringify(res, null, 2));
    const failed =
      !res.valid || (Boolean(flags.strict) && (res.warnings.length > 0 || res.fuelEuSummary?.status === 'DEFICIT_PENALTY_EXPOSED'));
    process.exit(failed ? 2 : 0);
  }

  console.error('Usage: fueleu-ebdn-verify <selftest | version | verify <ebdn.json> [options]>');
  process.exit(1);
}

main();
