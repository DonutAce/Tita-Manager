# 📋 Tita Manager

A web-based task, productivity, and classroom management application built with HTML, CSS, JavaScript, Node.js, and Firebase.

---

## 📖 Documentation

For detailed technical architecture and system guides, check the project documentation:
* [`docs/DOCUMENTATION.md`](docs/DOCUMENTATION.md)

---

## 📁 Repository Structure

```text
Tita-Manager/
├── docs/                  # Project documentation
├── functions/             # Firebase Cloud Functions
├── games-to-play/         # Mini-games module assets & logic
├── Images/                # UI icons, banners, and image assets
├── js/                    # Frontend JavaScript modules
├── member/                # Member-specific pages and components
├── misc/                  # Miscellaneous / placeholder files
├── scripts/               # Backend and utility scripts
│   └── apps-script/       # Google Apps Script integrations
├── Styles/                # Page-specific CSS stylesheets
├── themes/                # Global theme styles
├── home.html              # Main dashboard
├── Log-in.html            # User login page
├── Sign-up.html           # User registration page
├── CTask.html             # Task creation & management
├── todo.html              # To-do list view
├── reminder.html          # Reminders & schedule tracker
├── notes.html             # Notes module
├── tita-classroom.html    # Classroom management page
├── games.html             # Interactive games hub
├── shop.html              # In-app rewards / shop page
├── profile.html           # User profile page
├── settings.html          # Account & theme settings
├── admin.html             # Admin management panel
├── feedback.html          # User feedback form
├── about.html             # About Tita Manager
├── help.html              # Help & FAQ page
├── server.js              # Express / Node.js backend server
├── firebase.json          # Firebase hosting & service config
├── firestore.rules        # Cloud Firestore security rules
├── storage.rules          # Firebase Storage security rules
└── package.json           # Project dependencies & scripts
```

---

## ✨ Key Features

* **User Authentication & Profiles:** Dedicated Sign-Up, Log-In, Profile, and Settings pages backed by Firebase Authentication & Firestore.
* **Task & Productivity Suite:** Manage daily tasks (`CTask.html`, `todo.html`), set reminders (`reminder.html`), and organize notes (`notes.html`).
* **Tita Classroom:** Dedicated classroom view (`tita-classroom.html`) for academic tasks and collaboration.
* **Gamification & Rewards:** Built-in mini-games (`games.html`) and a reward shop (`shop.html`) to keep productivity engaging.
* **Custom Themes:** Switchable global styles located under `themes/` and `Styles/`.
* **Admin & Feedback System:** Built-in admin panel (`admin.html`) and user feedback submission (`feedback.html`).

---

## 🚀 Getting Started

### Prerequisites
* [Node.js](https://nodejs.org) (v16 or higher recommended)
* [Firebase CLI](https://google.com) (if deploying or running Firebase emulators)

### Installation & Local Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/DonutAce/Tita-Manager.git
   cd Tita-Manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Run the server**
   ```bash
   node server.js
   ```
   *(Or open `home.html` / `Log-in.html` using a local development server such as VS Code Live Server.)*

---

## 🛠️ Tech Stack

* **Frontend:** HTML5, CSS3, Vanilla JavaScript
* **Backend:** Node.js (`server.js`), Firebase Cloud Functions (`functions/`), Google Apps Script (`scripts/apps-script/`)
* **Database & Hosting:** Firebase Firestore, Firebase Storage, Firebase Hosting

---

## 👤 Author

* **DonutAce** – [@DonutAce](https://github.com/DonutAce)
