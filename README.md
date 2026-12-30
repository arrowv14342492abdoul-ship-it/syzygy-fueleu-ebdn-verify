# `@syzygy-pqc/fueleu-ebdn-verify`

<!-- SYZYGY_W87_BADGES_START -->
[![npm version](https://img.shields.io/npm/v/%40syzygy-pqc%2Ffueleu-ebdn-verify?color=06b6d4&label=npm)](https://www.npmjs.com/package/@syzygy-pqc/fueleu-ebdn-verify)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-10b981.svg)](./LICENSE)
[![Node.js >=22](https://img.shields.io/badge/node-%3E%3D22-3b82f6.svg)](https://nodejs.org)
[![Runtime Deps: 1 (@noble/post-quantum)](https://img.shields.io/badge/deps-1%20(%40noble%2Fpost--quantum)-0ea5e9.svg)](./package.json)
[![Commercial Pro & x402](https://img.shields.io/badge/SYZYGY%20Pro%20%26%20x402-syzygy--pqc.eu-8b5cf6.svg)](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo)
<!-- SYZYGY_W87_BADGES_END -->

**Apache-2.0 (`€0 Forever`) Offline FuelEU Maritime (`Reg (EU) 2023/1805`) Coriolis e-BDN & Real FIPS 204 `ML-DSA-87` (`4,627 B`) Custody Verifier.**

Maintained by **Syzygy Holdings B.V.** (Netherlands · Standalone EU Entity) for Studio `#189` (`SYZ-MARITIME-ROTTERDAM-OS`). Uses **1 audited runtime dependency (`@noble/post-quantum@^0.8.0`)** to execute genuine FIPS 204 `ML-DSA-87` signing and verification offline on Node.js `>= 22`.

## Capabilities (`v1.1.0`)
- **Genuine FIPS 204 `ML-DSA-87` Verification:** Verifies `SHA-512 || SHA3-512` canonical transcripts with real `@noble/post-quantum` `ml_dsa87.verify()` against explicit `publicKeyHex` / `--trusted-pubkey` (rejecting dummy byte arrays, 1-byte tampering, and untrusted keys).
- **Exact Reg (EU) 2023/1805 Annex I / II / IV Math (AR4 GWP `CH4=25`, `N2O=298`):**
  - Exact `91.16 × (1 - r)` caps (`89.3368`, `85.6904`, `77.9418`, `62.9004`, `34.6408`, `18.2320 gCO2eq/MJ`).
  - Annex II pathways: `vlsfo` (LFO `41.0 MJ/kg`, `91.3924`), `hfo` (`40.5 MJ/kg`, `91.7442`), `mgo` (`42.7 MJ/kg`, `90.7674`), `lng_otto_ms` (`3.1%` slip), `lng_diesel_ss` (`0.2%` slip), `green_methanol`, `green_ammonia`, and `bio_fame`.
  - **Art. 10(3) Uncertified Fossil Fallback:** Renewable/biofuel e-BDNs missing a RED III/ISCC Proof-of-Sustainability certificate are automatically penalized at the least-favourable fossil pathway (`97.1` methanol / `121.0` ammonia / `91.7442` FAME) with `1×` multiplier.
  - **Art. 2(1) Voyage Scope (`INTRA_EU` `100%` / `EXTRA_EU` `50%`), Art. 5(3) `2034` `2%` RFNBO Sub-Target, Art. 23(2) `1 + 0.1(n-1)` Repeat Multiplier, and Art. 23(5) OPS Berth Penalty (`€1.50 × kW × Math.ceil(hours)`).**
- **Coriolis Mass-vs-Volume Anti-Fraud & Rotterdam NH3 QRA Gate:** Flags `>3%` density mismatches and requires `ammoniaQraEsdVerified: true` (`IDLH 300 ppm / AEGL-2 160 ppm`) for refrigerated ammonia transfers.
- **Compliance Exports:** Built-in **OASIS SARIF 2.1.0** (`--sarif`) and **OWASP CycloneDX 1.6 CBOM** (`--cbom`).

## Usage (`yarn` Only · Node.js `>= 22`)
```bash
yarn add @syzygy-pqc/fueleu-ebdn-verify

# Real cryptographic ML-DSA-87 + forgery-rejection selftest
yarn fueleu-ebdn-verify selftest

# Verify an e-BDN with pinned signer public key, SARIF 2.1.0 & CycloneDX 1.6 CBOM
yarn fueleu-ebdn-verify verify ebdn.json --trusted-pubkey <5184-hex-chars> --require-signature --sarif out.sarif --cbom out.cdx.json --strict

# Run deterministic Node 22 test suite
node --test test/fueleuEbdnVerify.test.mjs
```

### Exit Codes
- `0`: Valid e-BDN & passing cryptographic verification.
- `2`: Invalid e-BDN, failed `ML-DSA-87` signature, Coriolis/QRA failure, or deficit/warning under `--strict`.
- `1`: Malformed CLI flags, missing file, or invalid JSON.

<!-- SYZYGY_W87_PLG_START -->
---

## Commercial Pro, Enterprise Fleet & Autonomous `x402` API

This CLI is **€0 Forever (Apache-2.0)** for local and CI/CD verification. Need continuous multi-cluster fleet automation, offline FIPS 204 ML-DSA-87 compliance certificates (`.syzygy-lic.json`), or metered AI agent APIs?

| Tier | Deployment & Capabilities | Pricing | Action |
| :--- | :--- | :--- | :--- |
| **Apache-2.0 Open-Core** | Local CLI, GitHub Actions, real ML-DSA-87, SARIF 2.1.0 / CycloneDX 1.6 CBOM | **€0 Forever** | `yarn add @syzygy-pqc/fueleu-ebdn-verify` |
| **Pro Starter (Self-Serve Card / SEPA)** | 14-day business-email trial or instant `.syzygy-lic.json` ML-DSA-87 license (`--license`) | **From €249/mo** | [Start Pro / 14d Trial](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo) |
| **Enterprise Suite (`SYZ-MARITIME-ROTTERDAM-OS`)** | Multi-cluster SLA, DORA Art. 28 exit escrow, PEPPOL BIS 3.0 PO / SEPA Instant (-1% rebate) | **Fixed-Firm Commercial** | [Commercial Deal-Room](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo) |
| **Autonomous `x402` v2 API Catalog** | Pay-per-call Base Mainnet EURC/USDC or prepaid credits (`GET /api/x402/catalog`) | **Micro-metered** | [`x402` Catalog](https://syzygy-pqc.eu/api/x402/catalog) |

- **Sovereign Portal & Security Contact:** [https://syzygy-pqc.eu](https://syzygy-pqc.eu/?dealroom=commercial) · `security@syzygy-pqc.eu` · Maintained by **Syzygy Holdings B.V.** (Netherlands · Standalone EU Entity).
<!-- SYZYGY_W87_PLG_END -->
