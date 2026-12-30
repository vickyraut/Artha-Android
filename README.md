<div align="center">
  <h1>Artha — Personal Finance Manager</h1>
  <p><strong>Track every rupee. Plan every month. Build financial clarity.</strong></p>
  <p>
    <img alt="Android" src="https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white">
    <img alt="Java" src="https://img.shields.io/badge/Java-17-007396?logo=openjdk&logoColor=white">
    <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES2020-F7DF1E?logo=javascript&logoColor=black">
    <img alt="Offline first" src="https://img.shields.io/badge/Architecture-Offline%20first-276B48">
    <img alt="Status" src="https://img.shields.io/badge/Release-v1.0%20beta-orange">
  </p>
</div>

## Overview

**Artha** is an offline-first Android personal finance manager for students, salaried professionals and anyone who wants to manage day-to-day spending.

Most expense trackers tell you what you have already spent. Artha also estimates **what you can safely spend today** within your configured budgets, while keeping emergency savings separate from spendable cash.

The current beta packages a native Java Android application with a locally bundled HTML, CSS and JavaScript interface. It requires no sign-in, backend service, advertising SDK or internet permission. The source is an AI-assisted prototype intended for hands-on learning, testing and continued development.

## Screenshots

<div align="center">
  <img src="docs/screenshots/home.png" alt="Home dashboard" width="230">
  <img src="docs/screenshots/quick-expense.png" alt="Quick expense entry sheet" width="230">
  <img src="docs/screenshots/wealth.png" alt="Investment portfolio and net worth" width="230">
  <img src="docs/screenshots/reports.png" alt="Spending analytics" width="230">
</div>

*Screenshots were captured from the bundled interface at a mobile viewport using synthetic data and a mocked Android bridge. They are not screenshots from an installed device.*

## Features

| Module | Capabilities |
|---|---|
| Quick expenses | Add from Home, auto-date, wallet/category defaults, quick amounts, notes, edit, delete and undo |
| Budgeting | Monthly/category budgets, previous-month budget copying, dynamic daily spending allowance |
| Wallets | Cash, bank/UPI, custom wallets, protected emergency fund, internal transfers |
| Investments | Asset classes, platform details, manual values, buy/sell/dividend transactions, asset allocation and aggregate gain/loss |
| Debt & goals | Borrowed/lent balances, repayments, due dates, manually tracked savings goals |
| Analytics | Monthly income and spending, category breakdown, six-month trend, transaction search and filters |
| Net worth | Cash and bank balances plus investments and receivables less debts; transfers do not inflate net worth |
| Data portability | PDF reports, XLSX workbook, CSV transactions, JSON backup/restore, Android sharing |
| Android integration | Allowance widget, launcher shortcuts, optional device credential lock, light/dark/system themes |

## Technology stack

| Layer | Technology | Purpose |
|---|---|---|
| Platform | Android SDK | Activity lifecycle, widget, shortcuts, sharing, file access |
| Native code | Java 17 | Android host, JavaScript interface, persistence and OS integration |
| Application UI | HTML5, CSS3, JavaScript | Responsive interface, themes, forms and reports |
| UI host | Android WebView | Loads locally bundled assets without network access |
| Business logic | Plain JavaScript | Integer-based financial calculations and schema validation |
| Persistence | JSON + Android AtomicFile | Versioned, app-private local storage |
| Settings | SharedPreferences | Device lock and widget preferences |
| Build | Gradle 8.10.2, Android Gradle Plugin 8.7.3 | Android Studio build and packaging |
| Direct build | JDK + Android SDK Build Tools 35.0.0 | AAPT2, javac, D8, zipalign and apksigner |
| Testing | Node.js assertions, Playwright | Financial rules and mocked browser integration |

**Minimum Android:** API 26 (Android 8.0). **Compile SDK:** 35. **Target SDK:** 34. No third-party runtime library is required. Kotlin, Compose, Room, Spring Boot and cloud sync are planned directions, not current dependencies.

## Architecture

~~~mermaid
flowchart TD
    User[User] --> UI[Local HTML / CSS / JS interface]
    UI --> Ledger[ledger.js - calculations and validation]
    UI <-->|JavaScript interface| Bridge[MainActivity.Bridge - Java]
    Bridge <--> Store[AtomicFile - private JSON state]
    Bridge --> Widget[BudgetWidget]
    Bridge --> Export[ExportFiles]
    Export --> Provider[ShareProvider - read-only content URI]
    Provider --> Share[Android share sheet / receiving app]
    Bridge --> System[Android device credential / file picker]
~~~

### Data flow: recording an expense

1. Open the quick expense sheet and enter an amount, category and wallet.
2. **app.js** validates the form and creates a transaction.
3. **ledger.js** parses currency into integer minor units, validates the data model and calculates updated balances and allowance.
4. The JavaScript bridge passes updated JSON state to **MainActivity.Bridge.save()**.
5. **AtomicFile** writes the state to app-private storage, completing or rolling back the write.
6. The UI re-renders from saved state; native code refreshes the budget widget.

### Financial model

Money is represented as integer minor units rather than binary floating-point rupee values. ₹59.90 is stored as 5990 paise.

- **Wallet balance** = opening balance + incoming transactions − outgoing transactions.
- **Spendable cash** = total of unreserved wallets.
- **Budget spending** = expenses in configured categories for the selected month.
- **Daily allowance** = remaining budget at the beginning of today divided by the remaining calendar days (including today), less today's applicable spending, floored to a minor unit and capped at available cash. Without a budget, the estimate derives from spendable cash.
- **Net worth** = all wallet balances + investment values + receivables − liabilities.

Internal transfers change source and destination wallets by equal amounts. Moving money to a reserved wallet reduces spendable cash without reducing net worth.

## Project structure

~~~text
Artha/
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/
│       │   ├── index.html      # app shell
│       │   ├── style.css       # responsive UI and themes
│       │   ├── app.js          # screens, forms, state
│       │   └── ledger.js       # financial rules and validation
│       ├── java/com/artha/finance/
│       │   ├── MainActivity.java   # WebView, bridge, storage, lock
│       │   ├── ExportFiles.java    # document generation
│       │   ├── ShareProvider.java  # scoped, read-only sharing
│       │   └── BudgetWidget.java   # Android home-screen widget
│       └── res/                    # shortcut, widget and resources
├── tests/
│   ├── ledger.test.js             # domain assertions
│   ├── ui.test.js                 # browser integration flow
│   └── capture-demo.js            # synthetic screenshots
├── docs/
│   ├── INTERVIEW_GUIDE.md
│   └── screenshots/
├── gradle/wrapper/
├── build-apk.sh
├── publish.ps1
├── gradlew / gradlew.bat
└── README.md
~~~

## Getting started

1. Clone or download the repository and open the project root in Android Studio.
2. Use JDK 17 or 21, Android SDK Platform 35 and Build Tools 35.0.0.
3. Let Gradle sync with the included wrapper; the build needs normal access to Google Maven and Maven Central.
4. Select a device or emulator and run the app module.

### Build a debug APK

**Windows PowerShell**

~~~powershell
.\gradlew.bat assembleDebug
~~~

**Linux/macOS**

~~~bash
./gradlew assembleDebug
~~~

Output: **app/build/outputs/apk/debug/app-debug.apk**.

An optional Linux SDK-only build is available through build-apk.sh with ANDROID_HOME and JAVA_HOME set. This is the build path used for the original signed beta. The script supports a local signing key; keep the key and its password outside Git.

### First use

The ledger starts with no transactions, and default Cash, Bank/UPI and Emergency fund wallets. Add income or an opening balance, set monthly category budgets, and log an expense. Back up data before replacing an installation signed with a different key.

## Testing

~~~bash
# Domain tests, no dependencies
node tests/ledger.test.js

# Browser UI tests and demo screenshot generation
npm install --no-save playwright
npx playwright install chromium
node tests/ui.test.js
node tests/capture-demo.js
~~~

Set CHROMIUM_PATH to use an existing Chromium executable. Tests cover financial arithmetic, daily allowance, transfers, debt, net worth, backup validation, expense entry and edits/deletes, budgeting, investments, report payloads and redaction.

**Verified:** ledger and mocked mobile-browser tests passed while preparing this source. The original beta APK was manually compiled, aligned and signature-verified. Device/emulator tests of native sharing, lock, widget, file-picker restore and keyboard behavior are still required. Browser tests mock the native bridge; they do not validate Android-specific behavior.

## Privacy and security

- The APK does not declare internet permission; the host blocks non-bundled resource requests and navigation.
- The JavaScript interface exposes app-specific native functionality. Do not load untrusted remote HTML into the WebView.
- Financial records reside in app-private storage using AtomicFile. Android sandbox isolation is not individual JSON encryption.
- Android automatic app backup is disabled; explicit JSON backup/restore is supported.
- Optional device credential authentication protects app launch, not every resume event.
- Exports use a read-only content provider and URI access grants. JSON backups are **unencrypted**; redacted reports still disclose amounts.
- No real financial records, signing keys, passwords or exported backup files belong in Git.

## Roadmap

| Phase | Planned improvements |
|---|---|
| **v1.1 — Reliability** | Android instrumentation tests, accessibility review, faster expense input, backup validation, stronger error handling and signed build workflow |
| **v1.2 — Smart budgeting** | Recurring expenses and income, budget alerts, SIP and repayment reminders |
| **v2.0 — Native Android** | Kotlin, Jetpack Compose, MVVM, Room/SQLite, repository pattern, Coroutines/Flow, DataStore and dependency injection; migrate existing JSON |
| **v2.1 — Security** | Encrypted local persistence/backups with reviewed platform APIs, stronger lifecycle-based locking, biometric support |
| **v3.0 — Optional connectivity** | Opt-in sync using Spring Boot, PostgreSQL and authenticated APIs; conflict resolution, live investment prices, optional transaction imports with consent |
| **v3.1 — Intelligence** | Receipt scanning, on-device categorization suggestions and privacy-preserving spending insights |

These are planned capabilities, not shipped features or promised dates. Offline expense logging remains a priority.

## Current limitations

- Market values and savings-goal progress are manually maintained. Gain/loss is aggregate mark-to-market gain including sale proceeds, not tax-lot accounting, realized/unrealized breakdown, CAGR or XIRR.
- Currency selection changes the label only; there is no currency conversion.
- One JSON snapshot requires whole-document reads and writes. Large histories need a database and indexed queries.
- No cloud sync, automatic SMS reading, live market values, recurring automation or encrypted export yet.
- Daily allowance is a budgeting estimate, not a guarantee or investment recommendation.

## Interview walkthrough

See [the technical interview guide](docs/INTERVIEW_GUIDE.md) for a step-by-step explanation of the source, implementation decisions, code flows, limitations, future system design and common interview questions.

## Project status

**v1.0.0-beta.** An AI-assisted learning-oriented Android project. Review and test it before relying on it as your only financial record. No open-source license has been selected; public visibility alone does not grant permission to reuse or redistribute the source.
