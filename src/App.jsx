import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import NavigationTabs from './components/NavigationTabs';
import NoticeForm from './components/NoticeForm';
import NoticeCard from './components/NoticeCard';
import RosterUploader from './components/RosterUploader';
import { fetchNotices, createNotice, deleteNotice } from './services/noticeService';
import { fetchStudents } from './services/rosterService';

export default function App() {
  const [activeTab, setActiveTab] = useState('teacher');
  const [notices, setNotices] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [noticesData, studentsData] = await Promise.all([
          fetchNotices(),
          fetchStudents()
        ]);
        setNotices(noticesData);
        setStudents(studentsData);
      } catch (err) {
        console.error('Failed to load application data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // Compute unique classes from student roster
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
    const created = await createNotice(noticePayload, voiceBlob);
    setNotices((prev) => [created, ...prev]);
  };

  const handleDeleteNotice = async (id) => {
    const updated = await deleteNotice(id);
    setNotices(updated);
  };

  return (
    <div className="app-container">
      <Header />

      <main>
        <NavigationTabs activeTab={activeTab} setActiveTab={setActiveTab} />

        <div style={{ marginTop: '24px' }}>
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--ink-soft)' }}>Loading notice board...</p>
          ) : (
            <>
              {activeTab === 'teacher' && (
                <div>
                  <NoticeForm 
                    availableClasses={availableClasses} 
                    onSubmitNotice={handlePostNotice} 
                  />

                  <h2 style={{ fontSize: '1.2rem', margin: '28px 0 16px' }}>📌 Recently Published Notices</h2>
                  {notices.length === 0 ? (
                    <p style={{ color: 'var(--ink-soft)' }}>No notices posted yet.</p>
                  ) : (
                    <div className="notice-grid">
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
              )}

              {activeTab === 'guardian' && (
                <div>
                  <div className="pin-card" style={{ marginBottom: '20px' }}>
                    <h2>🔔 Guardian Announcement Stream</h2>
                    <p style={{ color: 'var(--ink-soft)', fontSize: '0.88rem' }}>
                      Showing all official school announcements with multi-language support, audio read-alouds, and calendar integration.
                    </p>
                  </div>

                  {notices.length === 0 ? (
                    <p style={{ color: 'var(--ink-soft)' }}>No notices posted yet.</p>
                  ) : (
                    <div className="notice-grid">
                      {notices.map((notice) => (
                        <NoticeCard key={notice.id} notice={notice} />
                      ))}
                    </div>
                  )}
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
      </main>
    </div>
  );
}
