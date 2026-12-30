# Security Policy

HybridAgent handles real value in USDC. Please treat security reports with care.

## Reporting a vulnerability

**Do not open a public issue** for vulnerabilities — especially in
`contracts/`, `contracts-soroban/`, key handling, authentication, or wallet
signing.

Instead, use GitHub's
[private vulnerability reporting](https://github.com/steller-m/Hybrid_Agent/security/advisories/new)
so maintainers can triage and fix the issue before disclosure. Include:

- Affected component / contract address and commit or release
- Steps to reproduce or a proof of concept
- Potential impact (e.g. commission bypass, unauthorized withdrawal)
- Suggested fix, if you have one

We will acknowledge reports promptly and keep you updated on remediation.
Please allow time for a fix and coordinated disclosure before publishing details.

## Supported versions

The project is in active development on `main`; security fixes target `main`
and the currently deployed testnet contracts.

## Safe harbor

We welcome good-faith security research. Avoid mainnet/funds-at-risk testing,
denial-of-service against hosted services, and accessing other users' data.
