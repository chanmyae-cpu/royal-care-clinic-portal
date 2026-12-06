# Role-Based Access Control (RBAC) Matrix — Royal Care Clinic

## 1. Enforcement Layers
Permissions are enforced across **four independent layers**:
1. **Middleware / Proxy (`src/proxy.ts`)**: Rejects unauthenticated access to `/patient`, `/doctor`, `/staff`, `/admin`.
2. **Server Component Route Guards (`src/lib/auth/guards.ts`)**: Verifies DB `profiles.role` and `profiles.is_active` before rendering layouts/pages.
3. **Server Actions & Route Handlers (`src/lib/permissions/rbac.ts`)**: Explicitly authorizes every action against the permission matrix; never trusts client-supplied `role`, `userId`, or `status`.
4. **PostgreSQL RLS & `SECURITY DEFINER` RPCs (`supabase/migrations/*`)**: Enforces ownership and role boundaries inside the database itself.

## 2. Role Permission Matrix
| Capability | Public | Patient | Doctor | Staff | Admin |
| --- | --- | --- | --- | --- | --- |
| View public clinic pages, doctors, specialties, open slots | Yes | Yes | Yes | Yes | Yes |
| Register new patient account (always assigned `patient`) | Yes | - | - | - | - |
| Self-select elevated role on registration | **No** | **No** | **No** | **No** | **No** |
| View & edit own profile / preferred language | - | Yes | Permitted fields | Own profile | Yes |
| Book 20-min appointment for self | - | Yes | No | Yes | Yes |
| View own upcoming & past appointments | - | Yes | - | - | Yes |
| Cancel / reschedule own eligible appointment (within deadline) | - | Yes | No | Yes | Yes |
| View another patient's profile or appointment | **No** | **No** | Assigned patients only | Operational view | Yes |
| View assigned doctor appointments & calendar | - | - | Own only | All | All |
| View another doctor's private appointments | **No** | **No** | **No** | Operational view | Yes |
| Manage own weekly schedule, breaks & time-off requests | - | - | Own only | No | All doctors |
| Mark appointment checked-in | - | - | No | Yes | Yes |
| Mark appointment completed / no-show | - | - | Assigned only | Yes | Yes |
| Create appointment on behalf of patient / walk-in booking | - | - | No | Yes | Yes |
| Manage doctors, specialties, staff invitations & roles | **No** | **No** | **No** | **No** | **Yes** |
| Configure clinic settings (timezone, cancellation hours, contact) | **No** | **No** | **No** | **No** | **Yes** |
| View clinic analytics reports & audit logs | **No** | **No** | **No** | **No** | **Yes** |
| View & mark own notifications read | - | Own | Own | Own | Own |
