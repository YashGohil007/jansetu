# 🇮🇳 JanSetu

**AI-powered civic complaint management platform connecting citizens with authorities.**

JanSetu allows citizens to report civic issues such as potholes, garbage, drainage problems, and damaged infrastructure, while helping authorities manage, assign, and track complaints.

## 🚀 Features

* 📸 **Live Issue Reporting** – Capture and submit civic issues directly from the platform.
* 📍 **GPS Location** – Automatically capture the location of reported issues.
* 🤖 **AI Image Detection** – Identify the type of civic issue from an uploaded/captured image.
* 🔍 **Duplicate Detection** – Detect potentially duplicate complaints using image similarity and location.
* 👍 **Community Upvotes** – Allow citizens to support existing complaints instead of creating duplicates.
* 📊 **Complaint Tracking** – Track complaints through `Reported → Verified → Assigned → In Progress → Resolved`.
* 🗺️ **Admin Dashboard** – View complaints, locations, categories, and their current status.
* 🏢 **Department Routing** – Route complaints to the appropriate department or authority.

## 🔄 Workflow

```text
Citizen
   ↓
Report Issue
   ↓
AI Verification + Duplicate Check
   ↓
Department / Ward Assignment
   ↓
Officer Action
   ↓
Resolution
   ↓
Citizen Tracking
```

## 🛠️ Tech Stack

**Frontend:** React, Vite, JavaScript, CSS
**Backend:** Node.js, Express.js
**Database:** MongoDB
**AI:** Image classification & similarity detection
**Maps:** Leaflet + OpenStreetMap

## 📁 Project Structure

```text
src/
├── components/
├── pages/
├── data/
├── App.jsx
└── index.css

public/
package.json
vite.config.js
README.md
```

## ⚙️ Run Locally

```bash
git clone https://github.com/AnushkaShettigar/sih_jansetu.git
cd sih_jansetu
npm install
npm run dev
```

The application will run on `http://localhost:5173`.

## 🎯 Vision

JanSetu aims to make civic complaint handling **more transparent, trackable, and efficient** by connecting citizen reports with the appropriate authorities through a single platform.

---

### 🇮🇳 Report. Track. Resolve.

