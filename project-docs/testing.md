# Testing

[Back to README](../README.md)

## Backend tests

The backend is tested with **Jest** and **Supertest**. The tests send real requests to the API and use a separate test database, so development data is not touched.

```bash
cd server
npm test
```

**Result on 18 December 2026:** 12 test files and 179 tests, all passed.

| Test file | What it checks |
| --- | --- |
| `auth.test.js` | Register, login, wrong password, duplicate email, invalid and expired tokens |
| `projects.test.js` | Create, list, view and edit projects, add members, owner and member rules |
| `issues.test.js` | Create, list, filter, edit, assign and change status, with permissions |
| `dashboard.test.js` | Correct counts, latest five issues, only the user's own projects |
| `user.model.test.js`, `project.model.test.js`, `issue.model.test.js` | Database rules, default values and limits |
| `env.test.js` | Missing or wrong environment settings |
| `errors.test.js` | Error format, bad JSON, request size limit, unknown routes |
| `health.test.js`, `db.test.js`, `redact.test.js` | Health check, database logs, hiding credentials in logs |

## Frontend checks

`npm run build` in `client/` works without errors (18 December 2026). There are no automated frontend tests.

These flows were checked in a Chromium browser on 15 December 2026:

- Register, log in, log out, and reload the page while logged in
- Wrong password, duplicate email and expired login
- Create and edit a project, and add a member
- Create, filter, edit and assign an issue, and change its status
- A normal member does not see owner buttons
- A user who is not a member cannot open the project
- Error messages and "Try again" when the API is not running
- Mobile screen size (375 px wide)

## Problems found and fixed

| Problem | Fix |
| --- | --- |
| Development and test databases were the same | Two separate databases, and the server refuses to start if they match |
| A user was logged out when the server was down for a moment | The login is kept and a "Try again" screen is shown |
| Old buttons stayed visible after permissions changed | The page loads the latest data after a refused action |
| The edit form sent a request even with no changes | Save is disabled until something changes |

## Not tested

- Deployment on a real server
- Many users at the same time
- Browsers that are not based on Chromium, and real phones
- A full security or accessibility test
