# Architecture

[Back to README](../README.md)

DevPulse has three parts: a React frontend, one Express API and a MongoDB database.

```mermaid
flowchart LR
    A["React app<br/>pages and forms"] -->|"JSON + login token"| B["Express API<br/>validation and permissions"]
    B -->|Mongoose| C[("MongoDB<br/>users, projects, issues")]
```

## Frontend

| Folder | What it does |
| --- | --- |
| `pages/` | One file for each screen |
| `components/` | Reusable forms, layout, badges and messages |
| `api/` | All API calls. Axios adds the login token to each request |
| `context/` | Keeps the logged-in user |
| `routes/` | Sends users to the login page if they are not logged in |
| `utils/` | Form validation and date formatting |

I did not use Redux, because only the logged-in user is shared between pages.

## Backend

| Folder | What it does |
| --- | --- |
| `config/` | Reads and checks the environment settings, and connects to MongoDB |
| `middleware/` | Checks the login token and handles errors |
| `models/` | Mongoose models: User, Project and Issue |
| `modules/` | One folder for each feature: auth, projects, issues and dashboard |
| `utils/` | Small helpers for tokens, errors and hiding credentials in logs |

Each module has its routes, a controller and, where it takes input, validation rules.

## What happens in a request

Example: the assignee changes the status of an issue.

1. The frontend sends the request with the login token.
2. The API checks the token. If it is wrong, it returns `401`.
3. It loads the issue and project from MongoDB, and checks that the user is a member. If not, it returns `403`.
4. It checks that the user is the assignee. If not, it returns `403`.
5. It checks the new status. If it is not valid, it returns `400`.
6. It saves the issue and returns it.

## Database

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER }o--o{ PROJECT : "is member of"
    PROJECT ||--o{ ISSUE : has
    USER ||--o{ ISSUE : reports
    USER |o--o{ ISSUE : "is assigned"
```

| Collection | Main fields |
| --- | --- |
| User | name, email (unique), password (hashed), role |
| Project | name, description, owner, members |
| Issue | project, title, description, type, priority, status, reporter, assignee |

## Security

- Passwords are hashed with bcrypt and never sent back by the API.
- The login token (JWT) contains only the user ID. Permissions are read from the database on every request.
- All input is checked with Zod, and extra fields are ignored. A user cannot make themselves an admin or an owner.
- Requests are limited to 10 kb.
- Server errors return a simple message without internal details.

## Choices I made

| Choice | Why | Downside |
| --- | --- | --- |
| One backend app | Easy to run, test and explain | Parts cannot be deployed separately |
| Members stored inside the project | Quick to check who is a member | Not ideal for very large teams |
| Only owner and member, no other project roles | Fewer rules to build and test | Less control for big teams |
| Token in `localStorage` | Simple to build | Less safe than an httpOnly cookie |
| Only the assignee changes the status | Clear who is responsible | The owner must assign the issue to themself first |
