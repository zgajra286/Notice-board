import { supabase, isSupabaseConfigured } from './supabaseClient';
import * as XLSX from 'xlsx';

const LOCAL_STORAGE_ROSTER_KEY = 'saavi_notice_board_students';

export const SAMPLE_TEMPLATE_DATA = [
  {
    'Student Code': 'STU-5A-001',
    'Student Name': 'Aarav Sharma',
    'Roll No': 1,
    'Class': 5,
    'Section': 'A',
    'Guardian Name': 'Sunita Sharma',
    'Relation': 'Mother',
    'Guardian Email': 'sunita.sharma@example.com',
    'Guardian Phone': '9876500001',
    'Preferred Language (en/hi)': 'hi'
  }
];

const DEFAULT_DEMO_STUDENTS = [
  { studentCode: 'STU-5A-001', name: 'Aarav Sharma', rollNo: '1', className: '5', section: 'A', guardianName: 'Sunita Sharma', relation: 'Mother', guardianEmail: 'sunita.sharma@example.com', guardianPhone: '9876500001', preferredLanguage: 'hi' },
  { studentCode: 'STU-5A-002', name: 'Ananya Mehta', rollNo: '2', className: '5', section: 'A', guardianName: 'Rajesh Mehta', relation: 'Father', guardianEmail: 'rajesh.mehta@example.com', guardianPhone: '9876500002', preferredLanguage: 'en' },
  { studentCode: 'STU-5A-003', name: 'Vihaan Kapoor', rollNo: '3', className: '5', section: 'A', guardianName: 'Neha Kapoor', relation: 'Mother', guardianEmail: 'neha.kapoor@example.com', guardianPhone: '9876500003', preferredLanguage: 'en' },
  { studentCode: 'STU-5B-001', name: 'Diya Patel', rollNo: '1', className: '5', section: 'B', guardianName: 'Kiran Patel', relation: 'Mother', guardianEmail: 'kiran.patel@example.com', guardianPhone: '9876500004', preferredLanguage: 'hi' }
];

export function downloadSampleTemplate() {
  const worksheet = XLSX.utils.json_to_sheet(SAMPLE_TEMPLATE_DATA);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Roster');
  XLSX.writeFile(workbook, 'roster-sample-template.xlsx');
}

export async function fetchStudents() {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('rosters')
        .select('*')
        .order('class_name', { ascending: true });

      if (error) throw error;
      if (data) {
        return data.map(s => ({
          studentCode: s.student_code || s.student_id || '',
          name: s.student_name || '',
          rollNo: s.roll_no || '',
          className: s.class_name || '',
          section: s.section || '',
          guardianName: s.guardian_name || '',
          relation: s.relation || '',
          guardianEmail: s.guardian_email || '',
          guardianPhone: s.guardian_phone || '',
          preferredLanguage: s.preferred_language || 'hi'
        }));
      }
    } catch (err) {
      console.warn('Supabase roster fetch error, using local fallback:', err);
    }
  }

  const stored = localStorage.getItem(LOCAL_STORAGE_ROSTER_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    // Standardize object keys if legacy data format exists
    return parsed.map(s => ({
      studentCode: s.studentCode || s.studentId || s['Student Code'] || '',
      name: s.name || s['Student Name'] || '',
      rollNo: s.rollNo || s['Roll No'] || '',
      className: s.className || s['Class'] || '',
      section: s.section || s['Section'] || '',
      guardianName: s.guardianName || s['Guardian Name'] || '',
      relation: s.relation || s['Relation'] || '',
      guardianEmail: s.guardianEmail || s['Guardian Email'] || '',
      guardianPhone: s.guardianPhone || s['Guardian Phone'] || '',
      preferredLanguage: s.preferredLanguage || s['Preferred Language (en/hi)'] || 'hi'
    }));
  }

  localStorage.setItem(LOCAL_STORAGE_ROSTER_KEY, JSON.stringify(DEFAULT_DEMO_STUDENTS));
  return DEFAULT_DEMO_STUDENTS;
}

export async function fetchGuardianChildren(guardianId, guardianEmail) {
  if (isSupabaseConfigured && guardianId) {
    try {
      // Query guardian_students junction table
      const { data: links, error: linkErr } = await supabase
        .from('guardian_students')
        .select('student_code')
        .eq('guardian_id', guardianId);

      if (!linkErr && links && links.length > 0) {
        const codes = links.map(l => l.student_code);
        const { data: students, error: stErr } = await supabase
          .from('rosters')
          .select('*')
          .in('student_code', codes);

        if (!stErr && students) {
          return students.map(s => ({
            studentCode: s.student_code,
            name: s.student_name,
            rollNo: s.roll_no,
            className: s.class_name,
            section: s.section,
            guardianName: s.guardian_name,
            relation: s.relation,
            guardianEmail: s.guardian_email,
            guardianPhone: s.guardian_phone,
            preferredLanguage: s.preferred_language
          }));
        }
      }

      // Fallback query rosters by guardian_email if links not established yet
      if (guardianEmail) {
        const { data: fallbackStudents } = await supabase
          .from('rosters')
          .select('*')
          .ilike('guardian_email', guardianEmail.trim());

        if (fallbackStudents && fallbackStudents.length > 0) {
          return fallbackStudents.map(s => ({
            studentCode: s.student_code,
            name: s.student_name,
            rollNo: s.roll_no,
            className: s.class_name,
            section: s.section,
            guardianName: s.guardian_name,
            relation: s.relation,
            guardianEmail: s.guardian_email,
            guardianPhone: s.guardian_phone,
            preferredLanguage: s.preferred_language
          }));
        }
      }
    } catch (err) {
      console.warn('Failed to fetch guardian children from Supabase:', err);
    }
  }

  // Local storage fallback for demo mode
  const allStudents = await fetchStudents();
  if (guardianEmail) {
    const normEmail = guardianEmail.trim().toLowerCase();
    return allStudents.filter(s => (s.guardianEmail || '').trim().toLowerCase() === normEmail);
  }
  return allStudents;
}

export async function saveSingleStudent(newStudent) {
  const currentStudents = await fetchStudents();

  // Check for duplicate studentCode OR identical row details
  const isDuplicate = currentStudents.some(s => {
    const sCode = (s.studentCode || '').trim().toLowerCase();
    const nCode = (newStudent.studentCode || '').trim().toLowerCase();
    
    const sName = (s.name || '').trim().toLowerCase();
    const nName = (newStudent.name || '').trim().toLowerCase();

    const sClass = String(s.className || '').trim();
    const nClass = String(newStudent.className || '').trim();

    const sSec = String(s.section || '').trim().toLowerCase();
    const nSec = String(newStudent.section || '').trim().toLowerCase();

    const sRoll = String(s.rollNo || '').trim();
    const nRoll = String(newStudent.rollNo || '').trim();

    const codeMatch = sCode && nCode && sCode === nCode;
    const detailsMatch = sName && nName && sClass && nClass && sSec && nSec && sRoll && nRoll &&
                         sName === nName && sClass === nClass && sSec === nSec && sRoll === nRoll;

    return codeMatch || detailsMatch;
  });

  if (isDuplicate) {
    throw new Error(`Duplicate entry blocked! A student with code "${newStudent.studentCode}" or matching Name/Class/Section/Roll No already exists.`);
  }

  if (isSupabaseConfigured) {
    const { error } = await supabase.from('rosters').insert([{
      student_code: newStudent.studentCode,
      student_name: newStudent.name,
      roll_no: newStudent.rollNo,
      class_name: newStudent.className,
      section: newStudent.section,
      guardian_name: newStudent.guardianName,
      relation: newStudent.relation,
      guardian_email: newStudent.guardianEmail,
      guardian_phone: newStudent.guardianPhone,
      preferred_language: newStudent.preferredLanguage || 'hi'
    }]);

    if (error) throw new Error(error.message);
  }

  const updatedList = [...currentStudents, newStudent];
  localStorage.setItem(LOCAL_STORAGE_ROSTER_KEY, JSON.stringify(updatedList));
  return updatedList;
}

export async function updateStudent(originalCode, updatedStudent) {
  const currentStudents = await fetchStudents();

  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('rosters')
      .update({
        student_code: updatedStudent.studentCode,
        student_name: updatedStudent.name,
        roll_no: updatedStudent.rollNo,
        class_name: updatedStudent.className,
        section: updatedStudent.section,
        guardian_name: updatedStudent.guardianName,
        relation: updatedStudent.relation,
        guardian_email: updatedStudent.guardianEmail,
        guardian_phone: updatedStudent.guardianPhone,
        preferred_language: updatedStudent.preferredLanguage || 'hi'
      })
      .eq('student_code', originalCode);

    if (error) throw new Error(error.message);
  }

  const updatedList = currentStudents.map(s => 
    s.studentCode === originalCode ? updatedStudent : s
  );
  localStorage.setItem(LOCAL_STORAGE_ROSTER_KEY, JSON.stringify(updatedList));
  return updatedList;
}

export async function bulkUploadStudents(uploadedList) {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.functions.invoke('import-roster', {
        body: { students: uploadedList }
      });

      if (error) throw error;

      if (data && data.success === false && (!data.summary || data.summary.studentsProcessed === 0)) {
        const errDetail = (data.errors || []).map(e => e.message).join(' | ');
        throw new Error(data.error || errDetail || 'Roster import validation failed.');
      }

      const updatedList = await fetchStudents();
      return {
        updatedList,
        summary: data.summary,
        errors: data.errors || [],
        addedCount: data.summary?.studentsCreated || 0,
        blockedCount: data.errors?.length || 0
      };
    } catch (edgeFnErr) {
      console.warn('Edge function invocation failed or not deployed:', edgeFnErr.message);

      // Fallback: If Edge Function is not deployed yet on Supabase Cloud, save roster to DB directly
      if (
        edgeFnErr.message?.includes('Failed to send a request') ||
        edgeFnErr.message?.includes('FunctionsFetchError') ||
        edgeFnErr.status === 404 ||
        edgeFnErr.name === 'FunctionsFetchError'
      ) {
        const formatted = uploadedList.map(s => ({
          student_code: s.studentCode,
          student_name: s.name,
          roll_no: String(s.rollNo || ''),
          class_name: String(s.className),
          section: String(s.section),
          guardian_name: s.guardianName,
          relation: s.relation,
          guardian_email: s.guardianEmail,
          guardian_phone: String(s.guardianPhone || ''),
          preferred_language: s.preferredLanguage || 'hi'
        }));

        const { error: dbErr } = await supabase.from('rosters').upsert(formatted, { onConflict: 'student_code' });
        if (dbErr) {
          throw new Error(`Database import error: ${dbErr.message}`);
        }

        const updatedList = await fetchStudents();
        return {
          updatedList,
          addedCount: uploadedList.length,
          blockedCount: 0,
          summary: {
            studentsProcessed: uploadedList.length,
            studentsCreated: uploadedList.length,
            studentsUpdated: 0,
            guardiansCreated: 0,
            guardiansExisting: 0,
            relationshipsCreated: 0,
            emailsSent: 0,
            emailsFailed: 0
          },
          errors: [{
            row: 0,
            message: '⚠️ Notice: Edge Function "import-roster" is not deployed on your Supabase project yet. Student records were uploaded directly to the database, but automated Guardian Auth accounts & emails require deploying the function (run: "supabase functions deploy import-roster").'
          }]
        };
      }
      throw edgeFnErr;
    }
  }

  // Fallback demo mode when Supabase is unconfigured
  const currentStudents = await fetchStudents();
  const added = [];
  const blockedDuplicates = [];

  for (const item of uploadedList) {
    const itemCode = (item.studentCode || '').trim().toLowerCase();
    const itemName = (item.name || '').trim().toLowerCase();
    const itemClass = String(item.className || '').trim();
    const itemSec = String(item.section || '').trim().toLowerCase();
    const itemRoll = String(item.rollNo || '').trim();

    const isDup = (targetList) => targetList.some(s => {
      const sCode = (s.studentCode || '').trim().toLowerCase();
      const sName = (s.name || '').trim().toLowerCase();
      const sClass = String(s.className || '').trim();
      const sSec = String(s.section || '').trim().toLowerCase();
      const sRoll = String(s.rollNo || '').trim();

      const codeMatch = sCode && itemCode && sCode === itemCode;
      const detailsMatch = sName && itemName && sClass && itemClass && sSec && itemSec && sRoll && itemRoll &&
                           sName === itemName && sClass === itemClass && sSec === itemSec && sRoll === itemRoll;

      return codeMatch || detailsMatch;
    });

    if (isDup(currentStudents) || isDup(added)) {
      blockedDuplicates.push(item.studentCode || item.name || 'Unknown');
    } else {
      added.push(item);
    }
  }

  if (added.length === 0) {
    throw new Error('All rows in the uploaded file were identified as duplicates and blocked.');
  }

  const newList = [...currentStudents, ...added];
  localStorage.setItem(LOCAL_STORAGE_ROSTER_KEY, JSON.stringify(newList));
  
  return {
    updatedList: newList,
    addedCount: added.length,
    blockedCount: blockedDuplicates.length,
    summary: {
      studentsProcessed: uploadedList.length,
      studentsCreated: added.length,
      studentsUpdated: 0,
      guardiansCreated: added.length,
      guardiansExisting: 0,
      relationshipsCreated: added.length,
      emailsSent: added.length,
      emailsFailed: 0
    },
    errors: []
  };
}

export async function deleteStudent(studentCode) {
  if (isSupabaseConfigured) {
    const { error } = await supabase.from('rosters').delete().eq('student_code', studentCode);
    if (error) {
      console.error('Supabase deletion error:', error);
      throw new Error(`Failed to delete student from database: ${error.message}`);
    }
  }

  const current = await fetchStudents();
  const filtered = current.filter(s => s.studentCode !== studentCode);
  localStorage.setItem(LOCAL_STORAGE_ROSTER_KEY, JSON.stringify(filtered));
  return filtered;
}
