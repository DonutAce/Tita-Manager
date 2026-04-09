# Tita Manager Documentation

## Overview
Tita Manager is a web application with Firebase Authentication, Firestore, and Firebase Storage.

Main user features:
- Task creation and task tracking
- Proof submission for completed tasks
- Theme settings
- Notes, games, profile, and other utility pages

Admin features:
- Approve or reject submitted task proofs
- Add or deduct user EXP
- Promote or remove admin access

## Project Structure
- `js/firebase.js`: Firebase setup and shared exports
- `js/ctask.js`: Create Task page logic and proof submission flow
- `js/admin.js`: Admin dashboard logic
- `themes/theme.css`: Global theme variables and theme styles
- `Styles/*.css`: Page-level styles
- `*.html`: Page entry points

## Data Model
### User document
Location: `users/{uid}`

Common fields:
- `email`
- `username`
- `xp`
- `tasksDone`
- `isAdmin`
- `role`

### Task document
Location: `users/{uid}/tasks/{taskId}`

Common fields:
- `title`
- `description`
- `deadline`
- `time`
- `priority`
- `status`: `todo`, `pending_verification`, `approved`, `rejected`, `done`
- `createdAt`

Proof-related fields:
- `proofUrl`
- `proofName`
- `proofType`
- `proofSize`
- `proofImage` (present for image proofs)

Review fields:
- `reviewedBy`
- `reviewedAt`

## Task Proof Flow
1. User creates a normal task with status `todo`.
2. User clicks `Done`.
3. User uploads proof file.
4. Allowed proof types:
- Images
- PDF
- DOCX
- PPTX
5. Task status updates to `pending_verification`.
6. Admin reviews and sets status:
- `approved`: task becomes completed
- `rejected`: task returns to `todo`

## Local Development Behavior
On `localhost` and `127.0.0.1`, proof upload uses inline fallback mode by default.

Reason:
- Local environments often fail Firebase Storage preflight checks if bucket CORS is not configured.

Inline fallback limit:
- About 900KB per file

## Storage and CORS
Configured bucket:
- `tita-e88bc.firebasestorage.app`

If Storage upload fails with CORS in production, apply bucket CORS using `cors.json`.

## Admin Access Logic
- A user is admin if `isAdmin === true` or `role === "admin"`.
- Localhost bootstrap can create the first admin when no admin exists.
- Admin cannot remove own admin role from admin page.

## Coding Conventions
- Use clear variable names and small helper functions.
- Keep user-facing messages direct and short.
- Keep module responsibilities separated by page.
- Prefer constants for file type limits and behavior flags.

## Suggested Next Improvements
1. Add automated linting and formatting.
2. Add Firestore and Storage security rule tests.
3. Add migration script for old inline proofs to Storage URLs.
4. Add reusable UI utility module for notifications and dialogs.

