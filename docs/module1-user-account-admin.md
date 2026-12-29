# Module 1 – User Account & Admin Management

Registration, login, profiles, USM student verification, and the admin dashboard.
This guide covers setting it up and **using it from Modules 2–4**.

---

## 1. Setup (once per computer)

### Database (once per Supabase project — already done on the shared project)
Run these in **Supabase → SQL Editor**, in order, each as a new query:

1. `backend/sql/001_user_account_module.sql`
2. `backend/sql/002_student_verification.sql`
3. `backend/sql/003_admin_review.sql`

They are safe to re-run. **What they change:**
- `public.users`: **adds** `phone`, `account_status`, `verification_status`, `updated_at`. No existing column is changed. `is_student_verified` is kept in sync automatically.
- **New** table `student_verifications`, and functions `handle_new_user` (sign-up trigger), `is_verified_student`, `submit_student_verification`, `review_student_verification`.
- Row Level Security on `users` and `student_verifications` (details in §4).
- `vendors`, `deals` and `redemptions` are **not touched**.

**First admin:** register in the app, then run
`update public.users set role = 'admin' where email = 'you@example.com';`
(The app can never create admins.)

### Backend
```powershell
# project root: copy .env.example to .env and fill in SUPABASE_SERVICE_ROLE_KEY
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0
```
API docs: http://127.0.0.1:8000/docs

### Frontend (Expo, JavaScript)
```powershell
cd frontend
copy .env.example .env.local   # set EXPO_PUBLIC_API_URL to http://<your PC's IPv4>:8000
npm install
npx expo start                 # scan QR with Expo Go, or press w for web
```

> **Secrets:** `SUPABASE_SERVICE_ROLE_KEY` goes **only** in the root `.env` (git-ignored). Never in `frontend/`, never in Git, never in chat. Everything named `EXPO_PUBLIC_*` is visible to anyone who has the app.

---

## 2. Roles and statuses

| Column | Values | Who can change it |
|---|---|---|
| `role` | `student`, `vendor`, `admin` | Chosen at sign-up (student/vendor only). Admin is set manually in SQL. |
| `account_status` | `active`, `suspended` | Admins (not on other admins / themselves) |
| `verification_status` | `unverified`, `pending`, `approved`, `rejected` | Student → `pending`; admin → `approved`/`rejected` |
| `is_student_verified` | `true` / `false` | Set automatically when an admin approves/rejects |

**Verification method:** the student's account email must be a **confirmed `@student.usm.my`** address; an admin then approves or rejects manually (a rejection needs a reason, shown to the student). Nothing is approved automatically.

**Suspended** users get `403` from every backend endpoint that uses `get_current_user`, and the app logs them out.

---

## 3. API endpoints

All need `Authorization: Bearer <Supabase access token>`. The app's `apiRequest()` adds it automatically.

| Method & path | Who | Purpose |
|---|---|---|
| `GET /users/me` | any logged-in user | Own profile |
| `PATCH /users/me` | any logged-in user | Edit own `full_name`, `phone` (other fields → 422) |
| `GET /verification/me` | logged-in | Own status, latest request, `can_request` + `reason` |
| `POST /verification/request` | student | Submit a request (409 if not allowed) |
| `GET /admin/stats` | admin | Dashboard counts |
| `GET /admin/users?role=&account_status=&search=&page=` | admin | List/search accounts |
| `PATCH /admin/users/{id}/status` | admin | `{"account_status": "suspended" \| "active"}` |
| `GET /admin/verifications?status=pending` | admin | Review queue |
| `POST /admin/verifications/{id}/approve` | admin | Approve |
| `POST /admin/verifications/{id}/reject` | admin | `{"reason": "..."}` |
| `GET /admin/deals?status=&search=&page=` | admin | Every shop's deals, including lapsed ones |
| `GET /users/me/shop-orders?status=` | vendor | Orders on my deals (short customer name only) |
| `GET /users/me/shop-orders/{id}` | vendor | One order |
| `POST /users/me/shop-orders/{id}/cancel` | vendor | Cancel an order that is still waiting |

Errors: `401` not logged in / expired, `403` wrong role or suspended, `409` not allowed in the current state, `422` invalid input. `500 Server misconfigured…` means the backend's `.env` key is wrong.

---

## 4. Using Module 1 from your module

### Backend: protect your endpoints
```python
from fastapi import Depends
from dependencies.auth import CurrentUser, get_current_user, require_role

@router.get("/something")
def something(user: CurrentUser = Depends(get_current_user)):   # any logged-in, active user
    user.id                   # same as users.id and auth.uid()
    user.role                 # 'student' | 'vendor' | 'admin'
    user.is_verified_student  # True only for approved students
    user.profile              # the full users row

@router.post("/")
def create_deal(payload: DealCreate, user: CurrentUser = Depends(require_role("vendor", "admin"))):
    ...
```

### Student-only deals (Modules 2 & 3)
Show `student_only` deals only when **`user.is_verified_student`** is true. In SQL / RLS policies use
`public.is_verified_student(auth.uid())`. `users.is_student_verified` also stays correct, but the function additionally excludes suspended accounts.

### Database access rules (RLS) on `users`
- A logged-in user can **read only their own row** and **update only `full_name` and `phone`**.
- Logged-out visitors can't read `users` at all.
- The backend's service-role client (`core/supabase_admin.get_supabase_admin()`) can do everything. Use it only on the server.
- If your module needs, e.g., vendor names shown to students, read them through the backend, or add your own narrowly-scoped policy (please tell Module 1 first).

### Frontend
- Tabs, landing page and allowed routes per role are in `src/lib/roles.js`. Add any new role-specific route there.
- `useAuth()` from `src/context/AuthContext.js` → `{ user, profile, signOut, refreshProfile, ... }`; `profile.role`, `profile.verification_status`.
- `apiRequest(path, { method, body })` from `src/lib/api.js` calls the backend with the user's token.
- Add your screens inside the logged-in branch of `src/navigation/AppNavigator.js`, in `src/screens/<your-module>/`.
- Reusable UI: `Screen`, `FormInput`, `PrimaryButton`, `MessageBanner`, `StatusBadge`, `FilterChips` in `src/components/`; colours in `src/theme.js`.

---

## 5. Testing

End-to-end test (creates 3 temporary `munchi-e2e-…` accounts, runs 43 checks against the real Supabase project, then deletes them):
```powershell
cd backend
.venv\Scripts\activate
python tests/e2e_module1.py
```
Lint: `npx expo lint` (frontend).

---

## 6. Notes for the team

**Module 2 (deals):**
- `/deals` endpoints currently need **no login**, so anyone can create or delete deals. Suggest `Depends(require_role("vendor", "admin"))` on create/update/delete, and checking that the vendor owns the deal (`vendors.owner_id == user.id`).
- `deals.py` uses `SUPABASE_KEY` (publishable). Once RLS policies are tightened, server-side writes will need the service-role client.

**Known limitations / decisions for later:**
- Anyone can register as a **vendor** without approval. Consider an admin approval step if fake vendors become a problem.
- **No account deletion** and **no role changes** in the app, on purpose. Deleting a user cascades to their verification requests. Check the effect on `vendors` and `redemptions` before adding it.
- A suspended user can still enter a correct password at Supabase's login, but the app immediately logs them out and the backend refuses them.
- Email changes aren't supported in the app. The verification check always uses the account's current confirmed email.
- Supabase's built-in email sender allows only a few emails per hour. Use **Authentication → Users → Add user → Auto Confirm** for test accounts.
- The admin user counts include accounts that haven't confirmed their email yet.
