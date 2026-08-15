import React, { useState, useEffect } from 'react';
import Header from '../../components/Header';
import NoticeForm from '../../components/NoticeForm';
import NoticeCard from '../../components/NoticeCard';
import RosterUploader from '../../components/RosterUploader';
import { fetchNotices, createNotice, deleteNotice } from '../../services/noticeService';
import { fetchStudents } from '../../services/rosterService';
import { Megaphone, Users, AlertCircle, Pin } from 'lucide-react';

export default function TeacherDashboard() {
  const [activeTab, setActiveTab] = useState('announcements'); // 'announcements' | 'roster'
  const [notices, setNotices] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadTeacherData() {
      try {
        setLoading(true);
        setErrorMessage('');
        const [noticesData, studentsData] = await Promise.all([
          fetchNotices(),
          fetchStudents()
        ]);
        setNotices(noticesData);
        setStudents(studentsData);
      } catch (err) {
        console.error('Teacher data load error:', err);
        setErrorMessage(err.message || 'Failed to load teacher dashboard data.');
      } finally {
        setLoading(false);
      }
    }

    loadTeacherData();
  }, []);

  // Compute available classes from student roster for target dropdowns
  const availableClassesMap = new Map();
  students.forEach((s) => {
    const key = `${s.className}|${s.section}`;
    if (!availableClassesMap.has(key)) {
      availableClassesMap.set(key, { className: s.className, section: s.section, count: 0 });
    }
    availableClassesMap.get(key).count += 1;
  });
  const availableClasses = Array.from(availableClassesMap.values());

  const handlePostNotice = async (noticePayload, voiceBlob) => {
    try {
      setErrorMessage('');
      const created = await createNotice(noticePayload, voiceBlob);
      setNotices((prev) => [created, ...prev]);
    } catch (err) {
      console.error('Notice creation error:', err);
      setErrorMessage(`Authorization / Database Error: ${err.message}`);
    }
  };

  const handleDeleteNotice = async (id) => {
    try {
      setErrorMessage('');
      const updated = await deleteNotice(id);
      setNotices(updated);
    } catch (err) {
      console.error('Notice deletion error:', err);
      setErrorMessage(`Authorization / Database Error: ${err.message}`);
    }
  };

  return (
    <div className="app-container">
      <Header />

      <main style={{ marginTop: '20px' }}>
        <div className="page-container">

          {/* Navigation Tabs */}
          <div className="tabs-nav">
            <button
              className={`tab-btn ${activeTab === 'announcements' ? 'active' : ''}`}
              onClick={() => setActiveTab('announcements')}
            >
              <Megaphone size={14} /> Announcements &amp; Notice Management
            </button>
            <button
              className={`tab-btn ${activeTab === 'roster' ? 'active' : ''}`}
              onClick={() => setActiveTab('roster')}
            >
              <Users size={14} /> Class Roster Management
            </button>
          </div>

          {errorMessage && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
              padding: '12px 16px',
              borderRadius: '8px',
              margin: '20px 0',
              fontSize: '0.88rem'
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          <div style={{ marginTop: '24px' }}>
            {loading ? (
              <p style={{ textAlign: 'center', color: 'var(--ink-soft)', padding: '60px 0' }}>
                Loading teacher data...
              </p>
            ) : (
              <>
                {activeTab === 'announcements' && (
                  /* ── Two-column layout on desktop: form left, feed right ── */
                  <div className="announcements-layout">
                    {/* Left: Post Notice Form */}
                    <div className="announcements-form-col">
                      <NoticeForm
                        availableClasses={availableClasses}
                        onSubmitNotice={handlePostNotice}
                      />
                    </div>

                    {/* Right: Notice Feed */}
                    <div className="announcements-feed-col">
                      <div className="pin-card" style={{ paddingBottom: '16px' }}>
                        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Pin size={18} style={{ color: 'var(--coral)' }} />
                          Recently Published Notices
                          <span style={{
                            marginLeft: 'auto',
                            fontSize: '0.75rem',
                            fontFamily: 'JetBrains Mono, monospace',
                            background: 'var(--paper-line)',
                            color: 'var(--ink-soft)',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontWeight: 500
                          }}>
                            {notices.length} total
                          </span>
                        </h2>

                        {notices.length === 0 ? (
                          <p style={{ color: 'var(--ink-soft)', padding: '24px 0', textAlign: 'center', fontSize: '0.9rem' }}>
                            No notices posted yet. Use the form to publish your first announcement.
                          </p>
                        ) : (
                          <div className="notice-grid" style={{ marginTop: '16px' }}>
                            {notices.map((notice) => (
                              <NoticeCard
                                key={notice.id}
                                notice={notice}
                                onDelete={handleDeleteNotice}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'roster' && (
                  <RosterUploader
                    students={students}
                    setStudents={setStudents}
                  />
                )}
              </>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
