# Jain Certificate Scanner

A React Native Expo app for importing student certificate records, scanning identifiers, and tracking receipt status offline.

---

## 📱 Features

- **Excel Import** — Load `.xlsx` student data from device storage
- **Barcode Scanner** — Scan Code128, QR, EAN13 using device camera
- **Auto Match** — Finds students by Enrolment No or SIDH Registration ID
- **Auto Update** — Marks students as "Received" with date and time
- **Duplicate Protection** — Warns if a certificate is scanned twice
- **Dashboard** — View totals: imported, scanned, pending, duplicates
- **Export Excel** — Export updated file with Remark + Received Date columns
- **Offline First** — No internet required
- **Haptic Feedback** — Vibration on scan events
- **Persistent SQLite** — Student, scan, import, and audit data survives app restarts
- **Exact Matching** — User ID, enrolment number, then SIDH ID; ambiguous matches are rejected
- **Undo and Scan History** — Successful scans can be safely undone; history is paginated
- **Privacy** — Aadhaar is reduced to its last four digits; mobile and email are masked in details

---

## 📁 Project Structure

```
JainCertScanner/
├── App.js                          # Root app entry
├── app.json                        # Expo config
├── package.json
├── babel.config.js
├── assets/
│   ├── icon.png
│   ├── adaptive-icon.png
│   └── splash.png
└── src/
    ├── context/
    │   └── AppContext.js           # UI state and SQLite-backed actions
    ├── database/                   # Schema, migrations, repositories
    ├── screens/
    │   ├── HomeScreen.js           # Landing screen with stats
    │   ├── ImportExcelScreen.js    # Excel file importer
    │   ├── ScannerScreen.js        # Camera barcode scanner
    │   ├── DashboardScreen.js      # Statistics & records list
    │   └── StudentResultScreen.js  # Student detail viewer
    └── utils/
        ├── theme.js                # Colors, shadows, radius
        └── excelHelper.js          # Excel read/write utilities
```

---

## ⚙️ Prerequisites

Make sure you have these installed on your **development machine**:

1. **Node.js** (20.19 or later) — https://nodejs.org
2. An Android device or emulator with the project's development build installed
3. An authenticated EAS account for cloud development/production builds

---

## 🚀 Installation & Setup

### Step 1 — Install Node.js
Download and install from https://nodejs.org/en/download

### Step 2 — Install EAS CLI
```bash
npm install -g eas-cli
```

### Step 3 — Clone / Create Project
```bash
# Navigate to where you want the project
cd ~/Desktop

# If you have the project folder already, cd into it:
cd JainCertScanner
```

### Step 4 — Install Dependencies
```bash
npm install
```

This installs the Expo SDK 54 dependencies listed in `package.json`, including:
- `expo-camera` ~17 (for `CameraView` and barcode scanning)
- `expo-document-picker` ~14 (for Excel file selection)
- `expo-file-system` ~19 (for reading and writing files)
- `expo-sqlite` ~16 (for local persistence)
- `expo-sharing` ~14 (for exporting Excel)
- `expo-haptics` ~15 (for vibration feedback)
- `react-native-paper` ^5 (UI components)
- `@react-navigation/native` + `stack` + `bottom-tabs`
- `xlsx` ^0.18.5 (SheetJS for Excel processing)
- `@expo/vector-icons` (MaterialCommunityIcons)

### Step 5 — Start the Development Server
```bash
npx expo start
```

### Step 6 — Build and open on Android
This app enables SQLCipher for its database, so it requires a native development build and does not run in Expo Go.
Create a development build with `eas build --platform android --profile development`, install it, then run `npm start` and open the development client.

---

## 📊 Excel File Format

Your Excel file should have these columns (column names are flexible — the app auto-detects common variations):

| Column Name | Required | Notes |
|---|---|---|
| Student Name | Yes | Full name of the student |
| Enrolment No | Yes | Used for barcode matching |
| students course name | Yes | Programme/course |
| Name of the Institutional Client | Yes | Company or institution |
| SIDH Ragistration ID | Yes | Secondary barcode match |
| Result | Yes | Pass/Fail/etc |
| Mobile Number | Optional | Contact info |
| Email | Optional | Contact info |
| Remark | Auto-added | Set to "Received" on scan |
| Received Date | Auto-added | Date of scan |
| Received Time | Auto-added | Time of scan |

> **Note:** Rows need at least one User ID, enrolment number, or SIDH ID. `Remark`, `Received Date`, and `Received Time` are managed by the app. Full Aadhaar numbers and student account passwords are not retained.

---

## 📷 How to Use

### Importing Student Data
1. Tap **Import Excel** from the Home screen
2. Tap **Choose Excel File**
3. Navigate to your `.xlsx` file and select it
4. The app will parse and load all student records

### Scanning Certificates
1. Tap **Scan Barcode** from the Home screen
2. Grant camera permission when prompted
3. Align the barcode within the scanning frame
4. The app will:
   - ✅ **Green toast** — Student found and marked as Received
   - 🔴 **Red toast** — Certificate already scanned (duplicate)
   - 🟡 **Yellow toast** — Barcode not found in data

### Exporting Updated Data
1. Go to **Dashboard** or **Import Excel** screen
2. Tap **Export Updated Excel**
3. Share or save the file with updated Remark, Date, Time columns

---

## 🎨 UI Screens

| Screen | Description |
|---|---|
| **Home** | Stats overview + quick navigation |
| **Import Excel** | File picker + column format guide |
| **Scanner** | Full-screen camera with scan overlay |
| **Dashboard** | Stats grid + filterable student list |
| **Student Records** | Searchable student detail viewer |

---

## 🐛 Troubleshooting

### Camera not working
- Make sure you granted camera permission
- Close and reopen Expo Go
- Check `app.json` has camera permission configured

### Excel file not loading
- Ensure file is `.xlsx` (not `.xls` or `.csv`)
- Column names must be present (headers in row 1)
- Try saving the file again from Excel/Google Sheets

### "Module not found" errors
```bash
rm -rf node_modules
npm install
npx expo start --clear
```

### Expo Go version mismatch
Make sure your Expo Go app version supports SDK 54. Update Expo Go from the Play Store.

---

## 📦 Key Packages

| Package | Version | Purpose |
|---|---|---|
| expo-camera | ~17.0.0 | CameraView + barcode scanning |
| expo-document-picker | ~14.0.0 | File selection from storage |
| expo-file-system | ~19.0.0 | Reading and writing files |
| expo-sqlite | ~16.0.0 | Persistent local database |
| expo-sharing | ~14.0.0 | Sharing exported Excel |
| expo-haptics | ~15.0.0 | Vibration feedback |
| xlsx (SheetJS) | ^0.18.5 | Excel parsing and generation |
| react-native-paper | ^5.12.3 | Material UI components |
| @react-navigation/stack | ^6.4.1 | Screen navigation |

---

## 👨‍💻 Tech Stack

- **React Native** with **Expo SDK 54**
- **JavaScript** (ES6+, functional components, hooks)
- **SQLite** for durable student and scan records; Context keeps a 100-record display window
- **SheetJS** for Excel processing
- **expo-camera v17** with `CameraView` (NOT the deprecated `expo-barcode-scanner`)

---

## 📞 Support

For issues, check:
1. Expo documentation: https://docs.expo.dev
2. expo-camera docs: https://docs.expo.dev/versions/latest/sdk/camera/
3. SheetJS docs: https://docs.sheetjs.com
