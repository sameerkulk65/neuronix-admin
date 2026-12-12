import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import DocumentForm from './pages/DocumentForm.jsx';
import Documents from './pages/Documents.jsx';
import Projects from './pages/Projects.jsx';
import ProjectDetail from './pages/ProjectDetail.jsx';
import Templates from './pages/Templates.jsx';
import Settings from './pages/Settings.jsx';
import AuditLog from './pages/AuditLog.jsx';
import { ToastProvider } from './components/ui.jsx';

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="grid h-screen place-items-center text-navy-700">Loading…</div>;
  if (!user) return <ToastProvider><Routes><Route path="*" element={<Login />} /></Routes></ToastProvider>;
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/create/:category" element={<DocumentForm />} />
          <Route path="/documents/:id/edit" element={<DocumentForm />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/audit" element={<AuditLog />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
