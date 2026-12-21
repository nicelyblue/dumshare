# Changelog

All notable changes to this project are documented in this file.

## [0.2.1] - 2026-12-21

### Added

- Auto-balancing for unspecified participants when entering Exact Amount or Percentage splits, with an `Auto` indicator and one-tap `Reset`

### Fixed

- Standardized the Android app drawer / APK display name and web title to `Dumshare`

## [0.2.0] - 2026-12-16

### Added

- Local-first persistence for shares, participants, and expenses using `expo-sqlite` on native devices and `localStorage` on web
- Automated persistence unit tests and Playwright end-to-end persistence coverage

### Changed

- Overhauled UI consistency, screen hierarchy, semantic theming, and accessibility across Home, Ledger, Settle Up, Add Expense, Setup, and the Share Drawer
- Refined expense split editor layout and validation for Equal, Exact Amount, and Percentage splits
- Redesigned Dumshare logo and Android adaptive/in-app icon assets
- Refreshed README with screenshots and clearer overview

### Fixed

- Android runtime issues and mobile release flow edge cases
- Android and in-app icon asset rendering

## [0.1.0] - 2026-05-26

### Added

- Public-facing README with setup, run, test, and build guidance
- GPL-3.0-or-later license
- Security and contribution documentation
- Public `.env.example` configuration template

### Changed

- Hardened `.gitignore` for mobile build/signing artifacts and native local files

### Notes

- Initial public open-source release preparation
