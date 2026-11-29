# Roles and permissions

## Model

- Each school has many **roles** (`school_admin_roles`).
- Each role has page grants (`school_admin_role_permissions`) with independent `can_read` and `can_write` flags (`write` implies `read` in the API and UI).
- Sensitive actions (refunds, publish results, create administrators, etc.) are stored in `school_admin_role_actions` and must be granted explicitly.

## Administrators

- The **Super Admin** (`is_super_admin`) bypasses all checks.
- Custom administrators hold one `role_id`. Changing the role or role permissions bumps `permissions_revision` and applies on the next API request (`loadEffectivePermissions`).

## Catalog

`GET /v1/school/authorization/catalog` returns the page and action matrix used by the Roles & permissions UI. Resource keys are stable (for example `fee.collections`, `student.directory`).

## Admin management access

Managing administrators requires grants on `admin.directory` and `admin.roles_permissions` plus the corresponding sensitive actions (`admin.create`, `admin.manage_roles`, etc.). Super Admin always has full access.