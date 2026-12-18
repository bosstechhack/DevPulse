# DevPulse

DevPulse is a simple issue tracker for small software teams. I built it with the MERN stack (MongoDB, Express, React and Node.js) 

**The problem:** small teams often report bugs in chat or spreadsheets, so it becomes hard to know who is working on what, how urgent it is, and whether it is fixed.

**My solution:** each team creates a project, adds members, and reports issues in one place. Every issue has a type, a priority, a status and one assigned person.

## Features

- Register, log in and stay logged in after a page reload
- Create projects and edit them (owner only)
- Add registered users to a project by email (owner only)
- Create issues: bug, feature or task, with low, medium, high or critical priority
- Filter issues by status and priority
- Edit issues and assign them to a project member
- Change the status: Open, In progress or Resolved
- Dashboard with total projects, issue counts and the latest issues
- Form validation and clear loading, empty and error messages

### Who can do what

| Action | Who can do it |
| --- | --- |
| View a project and its issues, create issues | Project members |
| Edit the project, add members, assign issues | Project owner |
| Edit an issue | The person who reported it, or the project owner |
| Change the status of an issue | Only the person it is assigned to |

The frontend hides buttons a user cannot use, but the backend checks every rule again, so the API stays protected.

## Screenshots and demo

**Demo video:** [project-docs/demo/devpulse-demo.mp4](project-docs/demo/devpulse-demo.mp4) (about 3.5 minutes, no sound). The accounts shown are test accounts.

| Sign in | Dashboard |
| --- | --- |
| ![Sign in page](project-docs/screenshots/01-sign-in.png) | ![Dashboard with issue counts](project-docs/screenshots/14-dashboard.png) |

| New project | Project with members |
| --- | --- |
| ![New project form](project-docs/screenshots/07-new-project.png) | ![Project page after adding a member](project-docs/screenshots/10-member-added.png) |

| New issue | Issue assigned |
| --- | --- |
| ![New issue form](project-docs/screenshots/11-new-issue.png) | ![Issue details after assigning it](project-docs/screenshots/13-issue-assigned.png) |

More screenshots are in [project-docs/screenshots](project-docs/screenshots).

## Technologies used

| Part | Technology |
| --- | --- |
| Frontend | React 19, React Router, Axios, Vite, plain CSS |
| Backend | Node.js, Express 5, Zod (validation), JWT (login), bcryptjs (password hashing), Helmet, CORS |
| Database | MongoDB with Mongoose |
| Testing | Jest and Supertest |

## Architecture

The React app sends requests to the Express API, and the API reads and writes data in MongoDB.

```mermaid
flowchart LR
    A["React app"] -->|"JSON + login token"| B["Express API"]
    B --> C[("MongoDB")]
```

```text
DevPulse/
├── client/            React frontend
│   └── src/
│       ├── api/         API calls
│       ├── components/  Reusable parts (forms, layout, badges)
│       ├── context/     Logged-in user
│       ├── pages/       Login, Register, Dashboard, Projects, Issues
│       └── routes/      Protected and public routes
├── server/            Express backend
│   ├── src/
│   │   ├── config/      Environment and database setup
│   │   ├── middleware/  Login check and error handling
│   │   ├── models/      User, Project, Issue
│   │   └── modules/     auth, projects, issues, dashboard
│   └── tests/           Backend tests
└── project-docs/      More details, screenshots and demo
```

There are three collections: **User**, **Project** (one owner and a list of members) and **Issue** (belongs to a project, has a reporter and an optional assignee).

## How to run it

You need Node.js 22.12 or later, npm, and MongoDB (local or Atlas).

**1. Get the code**

```bash
git clone https://github.com/bosstechhack/DevPulse.git
cd DevPulse
```

**2. Start the backend**

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

Before `npm run dev`, open `server/.env` and fill in these values:

| Variable | Meaning |
| --- | --- |
| `MONGODB_URI` | Your database connection string |
| `MONGODB_URI_TEST` | A different database, used only by the tests |
| `JWT_SECRET` | A random text of at least 32 characters |
| `PORT`, `CLIENT_URL`, `JWT_EXPIRES_IN` | Optional, the defaults work |

You can create a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The API runs on `http://localhost:5000`.

**3. Start the frontend** in a second terminal

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. On Windows PowerShell, use `Copy-Item` instead of `cp`.

## Testing

```bash
cd server
npm test
```

- **Backend:** all 179 tests in 12 test files passed on 18 December 2026. They cover login, projects, members, issues, permissions, the dashboard, validation and errors.
- **Frontend:** `npm run build` works. The main flows were checked in the browser, including a mobile screen size. There are no automated frontend tests yet.

More details: [project-docs/testing.md](project-docs/testing.md)

## Known limitations

- The app is not deployed. It runs locally.
- There is no limit on login attempts.
- The login token is saved in `localStorage`. This is simple, but less safe than an httpOnly cookie.
- Members cannot be removed, and projects and issues cannot be deleted.
- There are no comments, search or pagination.
- The user model has an `ADMIN` role, but no feature uses it yet.

## Code0 and AI tools

I used the **Code0 VS Code extension** to review the project while building it. I used it for these four activities:

| # | Activity | How Code0 helped | Result |
| --- | --- | --- | --- |
| 1 | Backend setup review | Found that my development and test databases were the same, and that there was no request size limit | Both fixed and tested |
| 2 | Planning the login system | Suggested rules for the JWT secret, passwords and safe error messages | Used most of them, skipped what the project did not need |
| 3 | Issue page review | Found buttons that stayed visible after permissions changed, and an edit form that saved without changes | Both fixed |
| 4 | Second review after the fixes | Checked the issue pages and permission rules again | No confirmed bugs, two small risks noted |

The full notes, with what I accepted, what I rejected and how it was checked, are in [project-docs/codezero-usage.md](project-docs/codezero-usage.md).

I also used other AI tools: **ChatGPT** for planning and Changes were checked with tests, a build or a browser check.

## More documentation

- [Requirements](project-docs/requirements.md)
- [Architecture](project-docs/architecture.md)
- [API](project-docs/api-design.md)
- [Testing](project-docs/testing.md)
- [Code0 usage](project-docs/codezero-usage.md)
