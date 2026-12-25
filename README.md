# `@syzygy-pqc/fueleu-ebdn-verify`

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
