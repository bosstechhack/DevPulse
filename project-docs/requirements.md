# Requirements

[Back to README](../README.md)

## Goal

DevPulse helps a small team track bugs, features and tasks. For each issue, the team can see who reported it, who is working on it, how urgent it is and whether it is done.

## Words used

| Word | Meaning |
| --- | --- |
| Owner | The user who created the project |
| Member | A user who was added to the project. The owner is also a member |
| Reporter | The member who created the issue |
| Assignee | The member who is working on the issue |

## What the app does

**Account**

- A user can register with a name, email and password, then log in.
- Passwords are stored as a hash, never as plain text.
- The user stays logged in after a page reload.

**Projects**

- Any logged-in user can create a project and becomes its owner.
- Users only see projects they belong to.
- The owner can edit the project and add registered users by email.

**Issues**

- Any member can create an issue. It starts as Open with nobody assigned.
- Members can filter issues by status and priority.
- The reporter or the owner can edit an issue.
- Only the owner can assign an issue, and only to a project member.
- Only the assignee can change the status.

**Dashboard**

- Shows total projects, total issues, counts by status and priority, and the five latest issues.

## Basic flow

1. A user registers and creates a project.
2. The owner adds a teammate by email.
3. A member reports an issue.
4. The owner assigns it to a member.
5. The assignee changes it to In progress, and then to Resolved.

## Validation rules

| Field | Rule |
| --- | --- |
| Name | Required, up to 100 characters |
| Email | Valid email, used only once |
| Password | 8 to 72 characters |
| Project name | 3 to 100 characters |
| Project description | Optional, up to 1000 characters |
| Issue title | 3 to 150 characters |
| Issue description | Optional, up to 5000 characters |
| Type | Bug, Feature or Task |
| Priority | Low, Medium, High or Critical |
| Status | Open, In progress or Resolved |

The frontend checks most of these rules first to help the user. The backend always checks them again.

## Not included

To keep the project small and finish it properly, I left these out:

- Comments, search and pagination
- Deleting projects or issues, and removing members
- Admin pages
- Email notifications and password reset
- GitHub integration

## Limitations

- There is no limit on login attempts.
- Registration shows when an email is already used.
- The login token is saved in `localStorage` and stays valid until it expires (1 day by default), even after logging out.
- The assignee can move the status in any direction, for example from Resolved back to Open.
- Members of a project can see each other's email addresses.
