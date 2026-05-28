# Jain Certificate Scanner

A professional React Native Expo app for Jain University staff to receive and track student certificates by scanning barcodes.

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
    │   └── AppContext.js           # Global state management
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

1. **Node.js** (v18 or later) — https://nodejs.org
2. **Expo CLI**
3. **Expo Go app** on your Android phone (from Google Play Store)

---

## 🚀 Installation & Setup

### Step 1 — Install Node.js
Download and install from https://nodejs.org/en/download

### Step 2 — Install Expo CLI
```bash
npm install -g expo-cli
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

This will install all packages listed in `package.json`:
- `expo` ~52
- `expo-camera` ~16 (for `CameraView` and barcode scanning)
- `expo-document-picker` ~13 (for Excel file selection)
- `expo-file-system` ~18 (for reading/writing files)
- `expo-sharing` ~12 (for exporting Excel)
- `expo-haptics` ~14 (for vibration feedback)
- `react-native-paper` ^5 (UI components)
- `@react-navigation/native` + `stack` + `bottom-tabs`
- `xlsx` ^0.18.5 (SheetJS for Excel processing)
- `@expo/vector-icons` (MaterialCommunityIcons)

### Step 5 — Start the Development Server
```bash
npx expo start
```

### Step 6 — Open on Android
1. Open **Expo Go** app on your Android phone
2. Scan the **QR code** shown in your terminal
3. The app will load on your device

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

> **Note:** The columns `Remark`, `Received Date`, and `Received Time` are automatically added/managed by the app.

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
Make sure your Expo Go app version supports SDK 52. Update Expo Go from the Play Store.

---

## 📦 Key Packages

| Package | Version | Purpose |
|---|---|---|
| expo-camera | ~16.0.0 | CameraView + barcode scanning |
| expo-document-picker | ~13.0.0 | File selection from storage |
| expo-file-system | ~18.0.0 | Reading file bytes |
| expo-sharing | ~12.0.0 | Sharing exported Excel |
| expo-haptics | ~14.0.0 | Vibration feedback |
| xlsx (SheetJS) | ^0.18.5 | Excel parsing and generation |
| react-native-paper | ^5.12.3 | Material UI components |
| @react-navigation/stack | ^6.4.1 | Screen navigation |

---

## 👨‍💻 Tech Stack

- **React Native** with **Expo SDK 52**
- **JavaScript** (ES6+, functional components, hooks)
- **React Context API** for state management
- **SheetJS** for Excel processing
- **expo-camera v16** with `CameraView` (NOT the deprecated `expo-barcode-scanner`)

---

## 📞 Support

For issues, check:
1. Expo documentation: https://docs.expo.dev
2. expo-camera docs: https://docs.expo.dev/versions/latest/sdk/camera/
3. SheetJS docs: https://docs.sheetjs.com
