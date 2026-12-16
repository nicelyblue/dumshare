<p align="center">
  <img src="assets/dumshare-icon.png" alt="Dumshare icon" width="96" height="96" />
</p>

<h1 align="center">Dumshare</h1>

<p align="center">
  <strong>Split expenses without the noise.</strong><br />
  A calm, local-first expense tracker for trips, dinners, roommates, and weekends away — no accounts, no subscriptions, and no spreadsheets at the end of the trip.
</p>

---

<p align="center">
  <img src="assets/screenshots/home.png" alt="Dumshare Home screen showing group balances" width="260" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/ledger.png" alt="Dumshare Ledger screen showing itemized expense history" width="260" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/settle-up.png" alt="Dumshare Settle Up screen showing minimal transfer recommendations" width="260" />
</p>

---

### Why Dumshare?

Most expense-splitting apps make everyone create an account, verify an email, accept invites, and dodge paywalls just to split a weekend tab.

**Dumshare stays out of your way.** One person opens the app, names the share, adds the group, and logs expenses as they happen — even in airplane mode or on a spotty train. When the trip wraps up, Dumshare works out the fewest possible transfers and exports a clean summary image you can drop straight into the group chat.

---

### A weekend in Lisbon, settled in seconds

1. **Start a share** — Give it a name (*Lisbon Weekend*), pick your default currency, and add everyone involved. No sign-ups or invite links required.
2. **Log costs as you go** — Dinner paid by Alex, ferry passes paid by Maya, morning coffee paid by Sam. Split equally, dial in exact amounts, or divide by percentage — every cent is accounted for in exact integer minor units so rounding never drifts.
3. **See where everyone stands** — Open **Home** for an instant snapshot of who is owed and who owes the group, or browse **Ledger** to inspect, edit, or remove any entry.
4. **Settle up cleanly** — Switch to **Settle Up**, pick any settlement currency, and let Dumshare collapse every expense into the smallest set of transfers. Tap **Share Recommendations** to send a crisp settlement card to the group.

---

### Built for real trips

- **Local-first & persistent** — All shares, participants, custom icons, and expenses are stored directly on your device in SQLite (`expo-sqlite` on Android/iOS, `localStorage` on web). Close the app, reboot your phone, or go offline — your ledger stays intact.
- **Multi-currency aware** — Mix currencies freely inside the same trip. Balances stay clear per currency on Home and Ledger, and convert cleanly into your chosen currency when it's time to settle up.
- **Flexible splits that actually add up** — Switch smoothly between **Equal**, **Exact Amount**, and **Percentage** splits with live balance validation before saving.
- **Multiple shares, one drawer** — Keep a weekend trip, household groceries, and a team lunch neatly separated. Switch shares, rename or customize participant icons, and flip between **Light**, **Dark**, and **System** themes from the side drawer.
- **Shareable settlement cards** — Export a clean PNG summary of who pays whom without forcing anyone else to install the app.

---

<details>
<summary><strong>Develop, test, and build locally</strong></summary>

#### Prerequisites
- Node.js 20+ & npm 10+
- Expo CLI (`npx expo`)

#### Install & run
```bash
npm ci
cp .env.example .env   # set EXPO_PUBLIC_PREFILL_DUMMY_DATA=1 for demo data, or 0 for a blank start
npx expo start
```

#### Verify
```bash
npm test              # Vitest unit & persistence suite
npx tsc --noEmit      # TypeScript check
npm run test:e2e      # Expo web export + Playwright mobile Chromium E2E suite
```

#### Build Android APK
Official releases are built via EAS and published on GitHub Releases:
```bash
npx eas build -p android --profile production
```
For local device builds on Android:
```bash
npx expo prebuild --platform android
npx expo run:android --variant release
```

#### Architecture at a glance
- `app/` — Expo Router screens (`(setup)`, `(tabs)`, and transient root-stack forms like `add-expense`)
- `src/mobile/` — UI components, theme tokens, controllers, state stores, and cross-platform persistence (`expo-sqlite` native / web storage)
- `src/domain/` — Pure, deterministic balance, currency, and event-sourcing domain logic
- `src/tests/` & `e2e/` — Vitest unit tests and Playwright end-to-end tests

</details>

---

### Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) for guidelines.  
Licensed under the **GNU GPL v3.0 or later** — see [LICENSE](LICENSE).
