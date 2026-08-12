# SAAVI — Class Notice Board & Guardian Hub

A modern, production-ready full-stack web application designed for schools and teachers to broadcast class announcements, record voice notes, translate notices into Hindi, and synchronize school events directly into parents' Google & iOS calendars.

## 🚀 Features

- **Supabase Integration**: Native connection for live PostgreSQL storage & Audio File bucket upload via `@supabase/supabase-js`.
- **Hybrid Storage Engine**: Automatically detects Supabase API credentials; defaults seamlessly to LocalStorage & Web Audio Data URLs when offline or unconfigured.
- **Voice Announcement Recorder**: Teachers can record audio notes directly in the browser.
- **Multilingual & Audio Speech**: Supports Hindi text notices with live Hindi Web Speech Synthesis API read-aloud capabilities (`🔊 सुनिए`).
- **Calendar Synchronization**: 1-click Google Calendar URL generation & downloadable `.ics` calendar files.
- **Roster File Import**: Import student/guardian rosters instantly using `.xlsx` or `.csv` spreadsheet files (powered by `xlsx`).

## 🛠️ Project Structure

```
SAAVI/
├── index.html               # Main entry HTML
├── package.json             # NPM dependencies & build scripts
├── vite.config.js           # Vite server configuration
├── .gitignore               # Git ignore pattern rules
├── .env.example             # Template environment file
├── supabase_schema.sql      # Supabase database & storage setup SQL
├── src/
│   ├── main.jsx             # React entrypoint
│   ├── App.jsx              # Main application shell
│   ├── components/          # Modular React components
│   │   ├── Header.jsx
│   │   ├── NavigationTabs.jsx
│   │   ├── NoticeForm.jsx
│   │   ├── NoticeCard.jsx
│   │   ├── VoiceRecorder.jsx
│   │   └── RosterUploader.jsx
│   ├── services/            # API & backend abstraction layer
│   │   ├── supabaseClient.js
│   │   ├── noticeService.js
│   │   └── rosterService.js
│   ├── styles/
│   │   └── index.css        # Design tokens & responsive styles
│   └── utils/               # Speech & calendar utility helpers
│       ├── calendar.js
│       └── speech.js
```

## ⚡ Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Run dev server**:
   ```bash
   npm run dev
   ```

3. **Connect Supabase (Optional)**:
   - Run `supabase_schema.sql` in your Supabase SQL editor.
   - Copy `.env.example` to `.env` and set your `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
