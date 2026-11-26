# Student portal account management

School Admin can provision and manage student accounts before the Student Portal app exists.

## Credential format

| Field | Rule |
| --- | --- |
| Login username | Active enrollment **roll number** (tenant-scoped; unique per `school_id` on `student_accounts`). |
| Initial password | Date of birth as **DDMMYYYY** (example: DOB `2012-08-15`, roll `105` → login `105`, first password `15082012`). |
| Hashing | Argon2id via `hashPassword` (same family as school admin passwords). |
| After first login | Student must change password (`must_change_password`). |

Initial passwords are **temporary** and predictable. They are never logged, stored in plaintext, or returned from APIs.

## Admin actions

- **Add Student sheet:** optional “Enable Student Portal account” (default on). Username preview tracks roll number.
- **Profile → Portal account:** view status, username, provision, enable/disable, credential reset (re-derives DDMMYYYY hash, forces change on next login).

## Future portal auth

Login will use school hostname + roll number + password, with tenant resolution and mandatory password-change gate before normal pages.

## Security notes

- Editing DOB or roll number after creation does **not** auto-reset credentials.
- Reset is an explicit audited admin action.
- Archived students have accounts disabled.