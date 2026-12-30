# Artha — Technical Interview Guide

## 1. The 60-second introduction

> Artha is an offline-first Android personal finance management application. It lets users record everyday expenses quickly, set monthly budgets, track multiple wallets and protected emergency savings, and estimate what they can spend each day. I designed the product around a quick expense workflow and a consistent financial ledger. The first beta uses Java and Android WebView, with a locally bundled HTML/CSS/JavaScript interface and a JavaScript financial engine. The native Java layer handles app-private persistence, device credential authentication, document export, sharing and a home-screen widget. Money uses integer minor units to avoid common floating-point issues. I verified ledger behavior with Node assertions and mobile UI flows using Playwright with a mocked native bridge. The next architectural step is a migration to Kotlin, Compose and Room for native UX and scalable persistence.

This first implementation was AI-assisted. In an interview distinguish what you designed, reviewed, tested or subsequently implemented yourself; do not claim you wrote every line without help.

## 2. Problem and requirements

The goal was more than tracking spending after it happens. Users should be able to:
- Log expenses quickly and see what is safe to spend today.
- Set monthly category limits; exclude emergency savings from spendable cash.
- Track income, accounts, investments, loans and goals without double counting.
- Export records and use the app without an account or internet.

Non-functional requirements: offline availability, simple interaction, accurate arithmetic, local persistence, data portability and recoverable writes.

## 3. Current architecture

Artha is a **single Android application with a hybrid UI**, not a full-stack or microservices system. It has no backend, remote API or database server. The layers communicate in-process via a WebView bridge.

~~~text
Android Activity
  └─ WebView (file:///android_asset/index.html)
       ├─ index.html : shell and navigation
       ├─ style.css  : layout, theme and components
       ├─ app.js     : forms, rendering, state and events
       └─ ledger.js  : pure financial calculations, data validation
           ↕ JavaScript interface
       MainActivity.Bridge
          ├─ AtomicFile → app-private artha.json
          ├─ SharedPreferences → lock/widget settings
          ├─ BudgetWidget → Android RemoteViews
          ├─ ExportFiles → ShareProvider → Android share sheet
          └─ KeyguardManager / ACTION_OPEN_DOCUMENT
~~~

### Why Java and WebView?

Java accesses Android OS components. Bundling a local web UI made the beta compact and dependency-free at runtime, with a simple SDK-only build.

Tradeoffs: WebView is not a native Compose widget tree; bridge security, accessibility, keyboard behavior and Android lifecycle testing need careful attention. The business logic is written in JavaScript. The current app is neither MVVM nor Room/Hilt-based.

## 4. Explain the source file by file

| File | Responsibility | Interview concept |
|---|---|---|
| AndroidManifest.xml | Declares app identity, Activity, private share provider, widget receiver and shortcut metadata. No internet permission; auto backup disabled. | Components, permissions, sandbox |
| MainActivity.java | Sets up WebView, loads assets, handles launch actions, screen-lock credentials and file selection. | Lifecycle, intents, WebView |
| MainActivity.Bridge | Exposes load, save, sharing, restore and lock operations using @JavascriptInterface. | Interoperability, API boundaries |
| ledger.js | Data initialization/validation, amount parsing, balances, budgets, allowance, investments, debts and net worth. | Pure domain functions, schema |
| app.js | UI rendering, state, form input, transaction edit/delete/undo, exports and navigation. | Presentation and domain separation |
| index.html / style.css | Interface shell, responsive layout, mobile controls, theme. | Presentation |
| BudgetWidget.java | Reads saved state, recomputes allowance using Java, updates RemoteViews, attaches PendingIntent for quick expense. | AppWidgetProvider, PendingIntent |
| ExportFiles.java | Creates local PDF/XLSX, writes CSV/JSON and invokes native sharing. | Document formats, file I/O |
| ShareProvider.java | Allows read-only access to approved export files via content URI and permission grants. | ContentProvider |
| res/xml/shortcuts.xml | Declares launcher actions dispatched by Activity to the UI. | Shortcut entry points |
| tests/ledger.test.js | Tests actual domain functions using synthetic data. | Unit testing |
| tests/ui.test.js | Opens assets in a mobile browser with native methods mocked. | Integration testing, test doubles |

## 5. Trace one expense end-to-end

Suppose a demo user spends ₹60 on coffee.

1. Tap **Add expense** and enter amount, category, wallet and optional note.
2. The amount parser accepts a decimal with up to two fractional digits. The form rejects zero.
3. The UI creates a transaction with an ID, kind, integer amount, date and wallet/category references.
4. A candidate copy of state is validated using the ledger schema (versions, IDs, types, amounts, references).
5. JS passes JSON and the displayed allowance to ArthaNative.save().
6. Java parses the JSON, calls AtomicFile.startWrite(), writes bytes, then finishWrite(); failWrite() handles write failure.
7. The bridge returns success/failure. UI commits its candidate state only after success, recalculates totals and displays confirmation with Undo.
8. Android refreshes the home-screen widget on the UI thread.

Why persist before showing success? Otherwise failed disk writes could leave users believing unsaved transactions were recorded.

## 6. Data model and money precision

A simplified synthetic transaction:

~~~json
{
  "id": "sample-transaction",
  "kind": "expense",
  "amount": 6000,
  "date": "2027-04-10",
  "wallet": "cash",
  "category": "Food",
  "note": "Coffee",
  "target": "",
  "ref": "",
  "created": 1807358400000
}
~~~

6000 minor units means ₹60. Wallets store opening balance and reserved status; budgets store month, category and limit; holdings store capital, asset type and market value; debts store liability/receivable; goals store target and progress.

The wallet balance is derived from opening balance and transaction records, rather than independently mutating duplicate totals. Transfers have a source and destination in one record, so they reduce one wallet and increase another by the same amount.

### Why integer minor units?

Binary floating point cannot represent many decimal fractions exactly. JS may calculate 0.1 + 0.2 as 0.30000000000000004. Integer minor units add 10 + 20 = 30 exactly. The code checks safe integers and bounds each amount. Aggregate overflow still needs testing at scale; larger systems may choose BigInt or database fixed-precision numeric types.

## 7. Dynamic spending allowance

Let planned = total monthly category budgets; budgetSpent = expenses in configured categories; todaySpent = today's applicable expenses; days = remaining days including today; available = nonnegative spendable cash.

~~~text
remaining = planned - budgetSpent
dailyLimit = floor(max(0, remaining + todaySpent) / days) - todaySpent
allowance = min(available, max(0, dailyLimit))
~~~

Adding today's spending back reconstructs the budget remaining at the start of today. Subtracting that spending after division ensures each new expense reduces today's allowance. Unbudgeted expenses do not count toward budgeted-category totals, but reduce available cash. With no budget, the app estimates allowance from cash and today's expense total.

Synthetic example: April 1, ₹8,000 budget / 30 days = ₹266.66. A ₹45 food expense leaves ₹221.66 of today's allowance, assuming sufficient available cash. This is a budgeting estimate, not financial advice or a guarantee.

## 8. Emergency savings, debt, investments and net worth

- **Reserved wallet:** a transfer to emergency savings reduces spendable cash but does not reduce total assets or count as an expense.
- **Debt:** borrowing increases cash and liability; repayment reduces cash and liability. Lending creates a receivable; recovery reduces it. An existing outstanding amount is tracked separately from new wallet transactions.
- **Investment:** buying reduces a wallet and increases recorded purchase cost. Current market value is manually entered. Sale proceeds go back to the wallet; dividends count as income.
- **Overall gain/loss:** market value + cumulative sale proceeds − recorded capital. It is not tax-lot accounting, separate realized/unrealized returns, annualized returns or XIRR.
- **Net worth:** all wallets + holding values + outstanding receivables − liabilities. Goals are progress trackers, not separately counted assets.

## 9. Persistence, limitations and complexity

### Why JSON with AtomicFile?

It is dependency-free and portable. Android AtomicFile is a recoverable single-file write helper, not a database, encryption mechanism or interprocess concurrency solution. The UI saves a complete candidate snapshot and only commits state after successful persistence.

- Wallet / expense calculation scans transaction records: approximately O(n).
- Net worth and portfolio calculations run multiple scans across wallets, investments and debts.
- Serialization/write cost grows linearly with stored records.
- Large histories, indexes, transactions and query-heavy analytics motivate a Room/SQLite migration. The widget currently duplicates the allowance calculation in Java; a future common Kotlin domain layer could eliminate drift.

If writing fails, the bridge returns false and the old UI state is retained. A corrupt saved state needs backup recovery; production requires stronger error handling, concurrency protection and automated recovery tests.

## 10. Security: describe actual guarantees

- The app has no internet permission. WebView loads bundled assets and blocks non-bundled navigation/resources. Do not load remote/untrusted scripts into the bridge-enabled WebView.
- AtomicFile uses app-private storage. It does not encrypt the financial JSON individually.
- Device credential authentication is optional at app launch through KeyguardManager. It does not guarantee biometric verification or re-lock after every background event.
- ShareProvider is not publicly exported. It exposes read-only export files with specific names and content URIs, and Android grants the receiving app temporary access.
- JSON backups are unencrypted. Report redaction can hide names and notes but amounts remain.
- APK signing identifies the signing certificate. An in-place update needs the same certificate; never commit private signing keys or passwords.

Future security: reviewed encryption APIs, authenticated encrypted backups, lifecycle-aware locks, validated bridge boundaries and native security tests.

## 11. Export flow

1. User selects report format, period and optional redaction.
2. JS prepares report/backup payload.
3. The native bridge sends format, payload and label to ExportFiles.
4. CSV and JSON are text. PDF uses Android PdfDocument; XLSX is a ZIP archive containing workbook/worksheet XML parts.
5. Output is cached privately, then exposed through ShareProvider and a content URI.
6. The Android chooser lets the user select an installed receiving app.

This is file sharing, not cloud account sync or collaboration.

## 12. Build and APK signing

Gradle orchestrates Android build tasks. AGP provides Android compilation, resource processing and packaging tasks. Java 17 is the native language target. The original beta was generated using the independent Android SDK script:

1. **AAPT2:** compile/link resources and manifest and include assets.
2. **javac:** compile Java into JVM class files against Android SDK.
3. **D8:** transform JVM class files into DEX bytecode.
4. **Package and zipalign:** include DEX in APK, align the archive.
5. **apksigner:** sign and verify APK.

A debug APK from Android Studio typically uses a debug certificate; it cannot update an installed beta signed using another certificate.

## 13. Testing

**Node.js ledger tests:** integer amount parsing, date/schema validation, budget and daily allowance, transfers, reserves, debt repayment, investment purchase, net worth and backup round trip.

**Playwright UI tests:** bundled assets on a synthetic 390 × 844 mobile viewport with mocked ArthaNative. Exercises income, expense, transfer, budget, holding, report payloads, redaction, edit and delete.

Both pass during preparation of public source. The original APK was compiled and signature-verified. The mocked tests are not Android instrumentation tests; actual keyboard behavior, exported files in receiving apps, credential prompts, restore, widget refresh and activity lifecycle need device/emulator validation.

## 14. Common interview questions

| Question | Suggested answer |
|---|---|
| Why offline-first? | Expense logging stays available without connectivity; on-device storage reduces account and server dependencies. |
| Is WebView a backend? | No. It renders local HTML/JS in the app; Java bridge calls execute in-process. |
| Why not Room initially? | A versioned JSON snapshot is simple for a small beta. Room provides transactions, indexed queries and migrations as history grows. |
| Why derive balances? | A transaction ledger avoids duplicating mutable totals that can drift after edits, deletions and transfers. |
| What does AtomicFile guarantee? | It helps recover from incomplete single-file writes; it is not a SQL transaction manager or encryption API. |
| Why integer paise? | Avoid binary decimal representation errors in common currency calculations. |
| How is emergency money treated? | It is in a reserved wallet. Spendable cash excludes it, net worth includes it. |
| How is daily allowance computed? | Remaining budget at beginning of day over remaining days, less today's applicable spending; capped by available cash. |
| How are XLSX/PDF files made? | XLSX uses ZIP/OpenXML elements; PDF uses Android PdfDocument. |
| How are files shared? | A read-only content provider supplies content URIs and temporary read grants via Android's chooser. |
| How would you handle larger datasets? | Room entities, indexed queries, repository operations, transactions and migrations. |
| Is your data encrypted? | Not individually encrypted. It's app-private JSON; encrypted local persistence and exports are future work. |
| Is this MVVM? | No. It's a hybrid Android host, JS state/rendering and domain functions. MVVM is a roadmap migration. |
| How did you use AI? | The first implementation was AI-assisted. I designed the product requirements and am reviewing, testing and improving the code so I can explain and debug it independently. |

## 15. Future system design

~~~text
Jetpack Compose screen
    ↕ events / immutable UI state
ViewModel + StateFlow
    ↕ domain use cases
Repository
    ↕
Room DAO / SQLite (offline source of truth)
    ↕ optional background sync
Authenticated Spring Boot API
    ↕
PostgreSQL
~~~

Migration plan: decode supported JSON versions, validate and import into Room transactionally, audit totals, preserve backups until success, share one domain implementation between UI and widget, add automated regressions. Future sync should use TLS, account-scoped authorization, idempotent writes, conflict resolution, explicit consent and retention controls. Logging an expense should never require connectivity.

## 16. Practice before an interview

1. Run the app in Android Studio, log a demo expense, edit/delete it and confirm wallet and allowance changes.
2. Explain the ledger's paise(), balance(), daily() and net() functions without looking at the code.
3. Trace save from the UI to Java and back.
4. Demonstrate a transfer, an export and a backup restore on a device using synthetic records.
5. Make one improvement yourself, test it and create a genuine commit.

A strong portfolio story is not merely that the project exists. It is demonstrating that you understand its decisions, can debug it and can extend it responsibly.
