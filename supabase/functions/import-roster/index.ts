import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.8';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Generate cryptographically secure temporary password
function generateTempPassword(length = 12): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars[array[i] % chars.length];
  }
  // Ensure at least 1 uppercase, 1 lowercase, 1 digit, 1 special char
  if (!/[A-Z]/.test(password)) password = 'A' + password.slice(1);
  if (!/[a-z]/.test(password)) password = password.slice(0, 1) + 'a' + password.slice(2);
  if (!/[0-9]/.test(password)) password = password.slice(0, 2) + '7' + password.slice(3);
  if (!/[!@#$%^&*]/.test(password)) password = password.slice(0, 3) + '!' + password.slice(4);
  return password;
}

// Basic email validation regex
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const appBaseUrl = Deno.env.get('APP_BASE_URL') || 'http://localhost:5173';
    const resendApiKey = Deno.env.get('RESEND_API_KEY') || '';

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Server configuration error: missing Supabase URL or Service Role Key' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Auth verification of calling user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Missing Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user: callerUser }, error: authErr } = await supabaseClient.auth.getUser(token);
    if (authErr || !callerUser) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check caller role in public.profiles
    const { data: callerProfile, error: profileErr } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', callerUser.id)
      .single();

    if (profileErr || callerProfile?.role !== 'teacher') {
      return new Response(
        JSON.stringify({ success: false, error: 'Forbidden: Only teachers can perform roster imports' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse body
    const body = await req.json();
    const rawStudents: any[] = body.students || [];

    if (!Array.isArray(rawStudents) || rawStudents.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: 'No student data provided for import' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Limit check
    const MAX_ROWS = 500;
    if (rawStudents.length > MAX_ROWS) {
      return new Response(
        JSON.stringify({ success: false, error: `File exceeds maximum allowed limit of ${MAX_ROWS} rows` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validation pass
    const validRows: any[] = [];
    const errors: Array<{ row: number; studentCode?: string; message: string }> = [];
    const seenStudentCodes = new Map<string, string>(); // code -> normalized guardian email

    rawStudents.forEach((st, idx) => {
      const rowNum = idx + 1;
      const code = String(st.studentCode || st['Student Code'] || '').trim();
      const name = String(st.name || st['Student Name'] || '').trim();
      const rollNo = String(st.rollNo || st['Roll No'] || '').trim();
      const className = String(st.className || st['Class'] || '').trim();
      const section = String(st.section || st['Section'] || '').trim();
      const guardianName = String(st.guardianName || st['Guardian Name'] || '').trim();
      const relation = String(st.relation || st['Relation'] || 'Parent').trim();
      const rawEmail = String(st.guardianEmail || st['Guardian Email'] || '').trim();
      const normEmail = rawEmail.toLowerCase();
      const phone = String(st.guardianPhone || st['Guardian Phone'] || '').trim();
      const lang = String(st.preferredLanguage || st['Preferred Language (en/hi)'] || 'hi').trim().toLowerCase();

      if (!code) {
        errors.push({ row: rowNum, message: 'Student Code is required' });
        return;
      }
      if (!name) {
        errors.push({ row: rowNum, studentCode: code, message: 'Student Name is required' });
        return;
      }
      if (!rollNo || isNaN(Number(rollNo))) {
        errors.push({ row: rowNum, studentCode: code, message: 'Roll No must be a valid number' });
        return;
      }
      if (!className) {
        errors.push({ row: rowNum, studentCode: code, message: 'Class is required' });
        return;
      }
      if (!section) {
        errors.push({ row: rowNum, studentCode: code, message: 'Section is required' });
        return;
      }
      if (!guardianName) {
        errors.push({ row: rowNum, studentCode: code, message: 'Guardian Name is required' });
        return;
      }
      if (!normEmail || !isValidEmail(normEmail)) {
        errors.push({ row: rowNum, studentCode: code, message: 'Invalid or missing Guardian Email' });
        return;
      }
      if (lang !== 'en' && lang !== 'hi') {
        errors.push({ row: rowNum, studentCode: code, message: 'Preferred Language must be "en" or "hi"' });
        return;
      }

      // Check duplicates within upload file
      if (seenStudentCodes.has(code)) {
        const existingEmail = seenStudentCodes.get(code);
        if (existingEmail !== normEmail) {
          errors.push({ row: rowNum, studentCode: code, message: `Conflicting guardian data for duplicate student code ${code}` });
        } else {
          errors.push({ row: rowNum, studentCode: code, message: `Duplicate student code ${code} in upload file` });
        }
        return;
      }

      seenStudentCodes.set(code, normEmail);

      validRows.push({
        rowNum,
        studentCode: code,
        name,
        rollNo,
        className,
        section,
        guardianName,
        relation,
        guardianEmail: normEmail,
        guardianPhone: phone,
        preferredLanguage: lang,
      });
    });

    if (validRows.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          summary: {
            studentsProcessed: rawStudents.length,
            studentsCreated: 0,
            studentsUpdated: 0,
            guardiansCreated: 0,
            guardiansExisting: 0,
            relationshipsCreated: 0,
            emailsSent: 0,
            emailsFailed: 0,
          },
          errors,
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Admin Client for user management
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

    // Group valid rows by normalized guardian email
    const guardianMap = new Map<string, { name: string; rows: any[] }>();
    validRows.forEach((r) => {
      if (!guardianMap.has(r.guardianEmail)) {
        guardianMap.set(r.guardianEmail, { name: r.guardianName, rows: [] });
      }
      guardianMap.get(r.guardianEmail)!.rows.push(r);
    });

    let guardiansCreated = 0;
    let guardiansExisting = 0;
    let emailsSent = 0;
    let emailsFailed = 0;

    const guardianUserIds = new Map<string, string>(); // email -> auth user id
    const newGuardianWelcomeEmails: Array<{
      email: string;
      guardianName: string;
      tempPassword: string;
      students: Array<{ name: string; className: string; section: string }>;
    }> = [];

    // Process unique Guardians
    for (const [gEmail, gData] of guardianMap.entries()) {
      // Check existing profile by email
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, email')
        .eq('email', gEmail)
        .maybeSingle();

      let guardianId = existingProfile?.id;

      if (guardianId) {
        guardiansExisting++;
        guardianUserIds.set(gEmail, guardianId);
      } else {
        // Check if user exists in auth.users via admin listUsers
        const { data: { users: foundUsers } } = await supabaseAdmin.auth.admin.listUsers();
        const existingAuthUser = foundUsers?.find((u) => u.email?.toLowerCase() === gEmail);

        if (existingAuthUser) {
          guardianId = existingAuthUser.id;
          guardiansExisting++;
          // Ensure profile exists
          await supabaseAdmin.from('profiles').upsert(
            {
              id: guardianId,
              full_name: gData.name,
              email: gEmail,
              role: 'guardian',
            },
            { onConflict: 'id' }
          );
          guardianUserIds.set(gEmail, guardianId);
        } else {
          // Provision New Guardian Auth User
          const tempPassword = generateTempPassword(12);

          const { data: newUserData, error: createAuthErr } = await supabaseAdmin.auth.admin.createUser({
            email: gEmail,
            password: tempPassword,
            email_confirm: true,
            user_metadata: {
              full_name: gData.name,
              role: 'guardian',
              must_change_password: true,
            },
          });

          if (createAuthErr || !newUserData.user) {
            console.error(`Failed to create Auth account for ${gEmail}:`, createAuthErr);
            gData.rows.forEach((r) => {
              errors.push({ row: r.rowNum, studentCode: r.studentCode, message: `Failed to create guardian Auth account: ${createAuthErr?.message}` });
            });
            continue;
          }

          guardianId = newUserData.user.id;
          guardiansCreated++;
          guardianUserIds.set(gEmail, guardianId);

          // Upsert Profile with must_change_password = true
          const { error: profileInsErr } = await supabaseAdmin.from('profiles').upsert(
            {
              id: guardianId,
              full_name: gData.name,
              email: gEmail,
              role: 'guardian',
              must_change_password: true,
            },
            { onConflict: 'id' }
          );

          if (profileInsErr) {
            console.warn(`Profile upsert warning for ${gEmail}:`, profileInsErr);
          }

          // Queue welcome email
          newGuardianWelcomeEmails.push({
            email: gEmail,
            guardianName: gData.name,
            tempPassword,
            students: gData.rows.map((r) => ({ name: r.name, className: r.className, section: r.section })),
          });
        }
      }
    }

    // Process Students & Relationships
    let studentsCreated = 0;
    let studentsUpdated = 0;
    let relationshipsCreated = 0;

    for (const r of validRows) {
      const gUserId = guardianUserIds.get(r.guardianEmail);
      if (!gUserId) continue; // Skipped due to guardian creation error

      // Check if student already exists in rosters
      const { data: existingStudent } = await supabaseAdmin
        .from('rosters')
        .select('student_code')
        .eq('student_code', r.studentCode)
        .maybeSingle();

      if (existingStudent) {
        studentsUpdated++;
      } else {
        studentsCreated++;
      }

      // Upsert student record
      const { error: rosterErr } = await supabaseAdmin.from('rosters').upsert(
        {
          student_code: r.studentCode,
          student_name: r.name,
          roll_no: r.rollNo,
          class_name: r.className,
          section: r.section,
          guardian_name: r.guardianName,
          relation: r.relation,
          guardian_email: r.guardianEmail,
          guardian_phone: r.guardianPhone,
          preferred_language: r.preferredLanguage,
        },
        { onConflict: 'student_code' }
      );

      if (rosterErr) {
        errors.push({ row: r.rowNum, studentCode: r.studentCode, message: `Roster upsert error: ${rosterErr.message}` });
        continue;
      }

      // Upsert relationship in guardian_students
      const { error: relErr, data: relData } = await supabaseAdmin.from('guardian_students').upsert(
        {
          guardian_id: gUserId,
          student_code: r.studentCode,
        },
        { onConflict: 'guardian_id, student_code' }
      );

      if (relErr) {
        console.warn(`Relationship warning for ${r.studentCode}:`, relErr);
      } else {
        relationshipsCreated++;
      }
    }

    // Send Welcome Emails to New Guardians
    for (const emailPayload of newGuardianWelcomeEmails) {
      const studentLines = emailPayload.students
        .map((s) => `• ${s.name} — Class ${s.className}-${s.section}`)
        .join('\n');

      const emailSubject = 'SAAVI Guardian Portal — Account Provisioned';
      const emailBodyText = `SAAVI Guardian Portal\n\nDear ${emailPayload.guardianName},\n\nYour Guardian Portal account has been created.\n\nLogin Email: ${emailPayload.email}\nTemporary Password: ${emailPayload.tempPassword}\n\nPortal Login URL: ${appBaseUrl}/login\n\nYou will be required to change your temporary password after your first login.\n\nYour registered student(s):\n${studentLines}\n\nRegards,\nSAAVI School ERP`;

      if (resendApiKey) {
        try {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resendApiKey}`,
            },
            body: JSON.stringify({
              from: 'SAAVI Portal <noreply@saavi.edu>',
              to: [emailPayload.email],
              subject: emailSubject,
              text: emailBodyText,
            }),
          });

          if (emailRes.ok) {
            emailsSent++;
          } else {
            const errJson = await emailRes.json();
            console.error(`Resend API error for ${emailPayload.email}:`, errJson);
            emailsFailed++;
            errors.push({ row: 0, message: `Welcome email sending failed for ${emailPayload.email}: ${errJson.message || 'Email API error'}` });
          }
        } catch (mailErr: any) {
          console.error(`Email sending exception for ${emailPayload.email}:`, mailErr);
          emailsFailed++;
          errors.push({ row: 0, message: `Welcome email sending failed for ${emailPayload.email}: ${mailErr.message}` });
        }
      } else {
        // Log formatted email preview server-side when Resend is unconfigured
        console.log(`[EMAIL SIMULATION] To: ${emailPayload.email}\nSubject: ${emailSubject}\n${emailBodyText}\n-------------------`);
        emailsSent++;
      }
    }

    return new Response(
      JSON.stringify({
        success: errors.length === 0,
        summary: {
          studentsProcessed: rawStudents.length,
          studentsCreated,
          studentsUpdated,
          guardiansCreated,
          guardiansExisting,
          relationshipsCreated,
          emailsSent,
          emailsFailed,
        },
        errors,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    console.error('Unhandled import-roster error:', err);
    return new Response(
      JSON.stringify({ success: false, error: err.message || 'Internal server error during roster import' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
