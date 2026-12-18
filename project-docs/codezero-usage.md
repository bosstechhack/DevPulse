# Code0 usage

[Back to README](../README.md)

I used the **Code0 (CodeZero) VS Code extension** as a reviewer for this project. I ran it with the OpenRouter free model. Code0 read the code and reported problems. I did not accept every suggestion: each one was checked against the code first, then accepted or rejected.

Other AI tools were used too. ChatGPT helped with planning and prompts. Claude Code wrote much of the code, the tests and the documentation, including the fixes described below.

## Activity 1: Backend setup review

**What I asked Code0 to do:** check the first version of the backend (Express app, environment settings, database connection and error handling) before any features were added.

**What it found:**

- The development and test databases had the same connection string, so the server's own check would stop it from starting.
- There was no limit on the size of a request.
- Nothing was logged if the database connection dropped later.
- Real database credentials were in my local `.env` file. The file was not in Git, but Code0 advised changing them.
- There was no limit on login attempts.

**What was done:**

- Used two separate databases.
- Added a 10 kb request limit.
- Added log messages for database connection events, and hid credentials in the logs.
- Rejected the `reconnectTries` and `reconnectInterval` options it suggested, because the current MongoDB driver reconnects by itself.
- Did not add a login attempt limit. It is listed as a known limitation.

**How it was checked:** Code0 reviewed the backend a second time and the tests passed. Tests for the request limit and for hiding credentials are now in the test suite.

**Outcome:** the setup problem was fixed before I built the features.

## Activity 2: Planning the login system

**What I asked Code0 to do:** review the project and point out risks before the register and login code was written.

**What it suggested and what was decided:**

| Suggestion | Decision |
| --- | --- |
| Require a JWT secret of at least 32 characters, with a fixed one for tests | Accepted |
| Use `bcryptjs`, which installs easily on Windows | Accepted |
| Never let a user choose their own role when registering | Accepted |
| Show the same error for a wrong email and a wrong password | Accepted |
| Return a clear `409` error when an email is already registered | Accepted |
| Put the user's role inside the token | Rejected. Permissions are read from the database, so changes work immediately |
| Add an admin role check and an admin setup script | Rejected. The app has no admin features |
| Add a login attempt limit | Not done. It is a known limitation |

**How it was checked:** the tests cover registration, login, wrong passwords, expired tokens and duplicate emails. A browser check also showed that sending `role: "ADMIN"` still creates a normal user.

**Outcome:** the main security rules were decided before the code was written.

## Activity 3: Issue page review

**What I asked Code0 to do:** review the issue pages and their permission rules.

**What it found:**

1. If the owner reassigned an issue while another member had the page open, that member still saw the old buttons. The server refused the action, but the page stayed out of date.
2. Saving the edit form without any change still sent a request to the server.

**What was done:** both were fixed.

- After a refused action, the page now loads the latest data and updates the buttons.
- The Save button is disabled when nothing has changed.

**How it was checked:** both cases were repeated in the browser. The old button disappeared after the refused action, and the unchanged form sent no request. The build and the backend tests also passed.

**Outcome:** the page now matches the user's real permissions.

**Note:** I did not save Code0's original answer for this review. This summary comes from the prompt I wrote to fix the two problems.

## Activity 4: Second review after the fixes

**What I asked Code0 to do:** on 18 December 2026, review the issue pages again and give PASS or FAIL for six points, such as whether the buttons match the backend rules and whether the backend checks every permission.

**What it found:** five points passed, and it found no confirmed bugs under the sixth point, other issues. It noted two small risks:

- Two refused actions very close together could briefly show older data.
- If reloading the data fails after a refused action, the error page replaces the first message.

**What was decided:** no code was changed. Both cases are rare, and the backend still blocks anything that is not allowed. I also skipped its idea of using pop-up messages, because it is only a design choice.

**How it was checked:** the line numbers in Code0's answer were compared with the code, and they matched. The results also agree with the backend tests.

**Outcome:** the review confirmed that the fixes from Activity 3 work.

## What I learned

- Code0 was most useful for finding setup mistakes and missed cases early.
- Some suggestions were outdated or too big for this project, so checking them first was important.
