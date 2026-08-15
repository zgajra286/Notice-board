import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ChangePassword from './pages/auth/ChangePassword';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import GuardianDashboard from './pages/guardian/GuardianDashboard';

function RootRedirect() {
  const { isAuthenticated, profile, role, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        color: 'var(--ink-soft)'
      }}>
        Loading SAAVI...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (profile?.must_change_password) {
    return <Navigate to="/change-password" replace />;
  }

  if (role === 'teacher') {
    return <Navigate to="/teacher" replace />;
  }

  return <Navigate to="/guardian" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Authentication Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* Protected Change Password Route */}
          <Route
            path="/change-password"
            element={
              <ProtectedRoute>
                <ChangePassword />
              </ProtectedRoute>
            }
          />

          {/* Protected Teacher Routes */}
          <Route
            path="/teacher/*"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['teacher']}>
                  <TeacherDashboard />
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          {/* Protected Guardian Routes */}
          <Route
            path="/guardian/*"
            element={
              <ProtectedRoute>
                <RoleRoute allowedRoles={['guardian']}>
                  <GuardianDashboard />
                </RoleRoute>
              </ProtectedRoute>
            }
          />

          {/* Default Root Redirect */}
          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
