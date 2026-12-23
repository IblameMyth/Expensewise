<div align="center">

  <img src="https://capsule-render.vercel.app/api?type=waving&color=10B981&height=200&section=header&text=ExpenseWise&fontSize=60&animation=fadeIn" width="100%" alt="Header Banner" />

  <p align="center">
    <b>💳 Smart, Modular & Real-Time Personal Expense Tracking Web Application</b><br />
    <i>Take full control of your finances with multi-category analytics, category tracking, and Firebase integration.</i>
  </p>

  <!-- Badges -->
  <p align="center">
    <a href="#">
      <img src="https://img.shields.io/badge/Status-Active-10B981?style=for-the-badge" alt="Status" />
    </a>
    <a href="#">
      <img src="https://img.shields.io/badge/Deployment-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
    </a>
    <a href="#">
      <img src="https://img.shields.io/badge/Database-Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
    </a>
  </p>

  <p align="center">
    <a href="#-key-features"><b>⚡ Features</b></a> •
    <a href="#-tech-stack"><b>🛠️ Tech Stack</b></a> •
    <a href="#-project-structure"><b>📂 Structure</b></a> •
    <a href="#-getting-started"><b>🚀 Quick Start</b></a>
  </p>

  <br />

</div>

---

## ⚡ Key Features

- 📊 **Multi-Category Tracking:** Dedicated pages for tracking Entertainment, Travel, Daily Expenses, and custom categories.
- ⚡ **Firebase Real-Time Backend:** Live data synchronization using Firebase config and custom security rules.
- 🎨 **Modern Responsive UI:** Custom CSS themes (`expense_manager.css`, `styles.css`) for seamless cross-device viewing.
- 🚀 **Zero-Downtime Deployment:** Optimized with `vercel.json` for rapid deployment on Vercel.
- 🔒 **Secure Data Storage:** Custom Firebase security rules configured to protect user expense logs.

---

## 🛠️ Tech Stack

<div align="center">

| Layer | Technology |
| :--- | :--- |
| **Frontend** | <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" /> <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" /> <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" /> |
| **Backend & Auth** | <img src="https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" /> |
| **Deployment** | <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" /> |

</div>

---

## 📂 Project Structure

Based on the repository source tree:

```bash
ExpenseWise/
├── 📁 .vscode/                   # Workspace editor settings
├── 📁 assets/                   # Static media & assets
├── 📁 images/                   # App screenshots & UI graphics
├── 📁 js/                       # Core JavaScript modules
├── 📁 pages/                    # Sub-pages & secondary views
├── 📄 ExpenseWise Main.html     # Main dashboard interface
├── 📄 FIREBASE_SECURITY_RULES.json # Realtime Database security rules
├── 📄 firestore.rules              # Firestore security rules
├── 📄 about.html                 # About section page
├── 📄 contact.html               # User support/contact page
├── 📄 expense_manager.css        # Specific styling rules for manager modules
├── 📄 expense_manager.js         # Core logic for processing transactions
├── 📄 expense_manager_system.html # System settings & overview page
├── 📄 firebase-config.js         # Firebase initialization setup
├── 📄 index.html                 # Landing page
├── 📄 package.json               # Node dependency management
├── 📄 styles.css                 # Global theme & layout rules
├── 📄 vercel.json                # Deployment configuration for Vercel
└── 📄 welcome.html               # Onboarding page

```

Daily expenses and user-defined categories are stored in Firestore under
`users/{uid}/dailyExpenses` and `users/{uid}/dailyCategories`; guest data stays
local to the browser. The rules in `firestore.rules` restrict reads and writes
to the authenticated user's UID. Publish them with
`firebase deploy --only firestore:rules --project <project-id>` or in Firebase
Console under Firestore Database > Rules.

On the dashboard, use **View all categories** to browse or remove saved
categories independently of the add-category form.
