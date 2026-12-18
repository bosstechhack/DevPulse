# API

[Back to README](../README.md)

Base URL: `http://localhost:5000/api/v1`

All requests and responses use JSON. Every endpoint except health, register and login needs this header:

```text
Authorization: Bearer <token>
```

## Endpoints

| Method | Path | What it does | Who can use it |
| --- | --- | --- | --- |
| GET | `/health` | Shows if the API is running | Everyone |
| POST | `/auth/register` | Creates an account and returns a token | Everyone |
| POST | `/auth/login` | Logs in and returns a token | Everyone |
| GET | `/auth/me` | Returns the logged-in user | Logged-in user |
| POST | `/projects` | Creates a project | Logged-in user |
| GET | `/projects` | Lists my projects | Logged-in user |
| GET | `/projects/:projectId` | Shows one project | Member |
| PATCH | `/projects/:projectId` | Edits the name or description | Owner |
| POST | `/projects/:projectId/members` | Adds a member by email | Owner |
| POST | `/projects/:projectId/issues` | Creates an issue | Member |
| GET | `/projects/:projectId/issues` | Lists issues, newest first | Member |
| GET | `/issues/:issueId` | Shows one issue | Member |
| PATCH | `/issues/:issueId` | Edits title, description, type or priority | Reporter or owner |
| PATCH | `/issues/:issueId/assignee` | Assigns or unassigns the issue | Owner |
| PATCH | `/issues/:issueId/status` | Changes the status | Assignee |
| GET | `/dashboard` | Returns counts and the latest issues | Logged-in user |

The issue list can be filtered, for example: `/projects/:projectId/issues?status=OPEN&priority=HIGH`

## Request examples

Register:

```json
{ "name": "Asha", "email": "asha@example.com", "password": "at-least-8-chars" }
```

Create a project:

```json
{ "name": "Online Store", "description": "Web shop with cart and checkout" }
```

Add a member:

```json
{ "email": "teammate@example.com" }
```

Create an issue:

```json
{ "title": "Cart total is wrong", "description": "Steps to reproduce...", "type": "BUG", "priority": "HIGH" }
```

If they are not sent, `type` is `TASK` and `priority` is `MEDIUM`.

Assign an issue (use `null` to unassign):

```json
{ "assigneeId": "<user id>" }
```

Change the status to `OPEN`, `IN_PROGRESS` or `RESOLVED`:

```json
{ "status": "IN_PROGRESS" }
```

## Responses

Success:

```json
{ "success": true, "message": "Issue created.", "data": { "issue": {} } }
```

Error:

```json
{
  "success": false,
  "message": "Request validation failed.",
  "errors": [{ "field": "title", "message": "Title must be at least 3 characters" }]
}
```

`errors` is only sent for validation errors.

| Status | Meaning |
| --- | --- |
| 400 | Wrong input or a wrong ID |
| 401 | Not logged in, wrong login details, or an expired token |
| 403 | Logged in, but not allowed |
| 404 | Project, issue, user or route not found |
| 409 | Email already registered, or user already a member |
| 413 | Request larger than 10 kb |
| 500 | Server error |
