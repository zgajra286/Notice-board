import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../components/Header';
import NoticeCard from '../../components/NoticeCard';
import { fetchNotices } from '../../services/noticeService';
import { fetchGuardianChildren } from '../../services/rosterService';
import { Bell, AlertCircle, BookOpen, Calendar, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function GuardianDashboard() {
  const { profile } = useAuth();
  const [notices, setNotices] = useState([]);
  const [children, setChildren] = useState([]);
  const [selectedChildCode, setSelectedChildCode] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const profileId = profile?.id;
  const profileEmail = profile?.email;

  useEffect(() => {
    let isMounted = true;

    async function loadGuardianData() {
      try {
        setErrorMessage('');
        const [allNotices, guardianChildren] = await Promise.all([
          fetchNotices(),
          fetchGuardianChildren(profileId, profileEmail)
        ]);

        if (isMounted) {
          setNotices(allNotices || []);
          setChildren(guardianChildren || []);
        }
      } catch (err) {
        console.error('Failed to load portal data for guardian:', err);
        if (isMounted) {
          setErrorMessage('Failed to load official school announcements and student information.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadGuardianData();

    return () => {
      isMounted = false;
    };
  }, [profileId, profileEmail]);

  const firstName = profile?.full_name?.split(' ')[0] || 'Guardian';

  // Helper to check if a notice applies to a specific child
  const noticeAppliesToChild = (notice, child) => {
    const nClass = (notice.className || '').trim().toLowerCase();
    const cClass = (child.className || '').trim().toLowerCase();

    const nSec = (notice.section || '').trim().toLowerCase();
    const cSec = (child.section || '').trim().toLowerCase();

    const classMatches = nClass === cClass || nClass === 'all' || nClass === 'school';
    const sectionMatches = !nSec || nSec === 'all' || nSec === cSec;

    return classMatches && sectionMatches;
  };

  // Instant in-memory memoized filtered notices (0ms delay)
  const filteredNotices = useMemo(() => {
    if (children.length === 0) return notices;

    if (selectedChildCode === 'ALL') {
      return notices.filter((notice) =>
        children.some((child) => noticeAppliesToChild(notice, child))
      );
    }

    const selectedChild = children.find((c) => c.studentCode === selectedChildCode);
    if (!selectedChild) return notices;

    return notices.filter((notice) => noticeAppliesToChild(notice, selectedChild));
  }, [notices, children, selectedChildCode]);

  return (
    <div className="app-container">
      <Header />

      <main style={{ marginTop: '24px' }}>
        <div className="page-container">

          {/* ── Welcome Banner ── */}
          <div className="guardian-welcome-banner">
            <div className="guardian-welcome-left">
              <div style={{ fontSize: '0.72rem', fontFamily: 'JetBrains Mono, monospace', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--marigold)', marginBottom: '6px' }}>
                Guardian Portal
              </div>
              <h2 style={{ fontSize: '1.6rem', margin: 0, color: 'var(--ink)', fontFamily: 'Fraunces, serif' }}>
                Welcome back, {firstName} 👋
              </h2>
              <p style={{ color: 'var(--ink-soft)', fontSize: '0.9rem', marginTop: '6px', maxWidth: '52ch' }}>
                Official school announcements personalized for your registered student(s).
              </p>
            </div>

            {/* Stats strip */}
            <div className="guardian-stats">
              <div className="guardian-stat-item">
                <Users size={22} style={{ color: 'var(--forest)' }} />
                <div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--ink)', lineHeight: 1 }}>{children.length}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-soft)', marginTop: '2px' }}>Student{children.length !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <div className="guardian-stat-item">
                <Bell size={22} style={{ color: 'var(--board)' }} />
                <div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--ink)', lineHeight: 1 }}>{filteredNotices.length}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-soft)', marginTop: '2px' }}>Notices</div>
                </div>
              </div>
              <div className="guardian-stat-item">
                <Calendar size={22} style={{ color: 'var(--marigold-deep)' }} />
                <div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--ink)', lineHeight: 1 }}>
                    {filteredNotices.filter(n => n.eventStart).length}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-soft)', marginTop: '2px' }}>Events</div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Registered Children Section ── */}
          {!loading && children.length > 0 && (
            <div style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid var(--paper-line, #E4DCC8)',
              padding: '20px 24px',
              marginTop: '20px',
              boxShadow: '0 4px 12px rgba(31,59,46,0.04)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <UserCheck size={18} style={{ color: 'var(--forest, #1F3B2E)' }} />
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--forest, #1F3B2E)' }}>
                  Registered Children ({children.length})
                </h3>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '12px'
              }}>
                {children.map((child) => {
                  const isSelected = selectedChildCode === child.studentCode;
                  return (
                    <div
                      key={child.studentCode}
                      onClick={() => setSelectedChildCode(isSelected ? 'ALL' : child.studentCode)}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '12px',
                        border: isSelected ? '2px solid var(--forest, #1F3B2E)' : '1px solid #E2E8F0',
                        background: isSelected ? 'rgba(31,59,46,0.05)' : '#F8FAFC',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease-in-out',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        boxShadow: isSelected ? '0 2px 8px rgba(31,59,46,0.08)' : 'none'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--forest, #1F3B2E)' }}>
                          👤 {child.name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                          Class {child.className}-{child.section} • Roll No {child.rollNo}
                        </div>
                        <div style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: '#94A3B8', marginTop: '2px' }}>
                          Code: {child.studentCode}
                        </div>
                      </div>
                      {isSelected && (
                        <span style={{
                          background: 'var(--forest, #1F3B2E)',
                          color: '#FFFFFF',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '12px'
                        }}>
                          Filtered
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {errorMessage && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: '#FEF2F2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
              padding: '12px 16px',
              borderRadius: 'var(--radius-sm)',
              marginTop: '20px',
              fontSize: '0.88rem'
            }}>
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ── Child Filter Tabs & Notice Feed ── */}
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--ink-soft)', padding: '60px 0' }}>
              Loading announcements & registered student details...
            </p>
          ) : (
            <div style={{ marginTop: '24px', transition: 'opacity 0.2s ease-in-out' }}>
              {/* Header & Filter Controls */}
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                marginBottom: '16px'
              }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--ink)', margin: 0 }}>
                  🔔 Announcements Feed
                </h3>

                {/* Filter Tabs by Child */}
                {children.length > 1 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedChildCode('ALL')}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '20px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        border: '1px solid',
                        borderColor: selectedChildCode === 'ALL' ? 'var(--forest, #1F3B2E)' : '#CBD5E1',
                        background: selectedChildCode === 'ALL' ? 'var(--forest, #1F3B2E)' : '#FFFFFF',
                        color: selectedChildCode === 'ALL' ? '#FFFFFF' : '#475569',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease-in-out',
                        boxShadow: selectedChildCode === 'ALL' ? '0 2px 6px rgba(31,59,46,0.12)' : 'none'
                      }}
                    >
                      All Children ({children.length})
                    </button>
                    {children.map((child) => {
                      const isTabSelected = selectedChildCode === child.studentCode;
                      return (
                        <button
                          key={child.studentCode}
                          type="button"
                          onClick={() => setSelectedChildCode(child.studentCode)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '20px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            border: '1px solid',
                            borderColor: isTabSelected ? 'var(--forest, #1F3B2E)' : '#CBD5E1',
                            background: isTabSelected ? 'var(--forest, #1F3B2E)' : '#FFFFFF',
                            color: isTabSelected ? '#FFFFFF' : '#475569',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease-in-out',
                            boxShadow: isTabSelected ? '0 2px 6px rgba(31,59,46,0.12)' : 'none'
                          }}
                        >
                          {child.name} (Class {child.className}-{child.section})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Feed Grid */}
              {filteredNotices.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '64px 24px',
                  background: 'var(--paper-card)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--paper-line)',
                  color: 'var(--ink-soft)',
                  marginTop: '16px'
                }}>
                  <Bell size={40} style={{ color: 'var(--paper-line)', marginBottom: '16px' }} />
                  <p style={{ fontSize: '1rem', fontWeight: '600', margin: 0, color: 'var(--ink)' }}>
                    No announcements for this selection
                  </p>
                  <p style={{ fontSize: '0.85rem', marginTop: '6px' }}>
                    New class announcements published by teachers will appear here.
                  </p>
                </div>
              ) : (
                <div className="notice-grid-wide" style={{ transition: 'all 0.2s ease-in-out' }}>
                  {filteredNotices.map((notice) => {
                    const matchingChildren = children.filter((child) => noticeAppliesToChild(notice, child));

                    return (
                      <NoticeCard
                        key={notice.id}
                        notice={notice}
                        matchingChildren={matchingChildren}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
