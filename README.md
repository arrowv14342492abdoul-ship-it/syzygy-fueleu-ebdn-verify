# `@syzygy-pqc/fueleu-ebdn-verify`

<!-- SYZYGY_W87_BADGES_START -->
[![npm version](https://img.shields.io/npm/v/%40syzygy-pqc%2Ffueleu-ebdn-verify?color=06b6d4&label=npm)](https://www.npmjs.com/package/@syzygy-pqc/fueleu-ebdn-verify)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-10b981.svg)](./LICENSE)
[![Node.js >=22](https://img.shields.io/badge/node-%3E%3D22-3b82f6.svg)](https://nodejs.org)
[![Commercial Pro & x402](https://img.shields.io/badge/SYZYGY%20Pro%20%26%20x402-syzygy--pqc.eu-8b5cf6.svg)](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo)
<!-- SYZYGY_W87_BADGES_END -->

**Apache-2.0 (`€0 Forever`) Offline FuelEU Maritime (`Reg (EU) 2023/1805`) Coriolis e-BDN & Post-Quantum (`FIPS 204 ML-DSA-87 · 4,627 B`) Custody Verifier.**

Maintained by **Syzygy Holdings B.V.** (Netherlands · Standalone EU Entity) as part of Studio `#189` (`SYZ-MARITIME-ROTTERDAM-OS`).

## Capabilities
- Computes exact FuelEU Maritime compliance balance (`89.34 -> 18.23 gCO2e/MJ`), `€2,400/t VLSFO-eq` penalty, `1 + 0.1(n-1)` repeat-offender multiplier, `2x` RFNBO reward factor (2025–2033), and `€1.50/kWh` OPS berth penalty.
- Flags Coriolis mass-vs-volume density tampering (`+/- 3%`), enforces `2.44x` (Green Methanol) and `3.03x` (Refrigerated NH3) tank-volume ratios, and requires Rotterdam May 2026 QRA/ESD confirmation (`IDLH 300 ppm`) for ammonia transfers.
- Verifies `SHA-512 || SHA3-512` transcripts and exact `4,627`-byte `FIPS 204 ML-DSA-87` signatures with zero external npm dependencies (`Node >= 22`).

## Usage
```bash
node bin/fueleu-ebdn-verify.mjs selftest
node bin/fueleu-ebdn-verify.mjs verify ebdn.json
node --test test/fueleuEbdnVerify.test.mjs
```

<!-- SYZYGY_W87_PLG_START -->
---

## Commercial Pro, Enterprise Fleet & Autonomous `x402` API

This CLI is **€0 Forever (Apache-2.0)** for local and CI/CD verification. Need continuous multi-cluster automation, offline FIPS 204 ML-DSA-87 compliance certificates (`.syzygy-lic.json`), or pay-per-call AI agent verification?

| Tier | Deployment & Capabilities | Pricing | Action |
| :--- | :--- | :--- | :--- |
| **Apache-2.0 Open-Core** | Local CLI, GitHub Actions, SARIF / CycloneDX CBOM | **€0 Forever** | `yarn add @syzygy-pqc/fueleu-ebdn-verify` |
| **Pro Starter (Self-Serve Card / SEPA)** | 14-day business-email trial or instant `.syzygy-lic.json` ML-DSA-87 license (`--license`) | **From €249/mo** | [Start Pro / 14d Trial](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo) |
| **Enterprise Suite (`SYZ-MARITIME-ROTTERDAM-OS`)** | Multi-cluster SLA, DORA Art. 28 exit escrow, PEPPOL BIS 3.0 PO / SEPA Instant (-1% rebate) | **Fixed-Firm Commercial** | [Commercial Deal-Room](https://syzygy-pqc.eu/?dealroom=commercial&pkg=fueleu-ebdn-verify&cliff=fueleu-wbso-jan31&sku=syz-cbam-sme-starter-mo) |
| **Autonomous `x402` v2 API** | Pay-per-call Base Mainnet EURC/USDC or prepaid credits (`POST /api/x402/invoke/fueleu-ebdn-verify`) | **Micro-metered** | [`fueleu-ebdn-verify`](https://syzygy-pqc.eu/api/x402/invoke/fueleu-ebdn-verify) |

- **Offline License Verification:** Pass `--license ./org.syzygy-lic.json` (or `SYZYGY_LICENSE`) for offline FIPS 204 ML-DSA-87 attestation badges in CI logs.
- **Sovereign Portal & Security Contact:** [https://syzygy-pqc.eu](https://syzygy-pqc.eu/?dealroom=commercial) · `security@syzygy-pqc.eu` · Maintained by **Syzygy Holdings B.V.** (Netherlands · Standalone EU Entity).
<!-- SYZYGY_W87_PLG_END -->
