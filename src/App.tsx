import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { AdminAssignments } from './pages/admin/Assignments';
import { AdminSubmissions } from './pages/admin/Submissions';
import { StudentAssignments } from './pages/student/Assignments';
import { SubmitAssignment } from './pages/student/SubmitAssignment';
import { StudentSubmissions } from './pages/student/Submissions';

const ProtectedRoute = ({ children, role }: { children: React.ReactNode; role?: 'student' | 'admin' }) => {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (role && profile.role !== role) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        
        {/* Admin Routes */}
        <Route
          path="admin/assignments"
          element={
            <ProtectedRoute role="admin">
              <AdminAssignments />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/submissions"
          element={
            <ProtectedRoute role="admin">
              <AdminSubmissions />
            </ProtectedRoute>
          }
        />

        {/* Student Routes */}
        <Route
          path="student/assignments"
          element={
            <ProtectedRoute role="student">
              <StudentAssignments />
            </ProtectedRoute>
          }
        />
        <Route
          path="student/assignments/:id/submit"
          element={
            <ProtectedRoute role="student">
              <SubmitAssignment />
            </ProtectedRoute>
          }
        />
        <Route
          path="student/submissions"
          element={
            <ProtectedRoute role="student">
              <StudentSubmissions />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
}
