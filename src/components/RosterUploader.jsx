import React, { useState, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Upload, UserPlus, Download, Edit2, Trash2, Check, AlertCircle, X, FileSpreadsheet } from 'lucide-react';
import { bulkUploadStudents, saveSingleStudent, updateStudent, deleteStudent, downloadSampleTemplate } from '../services/rosterService';

export default function RosterUploader({ students, setStudents }) {
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingStudentCode, setEditingStudentCode] = useState(null);

  // Drag-and-drop state
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('');

  // Delete Confirmation state
  const [studentToDelete, setStudentToDelete] = useState(null);

  // Form fields for adding/editing a student record
  const [studentCode, setStudentCode] = useState('');
  const [name, setName] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [className, setClassName] = useState('');
  const [section, setSection] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [relation, setRelation] = useState('Mother');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('hi');

  const resetForm = () => {
    setStudentCode('');
    setName('');
    setRollNo('');
    setClassName('');
    setSection('');
    setGuardianName('');
    setRelation('Mother');
    setGuardianEmail('');
    setGuardianPhone('');
    setPreferredLanguage('hi');
    setEditingStudentCode(null);
    setShowAddForm(false);
  };

  const handleStartEdit = (st) => {
    setEditingStudentCode(st.studentCode);
    setStudentCode(st.studentCode || '');
    setName(st.name || '');
    setRollNo(st.rollNo || '');
    setClassName(st.className || '');
    setSection(st.section || '');
    setGuardianName(st.guardianName || '');
    setRelation(st.relation || 'Mother');
    setGuardianEmail(st.guardianEmail || '');
    setGuardianPhone(st.guardianPhone || '');
    setPreferredLanguage(st.preferredLanguage || 'hi');
    setShowAddForm(true);
    window.scrollTo({ top: 200, behavior: 'smooth' });
  };

  const processFile = useCallback((file) => {
    if (!file) return;
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];
    const validExt = /\.(xlsx|xls|csv)$/i.test(file.name);
    if (!validTypes.includes(file.type) && !validExt) {
      setStatusMsg({ type: 'error', text: 'Invalid file type. Please upload an .xlsx, .xls, or .csv file.' });
      return;
    }

    setLoading(true);
    setStatusMsg(null);
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        
        // Extract raw header row for strict header validation
        const headerRow = XLSX.utils.sheet_to_json(ws, { header: 1 })[0] || [];
        const normalizedHeaders = headerRow.map(h => String(h || '').trim());

        const requiredHeaders = [
          'Student Code',
          'Student Name',
          'Roll No',
          'Class',
          'Section',
          'Guardian Name',
          'Relation',
          'Guardian Email',
          'Guardian Phone',
          'Preferred Language (en/hi)'
        ];

        const missingHeaders = requiredHeaders.filter(reqH => !normalizedHeaders.includes(reqH));
        if (missingHeaders.length > 0) {
          throw new Error(`Invalid Excel structure! Missing expected column header(s): ${missingHeaders.join(', ')}.`);
        }

        const rawData = XLSX.utils.sheet_to_json(ws);

        const parsedStudents = rawData.map((row, idx) => ({
          studentCode: String(row['Student Code'] || '').trim(),
          name: String(row['Student Name'] || '').trim(),
          rollNo: String(row['Roll No'] || '').trim(),
          className: String(row['Class'] || '').trim(),
          section: String(row['Section'] || '').trim(),
          guardianName: String(row['Guardian Name'] || '').trim(),
          relation: String(row['Relation'] || 'Parent').trim(),
          guardianEmail: String(row['Guardian Email'] || '').trim(),
          guardianPhone: String(row['Guardian Phone'] || '').trim(),
          preferredLanguage: String(row['Preferred Language (en/hi)'] || 'hi').trim().toLowerCase()
        }));

        const result = await bulkUploadStudents(parsedStudents);
        setStudents(result.updatedList);

        const summary = result.summary;
        let summaryText = `✅ Roster Import Completed Successfully!\n` +
          `• Students created: ${summary?.studentsCreated ?? result.addedCount}\n` +
          `• Students updated: ${summary?.studentsUpdated ?? 0}\n` +
          `• Guardians created: ${summary?.guardiansCreated ?? 0}\n` +
          `• Existing Guardians: ${summary?.guardiansExisting ?? 0}\n` +
          `• Relationships created: ${summary?.relationshipsCreated ?? 0}\n` +
          `• Welcome emails sent: ${summary?.emailsSent ?? 0}`;

        if (summary?.emailsFailed > 0) {
          summaryText += ` (${summary.emailsFailed} email delivery failed)`;
        }

        setStatusMsg({
          type: result.errors && result.errors.length > 0 ? 'warning' : 'success',
          text: summaryText,
          errors: result.errors || []
        });
      } catch (err) {
        setStatusMsg({ type: 'error', text: err.message || 'Failed to parse Excel file.' });
      } finally {
        setLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsBinaryString(file);
  }, [setStudents]);

  const handleFileUpload = (e) => {
    processFile(e.target.files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    processFile(file);
  };

  const handleExportToExcel = () => {
    if (!students || students.length === 0) {
      return alert('No student roster data available to export.');
    }

    const excelData = students.map((st) => ({
      'Student Code': st.studentCode || '',
      'Student Name': st.name || '',
      'Roll No': st.rollNo || '',
      'Class': st.className || '',
      'Section': st.section || '',
      'Guardian Name': st.guardianName || '',
      'Relation': st.relation || '',
      'Guardian Email': st.guardianEmail || '',
      'Guardian Phone': st.guardianPhone || '',
      'Preferred Language (en/hi)': st.preferredLanguage || 'hi'
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Roster');

    XLSX.writeFile(workbook, `Class_Roster_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!studentCode || !name || !className || !section) {
      return alert('Student Code, Student Name, Class, and Section are required.');
    }

    try {
      const payload = {
        studentCode,
        name,
        rollNo,
        className,
        section,
        guardianName,
        relation,
        guardianEmail,
        guardianPhone,
        preferredLanguage
      };

      if (editingStudentCode) {
        const updatedList = await updateStudent(editingStudentCode, payload);
        setStudents(updatedList);
        setStatusMsg({ type: 'success', text: `Student record ${studentCode} updated successfully!` });
      } else {
        const updatedList = await saveSingleStudent(payload);
        setStudents(updatedList);
        setStatusMsg({ type: 'success', text: `Student ${name} (${studentCode}) added successfully!` });
      }

      resetForm();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleDelete = (code) => {
    setStudentToDelete(code);
  };

  const confirmDelete = async () => {
    if (!studentToDelete) return;
    try {
      const updated = await deleteStudent(studentToDelete);
      setStudents(updated);
      setStatusMsg({ type: 'success', text: `Student ${studentToDelete} removed from roster.` });
    } catch (err) {
      console.error(err);
      setStatusMsg({ type: 'error', text: err.message || 'Failed to remove student record.' });
    } finally {
      setStudentToDelete(null);
    }
  };

  return (
    <div className="pin-card">
      <h2>📋 Class Roster Management</h2>
      <p style={{ color: 'var(--ink-soft)', fontSize: '0.88rem', marginBottom: '16px', lineHeight: 1.5 }}>
        Student + guardian details as an Excel file. No template on hand?{' '}
        <a 
          href="#" 
          onClick={(e) => {
            e.preventDefault();
            downloadSampleTemplate();
          }}
          style={{ color: 'var(--marigold-deep, #C6791A)', fontWeight: 600, textDecoration: 'underline', cursor: 'pointer' }}
        >
          Download a sample one
        </a>{' '}
        then re-upload it. Uploading again later only adds new students — it won't wipe out ones you've already saved.
      </p>

      {/* ── Drag & Drop Upload Zone ── */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !loading && fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragOver ? 'var(--board)' : 'var(--paper-line)'}`,
          borderRadius: 'var(--radius-sm)',
          background: isDragOver ? 'rgba(31,59,46,0.06)' : '#FAF8F2',
          padding: '32px 20px',
          marginBottom: '20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          cursor: loading ? 'not-allowed' : 'pointer',
          transition: 'border-color 0.2s ease, background 0.2s ease',
          textAlign: 'center',
          userSelect: 'none',
        }}
      >
        <div style={{
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          background: isDragOver ? 'var(--board)' : 'var(--paper-line)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background 0.2s ease',
        }}>
          {loading
            ? <span style={{ fontSize: '1.4rem', animation: 'spin 1s linear infinite' }}>⏳</span>
            : <FileSpreadsheet size={24} color={isDragOver ? '#FBF7EC' : 'var(--board)'} />
          }
        </div>

        <div>
          <p style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--ink)', margin: 0 }}>
            {loading ? 'Processing file…' : isDragOver ? 'Release to upload' : 'Drag & drop your Excel / CSV here'}
          </p>
          {!loading && (
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-soft)', margin: '4px 0 0' }}>
              or <span style={{ color: 'var(--board)', fontWeight: 600, textDecoration: 'underline' }}>click to browse</span> &nbsp;·&nbsp; .xlsx, .xls, .csv accepted
            </p>
          )}
        </div>

        {/* Hidden file input triggered by click on zone or button */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx, .xls, .csv"
          onChange={handleFileUpload}
          style={{ display: 'none' }}
        />
      </div>

      {/* ── Action Buttons ── */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={downloadSampleTemplate}
        >
          <Download size={14} /> Download Sample Template (.xlsx)
        </button>

        <button 
          type="button" 
          className="btn btn-primary"
          onClick={() => {
            if (showAddForm && !editingStudentCode) {
              resetForm();
            } else {
              resetForm();
              setShowAddForm(true);
            }
          }}
        >
          <UserPlus size={14} /> {showAddForm && !editingStudentCode ? 'Cancel Form' : 'Add New Student'}
        </button>

        <button 
          type="button" 
          className="btn btn-accent"
          onClick={handleExportToExcel}
        >
          <Download size={14} /> Download Active Roster (.xlsx)
        </button>
      </div>

      {statusMsg && (
        <div className={`status-msg ${statusMsg.type === 'success' ? 'status-good' : 'status-note'}`} style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          {statusMsg.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
          {statusMsg.text}
        </div>
      )}

      {/* Add / Edit Student Form */}
      {showAddForm && (
        <div style={{
          background: '#FAF8F2',
          border: '1px solid var(--paper-line)',
          borderRadius: 'var(--radius-sm)',
          padding: '20px',
          marginBottom: '20px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '1rem' }}>
              {editingStudentCode ? `✏️ Edit Student Record (${editingStudentCode})` : '➕ Add New Student Record'}
            </h3>
            <button type="button" onClick={resetForm} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleFormSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Student Code *</label>
                <input 
                  type="text" 
                  placeholder="e.g. STU 5A 001" 
                  value={studentCode} 
                  onChange={(e) => setStudentCode(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Student Name *</label>
                <input 
                  type="text" 
                  placeholder="Full Student Name" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  required 
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Roll No</label>
                <input 
                  type="text" 
                  placeholder="1" 
                  value={rollNo} 
                  onChange={(e) => setRollNo(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Class *</label>
                <input 
                  type="text" 
                  placeholder="5" 
                  value={className} 
                  onChange={(e) => setClassName(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Section *</label>
                <input 
                  type="text" 
                  placeholder="A" 
                  value={section} 
                  onChange={(e) => setSection(e.target.value)} 
                  required 
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Guardian Name</label>
                <input 
                  type="text" 
                  placeholder="Parent / Guardian Name" 
                  value={guardianName} 
                  onChange={(e) => setGuardianName(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Relation</label>
                <select value={relation} onChange={(e) => setRelation(e.target.value)}>
                  <option value="Mother">Mother</option>
                  <option value="Father">Father</option>
                  <option value="Guardian">Guardian</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Guardian Email</label>
                <input 
                  type="email" 
                  placeholder="email@example.com" 
                  value={guardianEmail} 
                  onChange={(e) => setGuardianEmail(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Guardian Phone</label>
                <input 
                  type="text" 
                  placeholder="9876500001" 
                  value={guardianPhone} 
                  onChange={(e) => setGuardianPhone(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Preferred Language</label>
                <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)}>
                  <option value="hi">Hindi (hi)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary">
                {editingStudentCode ? <Check size={14} /> : <UserPlus size={14} />}
                {editingStudentCode ? 'Update Record' : 'Save Student Record'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search and Filters Section */}
      <div style={{
        background: '#FAF8F2',
        border: '1px solid var(--paper-line)',
        borderRadius: 'var(--radius-sm)',
        padding: '16px',
        marginBottom: '20px',
        display: 'flex',
        gap: '12px',
        flexWrap: 'wrap',
        alignItems: 'center'
      }}>
        <div style={{ flex: '1 1 200px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>🔍 Search Student Details</label>
          <input 
            type="text" 
            placeholder="Search by Code, Name, Guardian, Phone, Email..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', fontSize: '0.85rem' }}
          />
        </div>

        <div style={{ flex: '0 1 150px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>🏫 Filter by Class</label>
          <select 
            value={selectedClassFilter} 
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', fontSize: '0.85rem' }}
          >
            <option value="">All Classes</option>
            {Array.from(new Set(students.map(s => s.className).filter(Boolean)))
              .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }))
              .map(cls => (
                <option key={cls} value={cls}>Class {cls}</option>
              ))
            }
          </select>
        </div>

        <div style={{ flex: '0 1 150px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>🗂️ Filter by Section</label>
          <select 
            value={selectedSectionFilter} 
            onChange={(e) => setSelectedSectionFilter(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', fontSize: '0.85rem' }}
          >
            <option value="">All Sections</option>
            {Array.from(new Set(students.map(s => s.section).filter(Boolean)))
              .sort()
              .map(sec => (
                <option key={sec} value={sec}>Section {sec}</option>
              ))
            }
          </select>
        </div>

        {(searchTerm || selectedClassFilter || selectedSectionFilter) && (
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={() => {
              setSearchTerm('');
              setSelectedClassFilter('');
              setSelectedSectionFilter('');
            }}
            style={{ marginTop: '18px', padding: '8px 12px', fontSize: '0.78rem' }}
          >
            Clear Filters
          </button>
        )}
      </div>

      <h3>
        Student Roster 
        {searchTerm || selectedClassFilter || selectedSectionFilter 
          ? ` (Showing ${
              students.filter(st => {
                const matchesClass = selectedClassFilter === '' || String(st.className) === selectedClassFilter;
                const matchesSection = selectedSectionFilter === '' || String(st.section).toLowerCase() === selectedSectionFilter.toLowerCase();
                const searchLower = searchTerm.toLowerCase();
                const matchesSearch = searchTerm === '' ||
                  (st.studentCode || '').toLowerCase().includes(searchLower) ||
                  (st.name || '').toLowerCase().includes(searchLower) ||
                  (st.guardianName || '').toLowerCase().includes(searchLower) ||
                  (st.guardianEmail || '').toLowerCase().includes(searchLower) ||
                  (st.guardianPhone || '').toLowerCase().includes(searchLower) ||
                  (st.relation || '').toLowerCase().includes(searchLower);
                return matchesClass && matchesSection && matchesSearch;
              }).length
            } of ${students.length} Records)`
          : ` (${students.length} Active Records)`
        }
      </h3>
      
      <div className="roster-table-wrapper">
        <table className="roster-table">
          <thead>
            <tr>
              <th>Student Code</th>
              <th>Student Name</th>
              <th>Roll No</th>
              <th>Class</th>
              <th>Section</th>
              <th>Guardian Name</th>
              <th>Relation</th>
              <th>Guardian Email</th>
              <th>Guardian Phone</th>
              <th>Lang</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.filter(st => {
              const matchesClass = selectedClassFilter === '' || String(st.className) === selectedClassFilter;
              const matchesSection = selectedSectionFilter === '' || String(st.section).toLowerCase() === selectedSectionFilter.toLowerCase();
              const searchLower = searchTerm.toLowerCase();
              const matchesSearch = searchTerm === '' ||
                (st.studentCode || '').toLowerCase().includes(searchLower) ||
                (st.name || '').toLowerCase().includes(searchLower) ||
                (st.guardianName || '').toLowerCase().includes(searchLower) ||
                (st.guardianEmail || '').toLowerCase().includes(searchLower) ||
                (st.guardianPhone || '').toLowerCase().includes(searchLower) ||
                (st.relation || '').toLowerCase().includes(searchLower);
              return matchesClass && matchesSection && matchesSearch;
            }).length === 0 ? (
              <tr>
                <td colSpan="11" style={{ textAlign: 'center', color: 'var(--ink-soft)' }}>
                  No roster records match your search/filter criteria.
                </td>
              </tr>
            ) : (
              students.filter(st => {
                const matchesClass = selectedClassFilter === '' || String(st.className) === selectedClassFilter;
                const matchesSection = selectedSectionFilter === '' || String(st.section).toLowerCase() === selectedSectionFilter.toLowerCase();
                const searchLower = searchTerm.toLowerCase();
                const matchesSearch = searchTerm === '' ||
                  (st.studentCode || '').toLowerCase().includes(searchLower) ||
                  (st.name || '').toLowerCase().includes(searchLower) ||
                  (st.guardianName || '').toLowerCase().includes(searchLower) ||
                  (st.guardianEmail || '').toLowerCase().includes(searchLower) ||
                  (st.guardianPhone || '').toLowerCase().includes(searchLower) ||
                  (st.relation || '').toLowerCase().includes(searchLower);
                return matchesClass && matchesSection && matchesSearch;
              }).map((st, i) => (
                <tr key={i}>
                  <td>
                    <code style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                      {st.studentCode || <span style={{ color: '#991B1B', fontStyle: 'italic' }}>— Missing —</span>}
                    </code>
                  </td>
                  <td>
                    <strong>{st.name || <span style={{ color: '#991B1B', fontStyle: 'italic' }}>— Missing —</span>}</strong>
                  </td>
                  <td>{st.rollNo || '—'}</td>
                  <td>{st.className || '—'}</td>
                  <td>{st.section || '—'}</td>
                  <td>{st.guardianName || '—'}</td>
                  <td>{st.relation || '—'}</td>
                  <td>{st.guardianEmail || '—'}</td>
                  <td>{st.guardianPhone || '—'}</td>
                  <td>
                    <span style={{ textTransform: 'uppercase', fontSize: '0.75rem', padding: '2px 6px', background: '#EFE8D6', borderRadius: '4px' }}>
                      {st.preferredLanguage || 'hi'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        type="button" 
                        onClick={() => handleStartEdit(st)}
                        style={{ border: 'none', background: 'none', color: 'var(--board)', cursor: 'pointer' }}
                        title="Edit Student Record"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button 
                        type="button" 
                        onClick={() => handleDelete(st.studentCode)}
                        style={{ border: 'none', background: 'none', color: '#991B1B', cursor: 'pointer' }}
                        title="Remove Student Record"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Styled Delete Confirmation Modal */}
      {studentToDelete && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(31,59,46,0.5)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: '#FFFFFF',
            border: '1px solid var(--paper-line)',
            borderRadius: 'var(--radius-md)',
            padding: '28px 24px 24px',
            maxWidth: '420px',
            width: '90%',
            boxShadow: 'var(--shadow-lg)',
            position: 'relative'
          }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '12px', color: 'var(--coral)', fontFamily: 'Fraunces, serif' }}>
              ⚠️ Confirm Deletion
            </h3>
            <p style={{ fontSize: '0.92rem', color: 'var(--ink)', marginBottom: '24px', lineHeight: 1.6 }}>
              Are you sure you want to permanently remove student record <strong>{studentToDelete}</strong>? This will delete the guardian contact association and cannot be undone.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setStudentToDelete(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete}>
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
