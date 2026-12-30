# Contributing to HybridAgent

Thanks for your interest in HybridAgent! We're building an open-source,
multi-chain escrow marketplace that guarantees agents their agreed commission
when a property or vehicle sale settles in USDC. Contributions of all sizes are
welcome — bug fixes, tests, docs, translations, UI polish, and smart-contract
review.

## Code of conduct

By participating you agree to our [Code of Conduct](CODE_OF_CONDUCT.md). Be
respectful, constructive, and assume good intent.

## Finding something to work on

- Issues tagged [`good first issue`](https://github.com/steller-m/Hybrid_Agent/labels/good%20first%20issue)
  and [`help wanted`](https://github.com/steller-m/Hybrid_Agent/labels/help%20wanted)
  are the best starting points.
- Comment on the issue before starting so we can avoid duplicate work.
- For security vulnerabilities, **do not open a public issue** — follow
  [SECURITY.md](.github/SECURITY.md) instead.

## Development setup

The repository is a monorepo; each subproject manages its own dependencies and
`.env` file (copy `.env.example` to `.env` where one exists).

```bash
# EVM smart contracts (Hardhat, Solidity 0.8.24)
cd contracts && npm ci && npm test

# Stellar / Soroban contracts (Rust, Soroban SDK)
cd contracts-soroban && cargo test

# Backend (Express + Filebase document store)
cd backend && npm ci && npm test

# Web app (Next.js 15)
cd frontend && npm ci && npm run build

# Mobile app (Expo / React Native)
cd mobile && npm ci && npm start
```

Node.js **>= 18** and Rust (toolchain pinned in
`contracts-soroban/rust-toolchain.toml`) are required. CI runs the contract,
backend, Soroban, and frontend checks on every pull request via
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Conventions

- **Settlement currency:** USDC only (6 decimals in base units on EVM).
  Commission and platform fees are in basis points (`100 = 1%`).
- **Solidity:** OpenZeppelin primitives (`SafeERC20`, `Ownable`,
  `ReentrancyGuard`) and events for everything the indexers consume.
- **Backend:** parameterized queries / namespaced document keys, write paths on
  chain and reads off chain, validation with Joi, errors via `ApiError`.
- **Frontend:** Next.js App Router (`.jsx`), Tailwind v4 with light/dark mode,
  Atoms/Molecules component split.
- **Mobile:** Expo / React Native; check the versioned Expo docs in
  `mobile/AGENTS.md` before editing native code.
- Architecture notes live in `CLAUDE.md` and `README.md`.

## Pull request process

1. Fork the repository and create a branch from `main`.
2. Make a focused change and add or update tests for it.
3. Run the relevant checks locally (see above) and make sure CI passes.
4. Fill out the PR template: describe **what** changed, **why**, and how you
   verified it. Link the issue (`Closes #123`).
5. `main` is protected: a PR needs at least one approving review and passing
   CI checks before merge. Maintainer review is usually quick — please be
   patient and responsive to feedback.

Keep commits focused with plain, descriptive messages (no
`Co-Authored-By` trailers).

## Getting help

Open an issue with the [`question`](https://github.com/steller-m/Hybrid_Agent/labels/question)
label or comment on an issue with what you're working on. We're happy to pair on
contract security reviews, Stellar/Soroban tooling, and onboarding.
