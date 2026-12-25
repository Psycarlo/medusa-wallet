# Change Log

All notable changes to this project will be documented in this file.

## v1.0.0

### Added

- Swaps between Lightning and on-chain that run on the phone with Bark, with the backup phrase in settings;
- Reminder to swap when the balance goes over a limit;
- Floating navigation with a separate button to scan;
- Animated splash screen;
- Full payment history with search and filters by direction, wallet and date;
- Contacts;
- Share for addresses and invoices;
- Hide the balance by tapping it;
- Pay from links of other apps (`lightning:` and `lnurlp:`), and from pasted or scanned text with any of them;
- Max button that leaves enough for the fees, and a review with the fee before paying;
- Comments that come with payments to the Lightning address;
- Payments that take long are shown as pending until they are settled;
- Payments that failed stay in the history, and are told when the screen was already closed;
- Message or link that the recipient sends back with a payment;
- Way out for a forgotten PIN;
- Torch in the scanner;
- The app starts in the language and currency of the phone.

### Changed

- New design for every screen, with the same colors and font;
- Payments that arrive or leave are shown with the light of the jellyfish;
- New transitions between screens and steps;
- Vibrations use the effects of each phone and follow its settings;
- Token, wallet keys and settings are encrypted on the phone. The session, PIN and settings of v0.3.0 are kept;
- Numbers and dates follow the language of the app;
- Only strong biometrics can unlock the app;
- Signing out asks first;
- Fiat values also work for the main currencies when the price API is down;
- Changing the server checks that it is an LNbits server;
- Upgrade to Expo SDK 58.

### Fixed

- Screens that could be opened from a link while the app was locked;
- Home was loaded again every time a screen was closed;
- Payment updates that stopped after losing the connection;
- Access token kept in the cookies of the phone;
- Errors that were not shown when creating or renaming a wallet, or creating an invoice;
- Amounts copied with the separators of the phone;
- Camera without a way out when the permission was denied;
- Camera overlay out of place on some screens;
- Random Lightning addresses with invalid or offensive words;
- Colors of the wallets lost after signing out;
- English texts in the Portuguese version.

### Removed

- Buy;
- Auto swaps, replaced by the reminder;
- The old swaps, which needed an extension on the server.

## v0.3.0

### Added

- New feature: swaps and auto swaps;
- Button to download and dismiss on the latest version toast;
- Internationalization strings for wallet settings page.

### Fixed

- Match title styles on all pages;
- Text nowrap on MActionButton.

## v0.2.0

### Added

- Allow change `lnbits` url;
- Toggle password visibility on `password` input fields;
- Max length for wallet name and field hint;
- Truncate wallet name in wallet card;
- Add issues link in settings page;
- Setting on show or not show percentage gain on low values;
- Verify and notify if there is a new version/release.

### Changed

- Remove space automatically added after clicking autocomplete on `identifier`, `email` and `username` input fields.

### Fixed

- Bug on decoding `description` tag in `bolt11` invoice;
- Bug allowing users to access the app without entering the PIN or biometric authentication when active;
- Accept camera permissions takes user to main screen instead of camera;
- Bug deleting wallet.
