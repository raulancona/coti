import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Páginas
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';

// Estilos globales
import './index.css';

// Componente para rutas protegidas
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return children;
};

// Layout principal con navegación
const MainLayout = ({ children }) => {
  const { user, logout } = useAuth();
  
  return (
    <div className="app-layout">
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>🏠 Rental SaaS</h2>
        </div>
        
        <div className="user-info">
          <p>{user?.full_name}</p>
          <small>{user?.email}</small>
        </div>
        
        <ul className="nav-menu">
          <li><a href="/dashboard">📊 Dashboard</a></li>
          <li><a href="/equipment">🏗️ Equipos</a></li>
          <li><a href="/rentals">📋 Rentas</a></li>
          <li><a href="/calendar">📅 Calendario</a></li>
          <li><a href="/customers">👥 Clientes</a></li>
          <li><a href="/payments">💰 Pagos</a></li>
          <li><a href="/reports">📈 Reportes</a></li>
        </ul>
        
        <div className="sidebar-footer">
          <button onClick={logout} className="btn-logout">
            🚪 Cerrar Sesión
          </button>
        </div>
      </nav>
      
      <main className="main-content">
        {children}
      </main>
    </div>
  );
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        } 
      />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
