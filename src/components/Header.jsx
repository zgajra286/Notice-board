import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { Layers, LogOut, User, KeyRound, Shield, UserCheck, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

function getInitials(fullName, email) {
  if (fullName && fullName.trim() && !fullName.includes('@')) {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return fullName.slice(0, 2).toUpperCase();
  }
  if (email) {
    const namePart = email.split('@')[0];
    return namePart.slice(0, 2).toUpperCase();
  }
  return 'U';
}

export default function Header() {
  const { user, profile, role, isAuthenticated, signOut } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      setDropdownOpen(false);
      await signOut();
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handlePasswordChange = () => {
    setDropdownOpen(false);
    navigate('/forgot-password');
  };

  const initials = getInitials(profile?.full_name, user?.email);
  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';

  return (
    <header className="board-header">
      <div className="header-container" style={{ position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div className="eyebrow">
              <Layers size={14} /> SAAVI SCHOOL PLATFORM
            </div>
            <h1>Class Notice Board & Guardian Hub</h1>
            <p style={{ maxWidth: '680px' }}>
              Broadcast announcements, voice notes, and event dates directly to parents & guardians with multilingual speech and calendar integration.
            </p>
          </div>

          {isAuthenticated && (
            <div ref={dropdownRef} style={{ position: 'relative' }}>
              {/* Circular Avatar Trigger styled with SAAVI board green & marigold gold accent */}
              <button
                onClick={() => setDropdownOpen((prev) => !prev)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '30px',
                  transition: 'transform 0.15s ease'
                }}
                aria-expanded={dropdownOpen}
                title={`Account details for ${displayName}`}
              >
                <div style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--board-dark) 0%, var(--board) 100%)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '700',
                  fontSize: '0.95rem',
                  letterSpacing: '0.05em',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
                  border: '2px solid var(--marigold)'
                }}>
                  {initials}
                </div>
                <ChevronDown size={16} style={{
                  color: 'var(--marigold)',
                  transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s ease'
                }} />
              </button>

              {/* Floating Dropdown Menu themed to SAAVI paper and board palette */}
              {dropdownOpen && (
                <div style={{
                  position: 'absolute',
                  top: '54px',
                  right: '0',
                  width: '270px',
                  background: 'var(--paper-card, #FFFFFF)',
                  borderRadius: 'var(--radius-lg, 16px)',
                  boxShadow: 'var(--shadow-lg, 0 10px 25px rgba(31,59,46,0.2))',
                  border: '1px solid var(--paper-line, #E4DCC8)',
                  zIndex: 1000,
                  overflow: 'hidden',
                  animation: 'fadeIn 0.15s ease-out'
                }}>
                  {/* Dropdown User Header */}
                  <div style={{
                    padding: '18px 16px',
                    borderBottom: '1px solid var(--paper-line, #E4DCC8)',
                    background: '#F5F0E1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}>
                    <div style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '50%',
                      background: 'var(--board)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '700',
                      fontSize: '1.05rem',
                      flexShrink: 0,
                      border: '2px solid var(--marigold)',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                    }}>
                      {initials}
                    </div>

                    <div style={{ overflow: 'hidden' }}>
                      <div style={{
                        fontSize: '0.92rem',
                        fontWeight: '700',
                        color: 'var(--ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {displayName.toUpperCase()}
                      </div>
                      <div style={{
                        fontSize: '0.78rem',
                        color: 'var(--ink-soft)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        marginBottom: '4px'
                      }}>
                        {user?.email}
                      </div>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        background: role === 'teacher' ? 'var(--board)' : 'var(--good-bg)',
                        color: role === 'teacher' ? '#FFFFFF' : 'var(--good)',
                        border: `1px solid ${role === 'teacher' ? 'var(--board-dark)' : '#B8E1C2'}`
                      }}>
                        {role === 'teacher' ? <Shield size={10} /> : <UserCheck size={10} />}
                        {role}
                      </span>
                    </div>
                  </div>

                  {/* Dropdown Menu Items */}
                  <div style={{ padding: '6px 0', background: '#FFFFFF' }}>
                    <button
                      onClick={() => setDropdownOpen(false)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 16px',
                        background: 'none',
                        border: 'none',
                        fontSize: '0.85rem',
                        fontWeight: '500',
                        color: 'var(--ink)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#FAF6EA'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                    >
                      <User size={16} style={{ color: 'var(--board)' }} />
                      User Profile
                    </button>

                    <button
                      onClick={handlePasswordChange}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 16px',
                        background: 'none',
                        border: 'none',
                        fontSize: '0.85rem',
                        fontWeight: '500',
                        color: 'var(--ink)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#FAF6EA'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                    >
                      <KeyRound size={16} style={{ color: 'var(--marigold-deep)' }} />
                      Change Password
                    </button>

                    <div style={{ height: '1px', background: 'var(--paper-line)', margin: '4px 0' }} />

                    <button
                      onClick={handleLogout}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 16px',
                        background: 'none',
                        border: 'none',
                        fontSize: '0.85rem',
                        fontWeight: '600',
                        color: 'var(--coral)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#FDF2F0'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
                    >
                      <LogOut size={16} style={{ color: 'var(--coral)' }} />
                      Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
