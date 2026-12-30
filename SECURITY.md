# Security Policy — `@syzygy-pqc/fueleu-ebdn-verify`

- **Maintainer:** Syzygy Holdings B.V. (Netherlands · Standalone EU Entity)
- **Cryptographic Verification:** Real `FIPS 204 ML-DSA-87` (`4,627` B signature, `2,592` B public key) verification via 1 audited runtime dependency (`@noble/post-quantum@^0.8.0`) over canonical `SHA-512 || SHA3-512` transcripts. Always pin `--trusted-pubkey` in production workflows to prevent self-signed attestation forgery.
- **Reporting:** Report vulnerabilities via `security@syzygy-pqc.eu` or GitHub Security Advisories (`arrowv14342492abdoul-ship-it/syzygy-fueleu-ebdn-verify`). Zero telemetry or network calls are performed by this offline verifier.
