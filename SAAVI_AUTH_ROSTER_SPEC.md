Below is the complete prompt I would give Antigravity. It is deliberately scoped to your **current SAAVI implementation**: Teacher + Guardian, your existing `profiles`, `rosters`, `guardian_students`, and `notices` tables, and the Excel roster upload.

````markdown
# SAAVI — Automated Guardian Provisioning from Roster Upload

## Objective

Implement the complete roster-import workflow for the existing SAAVI application.

The goal is:

```text
Teacher uploads Excel roster
        ↓
Validate roster
        ↓
Identify unique guardians
        ↓
Create Guardian Supabase Auth accounts when required
        ↓
Create/update Guardian profiles
        ↓
Insert/update student roster records
        ↓
Create Guardian ↔ Student relationships
        ↓
Generate temporary credentials for newly created guardians
        ↓
Send each new guardian a welcome email
        ↓
Force temporary-password change on first login
        ↓
Guardian can subsequently use Forgot Password normally
````

The current application already has:

* React/Vite frontend
* Supabase
* Authentication
* `profiles`
* `rosters`
* `guardian_students`
* `notices`
* Teacher and Guardian roles
* Roster upload functionality

Do not redesign the entire application.

Do not introduce additional roles.

Do not introduce multi-tenancy.

Do not create speculative future ERP architecture.

Work with the existing codebase and database schema.

---

# 1. FIRST: INSPECT THE EXISTING PROJECT

Before modifying anything, inspect the existing project.

Specifically inspect:

```text
src/
src/components/
src/services/
src/pages/
src/context/
src/lib/
supabase_schema.sql
package.json
.env.example
```

Also inspect the existing implementation of:

```text
RosterUploader
rosterService
authentication
profiles
rosters
guardian_students
notices
Supabase client
routing
```

Do not assume table structures.

Do not recreate existing tables blindly.

Do not duplicate existing functionality.

First determine:

1. What columns currently exist in `profiles`
2. What columns currently exist in `rosters`
3. What columns currently exist in `guardian_students`
4. What columns currently exist in `notices`
5. Existing foreign keys
6. Existing unique constraints
7. Existing RLS policies
8. Existing authentication implementation
9. Existing roster-upload implementation
10. Existing environment variable names

Then implement the required changes against the existing schema.

---

# 2. CURRENT USER ROLES

The application currently has exactly two roles:

```text
teacher
guardian
```

Do not add:

```text
admin
principal
student
accountant
coordinator
super_admin
```

Do not create a role-selection dropdown.

A user's role comes from:

```text
auth.users
      ↓
profiles
      ↓
profiles.role
```

---

# 3. EXISTING DATABASE TABLES

Use these existing application tables:

```text
profiles
rosters
guardian_students
notices
```

Supabase Auth manages:

```text
auth.users
auth.identities
```

Do NOT manually insert into:

```text
auth.users
auth.identities
```

Use Supabase Auth's server-side Admin API from a trusted Edge Function for creating Guardian accounts.

Never expose the Supabase service-role key to the browser.

---

# 4. ROSTER EXCEL FORMAT

The current roster Excel template contains these columns:

```text
Student Code
Student Name
Roll No
Class
Section
Guardian Name
Relation
Guardian Email
Guardian Phone
Preferred Language (en/hi)
```

The importer must support this exact column structure.

Do not silently rename columns.

Do not rely on column position alone.

Validate the header names.

---

# 5. ROSTER IMPORT FLOW

The final workflow must be:

```text
Teacher
   ↓
Roster Upload UI
   ↓
Excel file
   ↓
Frontend validation
   ↓
Send validated data to Supabase Edge Function
   ↓
import-roster
   ↓
Database transaction / controlled processing
   ↓
Guardian provisioning
   ↓
Student upsert
   ↓
Guardian-student relationship upsert
   ↓
Welcome email for newly created Guardians
   ↓
Import result returned to Teacher
```

The browser must NOT create Supabase Auth users directly.

---

# 6. CREATE A SUPABASE EDGE FUNCTION

Create:

```text
supabase/functions/import-roster/index.ts
```

Use the Edge Function as the secure server-side boundary for roster provisioning.

The function is responsible for:

```text
1. Authentication/authorization of the caller
2. Validating the uploaded roster data
3. Detecting duplicate guardians
4. Creating Auth users when necessary
5. Creating/updating profiles
6. Creating/updating roster records
7. Creating Guardian ↔ Student relationships
8. Sending welcome emails
9. Returning a structured import result
```

---

# 7. AUTHORIZATION OF THE EDGE FUNCTION

Only authenticated Teachers can invoke the roster-import operation.

The function must:

```text
Request
   ↓
Verify authenticated Supabase user
   ↓
Load public.profiles for auth.uid()
   ↓
Verify role = 'teacher'
   ↓
Allow import
```

If:

```text
not authenticated
```

return an appropriate unauthorized response.

If:

```text
authenticated but role != teacher
```

return an appropriate forbidden response.

Guardians must never be able to invoke the roster-import operation.

Do not rely solely on hiding the upload button in React.

The Edge Function itself must enforce Teacher authorization.

---

# 8. SERVICE ROLE KEY

The Edge Function may use the Supabase service-role key for privileged operations.

However:

```text
SUPABASE_SERVICE_ROLE_KEY
```

must exist only inside the Edge Function/server-side environment.

NEVER:

* put it in `.env` used by Vite
* prefix it with `VITE_`
* import it into React
* expose it in browser JavaScript
* commit it to GitHub
* display it in logs

The frontend may only use the public/publishable Supabase key.

---

# 9. GUARDIAN IDENTIFICATION

The primary identifier for a Guardian must be:

```text
Guardian Email
```

Treat the email case-insensitively.

Before processing:

```text
Sunita.Sharma@example.com
```

normalize it to:

```text
sunita.sharma@example.com
```

Trim whitespace.

Do not identify Guardians solely by:

```text
Guardian Name
Guardian Phone
```

because multiple people may have the same name or phone formatting may vary.

---

# 10. MULTIPLE CHILDREN / SAME GUARDIAN

This is a critical requirement.

If the Excel contains:

```text
Aarav Sharma
Guardian: Sunita Sharma
Email: sunita.sharma@example.com

Anaya Sharma
Guardian: Sunita Sharma
Email: sunita.sharma@example.com

Vihaan Sharma
Guardian: Sunita Sharma
Email: sunita.sharma@example.com
```

the system must create:

```text
ONE Guardian Auth account
ONE Guardian profile
THREE student records
THREE guardian_students relationships
```

NOT:

```text
3 Guardian accounts
```

The Guardian should log in once and be associated with all applicable children.

---

# 11. EXISTING GUARDIAN DETECTION

For each unique normalized Guardian Email:

```text
Check whether a Guardian Auth account already exists.
```

There are two cases.

## Case A — Guardian already exists

If:

```text
guardian@example.com
```

already has a Guardian account:

```text
DO NOT
- create another Auth user
- generate another password
- send another initial welcome email
- reset their password
```

Instead:

```text
Use existing auth user
      ↓
Use existing profile
      ↓
Add/update student relationships
```

---

## Case B — Guardian does not exist

Create a new Supabase Auth user.

The user must receive:

```text
email
temporary password
```

The account role must become:

```text
guardian
```

---

# 12. TEMPORARY PASSWORD

For newly created Guardian accounts, generate a cryptographically secure random temporary password.

Do NOT use predictable passwords such as:

```text
12345678
guardian123
school@123
StudentName123
PhoneNumber
EmailAddress
```

Do not derive the password from student information.

Use a secure random generator appropriate for the Edge Function runtime.

The temporary password must:

* be sufficiently long
* contain a strong combination of characters
* be generated server-side
* exist only for the provisioning process
* never be stored in the database in plaintext

IMPORTANT:

Do NOT create a column such as:

```text
temporary_password
password
guardian_password
```

in `profiles`.

Supabase Auth must own password storage.

---

# 13. FORCE PASSWORD CHANGE

Add or adapt a field in `profiles`:

```text
must_change_password boolean
```

If the field does not exist, add it.

For a newly created Guardian:

```text
must_change_password = true
```

For an existing Guardian:

```text
Do not change the existing value automatically.
```

The temporary password must never be stored in `profiles`.

---

# 14. FIRST LOGIN FLOW

When a newly provisioned Guardian logs in:

```text
Email
+
Temporary Password
        ↓
Supabase Auth
        ↓
Successful authentication
        ↓
Load profiles
        ↓
must_change_password = true
        ↓
Redirect to Change Password page
```

The Guardian must not be allowed to use the normal Guardian dashboard until the temporary password has been changed.

---

# 15. CHANGE PASSWORD PAGE

Create/adapt:

```text
/change-password
```

The page should contain:

```text
Create New Password

New Password
[________________]

Confirm New Password
[________________]

[ Change Password ]
```

Validate:

```text
password is not empty
password meets minimum strength requirements
password confirmation matches
```

Use Supabase Auth's authenticated password update mechanism.

After successful password change:

```text
profiles.must_change_password = false
```

Then redirect the Guardian to:

```text
/guardian
```

---

# 16. FORGOT PASSWORD

The existing:

```text
Forgot password?
```

functionality must remain.

The flow must be:

```text
Guardian
   ↓
Forgot password
   ↓
Enter email
   ↓
Supabase password recovery
   ↓
Recovery email
   ↓
Set new password
```

Do not replace this with a custom password-reset system.

Do not store reset passwords in the application database.

---

# 17. PROFILE CREATION

When a new Guardian Auth user is created:

```text
auth.users
```

must correspond to:

```text
profiles
```

with:

```text
id = auth.users.id
role = 'guardian'
full_name = Guardian Name
email = normalized Guardian Email
must_change_password = true
```

If `profiles.email` exists, it should be normalized and preferably protected with a uniqueness constraint.

Do not create duplicate Guardian profiles.

---

# 18. STUDENT / ROSTER UPSERT

For each Excel row, create or update the corresponding student roster record.

Use:

```text
Student Code
```

as the unique student identifier.

The importer must not create duplicate students if the same roster is uploaded again.

For example:

```text
STU-5A-001
```

must represent one student.

If the teacher uploads the same student again:

```text
STU-5A-001
```

update the existing record where appropriate rather than inserting a duplicate.

---

# 19. STUDENT DATA

Map the Excel columns into the existing `rosters` table.

Expected conceptual mapping:

```text
Excel                       Database
------------------------------------------------
Student Code          →     student_code
Student Name          →     student_name
Roll No               →     roll_no
Class                 →     class
Section               →     section
Guardian Name         →     guardian_name
Relation              →     relation
Guardian Email        →     guardian_email
Guardian Phone        →     guardian_phone
Preferred Language    →     preferred_language
```

IMPORTANT:

Use the actual existing database column names after inspecting the schema.

Do not assume the names above exactly match the current table.

---

# 20. GUARDIAN-STUDENT RELATIONSHIP

For every student:

```text
Guardian Auth User ID
        +
Student/Roster ID
```

must be inserted into:

```text
guardian_students
```

Conceptually:

```text
guardian_students
----------------------------
guardian_id
student_id
created_at
```

Use the actual existing column names.

---

# 21. DUPLICATE RELATIONSHIP PREVENTION

Add or verify:

```text
UNIQUE(guardian_id, student_id)
```

on the relationship table.

If the relationship already exists:

```text
DO NOT INSERT ANOTHER ROW
```

Example:

```text
Sunita → Aarav
```

must remain one relationship even if the teacher uploads the Excel 10 times.

---

# 22. IMPORTANT EXAMPLE

Given this roster:

```text
Student Code | Student | Guardian Email
-----------------------------------------
STU001       | Aarav   | sunita@example.com
STU002       | Anaya   | sunita@example.com
STU003       | Vihaan  | sunita@example.com
STU004       | Riya    | rajesh@example.com
STU005       | Rohan   | rajesh@example.com
```

The result must be:

```text
AUTH USERS

sunita@example.com
rajesh@example.com
```

Exactly 2 Guardian accounts.

Profiles:

```text
Sunita → guardian
Rajesh → guardian
```

Students:

```text
Aarav
Anaya
Vihaan
Riya
Rohan
```

Relationships:

```text
Sunita → Aarav
Sunita → Anaya
Sunita → Vihaan

Rajesh → Riya
Rajesh → Rohan
```

---

# 23. WELCOME EMAIL

For every NEW Guardian account only, send a welcome email.

Do NOT send an initial credential email to existing Guardians during subsequent roster uploads.

The email should contain:

```text
SAAVI Guardian Portal

Dear [Guardian Name],

Your Guardian Portal account has been created.

Login Email:
[Guardian Email]

Temporary Password:
[Temporary Password]

Portal:
[SAAVI Login URL]

You will be required to change your temporary password
after your first login.

Your registered student(s):

• [Student Name] — Class [Class]-[Section]
• [Student Name] — Class [Class]-[Section]

Regards,
SAAVI School ERP
```

---

# 24. EMAIL PROVIDER

Use a transactional email provider through the Edge Function.

Do not attempt to send email directly from the React browser.

Prefer an existing configured email provider if the project already has one.

If no provider is configured, structure the email service behind a small server-side function/service so it can be configured securely.

The frontend must never contain email-provider secret keys.

---

# 25. EMAIL FAILURE HANDLING

Do NOT treat:

```text
database import succeeded
```

and:

```text
email sent
```

as the same operation.

If:

```text
Guardian account created
database records created
email failed
```

the import must not silently claim that everything succeeded.

Return a result such as:

```text
Created Guardian account
Created student
Created relationship
Email delivery failed
```

The Teacher must be able to see which rows/Guardians require attention.

Do not create duplicate Auth users merely because email delivery failed.

On a later retry, detect that the Guardian already exists.

---

# 26. IMPORT RESULT

The Edge Function should return structured results.

For example:

```json
{
  "success": true,
  "summary": {
    "studentsProcessed": 25,
    "studentsCreated": 25,
    "studentsUpdated": 0,
    "guardiansCreated": 16,
    "guardiansExisting": 0,
    "relationshipsCreated": 25,
    "emailsSent": 16,
    "emailsFailed": 0
  },
  "errors": []
}
```

If errors exist:

```json
{
  "success": false,
  "summary": {},
  "errors": [
    {
      "row": 17,
      "studentCode": "STU-8B-011",
      "message": "Guardian email is invalid"
    }
  ]
}
```

Use a useful structure rather than displaying raw server errors.

---

# 27. VALIDATION BEFORE DATABASE CHANGES

Validate the entire Excel dataset before beginning the import where practical.

Validate:

### Student Code

Required.

Must be unique within the uploaded file.

### Student Name

Required.

### Roll No

Required.

Must be a valid number.

### Class

Required.

### Section

Required.

### Guardian Name

Required.

### Guardian Email

Required.

Must be a valid email format.

### Guardian Phone

Validate according to the application's current requirements.

### Preferred Language

Only:

```text
en
hi
```

unless the existing application explicitly supports additional values.

---

# 28. DUPLICATES WITHIN THE UPLOAD

Detect duplicate student codes:

```text
STU001
STU001
```

and report them before importing.

Also detect conflicting Guardian information.

Example:

```text
STU001 → guardian@example.com
STU002 → guardian@example.com
```

This is valid.

But if the same student code appears with different guardian information:

```text
STU001 → guardian1@example.com
STU001 → guardian2@example.com
```

treat it as a data conflict.

Do not silently overwrite the relationship.

Return a validation error.

---

# 29. DATABASE CONSTRAINTS

Inspect the current schema and add only necessary constraints.

Recommended:

```text
profiles.email
    UNIQUE

rosters.student_code
    UNIQUE

guardian_students(guardian_id, student_id)
    UNIQUE
```

Use foreign keys wherever appropriate.

For example:

```text
profiles.id
    → auth.users.id
```

and:

```text
guardian_students.guardian_id
    → profiles.id

guardian_students.student_id
    → rosters.id
```

Use the actual current column names.

---

# 30. TRANSACTION / PARTIAL FAILURE

Avoid creating half-imported data.

Where practical, structure the database operations so that a failed student/relationship operation does not leave inconsistent records.

However, recognize that:

```text
Auth user creation
```

and:

```text
database transaction
```

are different systems.

Design explicit error handling for this boundary.

If an Auth user is created but a later database operation fails:

* do not create a second Auth account on retry
* detect the existing user
* reconcile the missing profile/relationship
* report the failed record clearly

The import must be safe to retry.

---

# 31. IDEMPOTENCY

This is a major requirement.

Uploading the same Excel file twice must NOT produce:

```text
duplicate Guardians
duplicate Students
duplicate Guardian profiles
duplicate Guardian-Student relationships
duplicate welcome emails
```

The system should behave approximately like:

### First upload

```text
25 students
16 new Guardians
25 relationships
16 welcome emails
```

### Second upload

```text
25 existing students
16 existing Guardians
0 new Guardians
0 duplicate relationships
0 initial welcome emails
```

---

# 32. GUARDIAN PORTAL DATA ACCESS

After login, a Guardian must only be able to access information permitted to Guardians.

The Guardian should be able to access:

```text
Their announcements
```

and, where the existing application requires it:

```text
Their own associated student information
```

Do NOT give a Guardian unrestricted access to the complete `rosters` table.

The Guardian's student access must be based on:

```text
auth.uid()
    ↓
profiles
    ↓
guardian_students
    ↓
rosters
```

---

# 33. RLS — PROFILES

Ensure Row Level Security is enabled.

Guardians must not be able to change:

```text
role
email
id
```

through normal client-side operations.

A Guardian must never be able to turn:

```text
role = guardian
```

into:

```text
role = teacher
```

---

# 34. RLS — ROSTERS

Teachers:

```text
SELECT
INSERT
UPDATE
DELETE
```

Guardians:

Only access records explicitly associated with them if the current application requires student information.

Do not grant:

```text
SELECT *
FROM rosters
```

to every Guardian.

---

# 35. RLS — GUARDIAN_STUDENTS

Guardians should only be able to see relationships where:

```text
guardian_id = auth.uid()
```

Teachers can manage relationships according to the existing Teacher permissions.

Do not allow a Guardian to create a relationship linking themselves to an arbitrary student.

---

# 36. RLS — NOTICES

Teacher:

```text
SELECT
INSERT
UPDATE
DELETE
```

Guardian:

```text
SELECT
```

only.

The database must enforce this.

Hiding buttons in React is not sufficient.

---

# 37. TEACHER UI

Keep the existing Teacher interface.

The roster upload should provide:

```text
Upload Roster
```

After upload, show:

```text
Import successful

Students created: 25
Students updated: 0

Guardians created: 16
Existing Guardians: 0

Relationships created: 25

Welcome emails sent: 16
```

For a subsequent upload:

```text
Students created: 0
Students updated: 25

Guardians created: 0
Existing Guardians: 16

Relationships created: 0

Welcome emails sent: 0
```

---

# 38. ERROR UI

If import errors occur, show them clearly.

Example:

```text
Roster import completed with errors

Successful:
23 students

Failed:
2 rows

Row 17
Student: Sara Khan
Error: Invalid guardian email

Row 21
Student: Dev Malhotra
Error: Duplicate student code
```

Do not expose stack traces to the Teacher.

Log technical details server-side where appropriate.

---

# 39. GUARDIAN LOGIN

The Guardian login remains:

```text
Email
Password
```

Do not create:

```text
Guardian ID
Password
```

unless the existing architecture specifically requires a separate identifier.

The Guardian's email is their login identifier.

---

# 40. GUARDIAN FIRST LOGIN

Example:

```text
Guardian receives:

Email:
sunita@example.com

Temporary password:
random generated value
```

They log in:

```text
/login
```

Supabase authenticates them.

Application loads:

```text
profiles.must_change_password = true
```

Then:

```text
/change-password
```

After password change:

```text
must_change_password = false
```

Then:

```text
/guardian
```

---

# 41. PASSWORD STORAGE RULE

This requirement is absolute:

NEVER store:

```text
temporary_password
password
plain_password
guardian_password
```

in:

```text
profiles
rosters
guardian_students
```

or any other application table.

Supabase Auth owns password storage.

---

# 42. DO NOT CREATE A CUSTOM AUTH SYSTEM

Do not implement:

```text
custom password hashing
custom login verification
custom session tokens
custom JWT generation
custom password database
```

Use Supabase Auth.

---

# 43. ENVIRONMENT VARIABLES

Inspect the existing `.env.example`.

Keep the current Supabase frontend variables.

If required, use something conceptually equivalent to:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

For the Edge Function, use server-side secrets.

Do not expose service-role credentials to Vite.

Update `.env.example` with variable names only.

Never add actual secrets.

---

# 44. EMAIL SECRETS

If using an email provider such as Resend, the secret must be configured as an Edge Function secret.

For example:

```text
RESEND_API_KEY
```

Do NOT use:

```text
VITE_RESEND_API_KEY
```

Do not expose the email provider API key in the frontend.

---

# 45. EXISTING AUTHENTICATION

Do not replace the current authentication implementation unnecessarily.

Inspect the existing:

```text
AuthContext
authService
Login
ProtectedRoute
role handling
```

and integrate the new functionality into it.

The existing Teacher login must continue working.

The existing Guardian login must continue working.

---

# 46. EXISTING PROFILE TABLE

The current `profiles` table already contains fields similar to:

```text
id
full_name
role
created_at
email
```

Use the existing table.

If `must_change_password` does not exist, add it.

Do not create:

```text
guardian_profiles
teacher_profiles
```

unless the existing architecture already requires them.

---

# 47. ROSTER TABLE

Use the existing `rosters` table.

Do not create:

```text
students
student_records
student_master
```

as duplicate tables unless inspection proves that the current architecture needs a migration.

The goal is to improve the existing system, not duplicate it.

---

# 48. GUARDIAN_STUDENTS TABLE

Use the existing:

```text
guardian_students
```

table.

Inspect its current foreign keys and columns.

Adapt the import implementation to the existing schema.

If it lacks a uniqueness constraint for:

```text
guardian_id + student_id
```

add one.

---

# 49. DATABASE MIGRATION

Create a proper Supabase migration for required schema changes.

Do not rely only on manually editing the Supabase Dashboard.

The migration should contain required changes such as:

```text
must_change_password
unique constraints
foreign keys
RLS policies
```

Keep the schema reproducible.

Update:

```text
supabase_schema.sql
```

if this project currently uses that file as its schema representation.

---

# 50. EMAIL CONTENT

The email should be professional and simple.

Include:

```text
SAAVI School ERP
Guardian Portal Access
```

Then:

```text
Dear [Guardian Name],

Your SAAVI Guardian Portal account has been created.

Login Email:
[email]

Temporary Password:
[temporary password]

Login:
[production URL]

You will be required to change your password after your first login.

Registered student(s):
[student list]

If you did not expect this email, please contact your school.

Regards,
SAAVI School ERP
```

Do not include unnecessary technical information.

---

# 51. PRODUCTION LOGIN URL

Do not hardcode:

```text
http://localhost:3000
```

into emails.

Use a configurable application URL.

For example, the Edge Function can use an environment variable such as:

```text
APP_BASE_URL
```

Production:

```text
https://your-production-domain.com
```

Development can use an appropriate development URL if necessary.

---

# 52. IMPORT SECURITY

The roster import endpoint must only be callable by authorized Teachers.

Do not assume that because the Teacher UI hides the button, the endpoint is secure.

A malicious user could manually call:

```text
supabase.functions.invoke('import-roster')
```

Therefore the Edge Function itself must verify:

```text
authenticated
+
profiles.role = teacher
```

before performing any provisioning.

---

# 53. IMPORT LIMITS

Add sensible validation limits.

For example:

```text
Maximum file size
Maximum number of rows
Maximum number of columns
```

Do not allow an accidentally huge file to create thousands of accounts.

Choose reasonable values based on the current MVP.

Do not over-engineer this.

---

# 54. LOGGING

Log enough information to diagnose import failures.

Do NOT log:

```text
temporary passwords
Supabase service-role keys
email provider API keys
passwords
```

Safe logging examples:

```text
Import started by teacher UUID
Rows received: 25
New guardians: 16
Existing guardians: 0
Students created: 25
Relationships created: 25
Emails sent: 16
```

---

# 55. TESTING

Test the complete workflow with the supplied 25-student roster.

Expected conceptual result:

```text
25 students
multiple shared guardians
some guardians with 1 child
some guardians with 2 children
some guardians with 3 children
twins in the same division
students across different classes
```

Verify that shared Guardian emails produce one Guardian account.

---

# 56. TEST CASE — FIRST IMPORT

Upload the 25-student roster.

Expected:

```text
25 student records
16 unique Guardian accounts
16 Guardian profiles
25 guardian_students relationships
16 welcome emails
```

Do not assume the exact Guardian count if the current spreadsheet differs; calculate it from the actual uploaded data.

---

# 57. TEST CASE — SECOND IMPORT

Upload the exact same file again.

Expected:

```text
No duplicate students
No duplicate Guardians
No duplicate profiles
No duplicate relationships
No duplicate initial welcome emails
```

Existing Guardian passwords must remain unchanged.

---

# 58. TEST CASE — ADD NEW CHILD

Modify the roster to add another student using an existing Guardian email.

Example:

```text
New Student
Guardian:
sunita.sharma@example.com
```

Expected:

```text
No new Auth user
No new profile
New student record
New guardian_students relationship
No new welcome email
```

---

# 59. TEST CASE — NEW GUARDIAN

Add a student with a new Guardian email.

Expected:

```text
New Auth user
New profile
role = guardian
must_change_password = true
New student
New guardian_students relationship
Welcome email
```

---

# 60. TEST CASE — GUARDIAN LOGIN

Use the temporary credentials from the welcome email.

Expected:

```text
Login successful
↓
Change Password
↓
New password saved
↓
must_change_password = false
↓
Guardian Dashboard
```

---

# 61. TEST CASE — MULTIPLE CHILDREN

Log in as a Guardian who has three children.

Expected:

```text
ONE login
ONE profile
THREE associated students
```

Do not create three Guardian accounts.

---

# 62. TEST CASE — GUARDIAN SECURITY

Log in as a Guardian.

Attempt to:

```text
Create notice
Edit notice
Delete notice
Upload roster
Modify another student's record
Modify own role
Access another Guardian's student
```

Expected:

```text
DENIED
```

The denial must be enforced by the database/RLS where applicable, not just the UI.

---

# 63. TEST CASE — TEACHER SECURITY

Log in as Teacher.

Expected:

```text
Roster upload ✓
Student management ✓
Announcement creation ✓
Announcement editing ✓
Announcement deletion ✓
Announcement viewing ✓
```

---

# 64. BUILD VERIFICATION

After implementation run:

```bash
npm run dev
```

Then:

```bash
npm run build
```

Fix all:

```text
TypeScript errors
JavaScript errors
ESLint errors
Supabase errors
routing errors
import errors
build errors
```

Do not leave the project in a broken state.

---

# 65. IMPORTANT IMPLEMENTATION RULES

Do NOT:

```text
❌ Create Auth users from React
❌ Store passwords in profiles
❌ Store temporary passwords in rosters
❌ Expose service-role keys
❌ Allow Guardian role selection during signup
❌ Create duplicate Guardian accounts
❌ Send repeated welcome emails on every roster upload
❌ Give Guardians unrestricted roster access
❌ Rely only on frontend authorization
❌ Create duplicate tables
❌ Replace the existing authentication unnecessarily
❌ Introduce future roles
❌ Introduce multi-tenancy
❌ Redesign unrelated UI
```

DO:

```text
✓ Use Supabase Auth
✓ Use Edge Functions for privileged provisioning
✓ Use existing profiles table
✓ Use existing rosters table
✓ Use existing guardian_students table
✓ Use existing notices table
✓ Identify Guardians by normalized email
✓ Generate secure temporary passwords server-side
✓ Never store temporary passwords
✓ Force first-login password change
✓ Support Forgot Password
✓ Use RLS
✓ Prevent duplicate students
✓ Prevent duplicate Guardians
✓ Prevent duplicate relationships
✓ Make roster imports safely repeatable
✓ Return useful import results
✓ Keep existing Teacher functionality working
```

---

# 66. FINAL TARGET ARCHITECTURE

The completed system should work like this:

```text
                    TEACHER
                       │
                       │
                 Upload Excel
                       │
                       ▼
              RosterUploader.jsx
                       │
                       │ validated data
                       ▼
             Supabase Edge Function
                import-roster
                       │
          ┌────────────┼─────────────┐
          │            │             │
          ▼            ▼             ▼
     Guardian       Students     Relationships
     Provisioning    /rosters    guardian_students
          │
          ▼
     Supabase Auth
      auth.users
          │
          ▼
       profiles
          │
          ▼
   must_change_password
          │
          ▼
     Welcome Email
          │
          ▼
       GUARDIAN
          │
          ▼
        Login
          │
          ▼
  Change Temporary Password
          │
          ▼
   Guardian Dashboard
          │
          ▼
     Announcements
```

---

# 67. SUCCESS CRITERIA

Consider this implementation complete only when all of the following are true:

* [ ] Teacher can upload the existing Excel roster.
* [ ] Excel headers are validated.
* [ ] Invalid rows are reported.
* [ ] Student codes are deduplicated.
* [ ] Guardian emails are normalized.
* [ ] Shared Guardian emails result in one Guardian account.
* [ ] New Guardians receive Supabase Auth accounts.
* [ ] Temporary passwords are generated securely.
* [ ] Temporary passwords are never stored in the database.
* [ ] Guardian profiles are automatically created.
* [ ] Guardian role is automatically set to `guardian`.
* [ ] `must_change_password` is automatically set for new Guardians.
* [ ] Students are inserted/updated in `rosters`.
* [ ] `guardian_students` relationships are created.
* [ ] Duplicate relationships are prevented.
* [ ] Existing Guardians are not recreated.
* [ ] Existing Guardian passwords are not changed during roster import.
* [ ] Existing Guardians do not receive duplicate welcome emails.
* [ ] New Guardians receive welcome emails.
* [ ] Email failures are reported without creating duplicate accounts.
* [ ] New Guardians are forced to change their temporary password.
* [ ] Forgot Password works normally afterward.
* [ ] Guardians cannot create/edit/delete notices.
* [ ] Guardians cannot access the complete roster.
* [ ] Teachers retain roster-management permissions.
* [ ] Teachers retain announcement-management permissions.
* [ ] RLS enforces database permissions.
* [ ] Service-role credentials never reach the browser.
* [ ] Re-uploading the same Excel does not create duplicates.
* [ ] `npm run build` succeeds.

---

# FINAL INSTRUCTION

Do not immediately start modifying files.

First inspect the existing implementation and database schema.

Then provide a concise implementation plan identifying:

1. Existing tables that will be reused
2. Columns that need to be added
3. Constraints that need to be added
4. Existing RLS policies that need modification
5. New Edge Function(s) required
6. Existing frontend files that need modification
7. Environment/secrets required

After that, implement the changes.

Do not redesign the application.

Do not create speculative future architecture.

Keep the implementation focused entirely on:

```text
Teacher
   ↓
Roster Upload
   ↓
Guardian Provisioning
   ↓
Student Records
   ↓
Guardian-Student Relationships
   ↓
Welcome Email
   ↓
Guardian First Login
   ↓
Password Change
   ↓
Guardian Portal
```

```
```
