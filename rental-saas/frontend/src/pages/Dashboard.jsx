import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { equipmentService, rentalsService, paymentsService } from '../services/api';
import './Dashboard.css';

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalEquipment: 0,
    availableEquipment: 0,
    activeRentals: 0,
    pendingPayments: 0,
  });
  const [recentRentals, setRecentRentals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Cargar equipos
      const equipmentData = await equipmentService.getAll();
      const availableData = await equipmentService.getAll({ status: 'available' });
      
      // Cargar rentas recientes
      const rentalsData = await rentalsService.getAll();
      
      // Cargar resumen financiero
      const financialData = await paymentsService.getFinancialSummary();
      
      setStats({
        totalEquipment: equipmentData.total || 0,
        availableEquipment: availableData.total || 0,
        activeRentals: rentalsData.rentals?.filter(r => r.status === 'active').length || 0,
        pendingPayments: financialData.summary?.pending_amount || 0,
      });
      
      setRecentRentals(rentalsData.rentals?.slice(0, 5) || []);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>📊 Dashboard</h1>
        <div className="header-actions">
          <button onClick={() => navigate('/rentals/new')} className="btn-primary">
            + Nueva Renta
          </button>
          <button onClick={() => navigate('/equipment')} className="btn-secondary">
            Ver Equipos
          </button>
        </div>
      </header>

      {loading ? (
        <div className="loading">Cargando datos...</div>
      ) : (
        <>
          {/* Tarjetas de estadísticas */}
          <div className="stats-grid">
            <div className="stat-card stat-blue">
              <div className="stat-icon">🏗️</div>
              <div className="stat-info">
                <h3>{stats.totalEquipment}</h3>
                <p>Total Equipos</p>
              </div>
            </div>

            <div className="stat-card stat-green">
              <div className="stat-icon">✅</div>
              <div className="stat-info">
                <h3>{stats.availableEquipment}</h3>
                <p>Disponibles</p>
              </div>
            </div>

            <div className="stat-card stat-orange">
              <div className="stat-icon">📋</div>
              <div className="stat-info">
                <h3>{stats.activeRentals}</h3>
                <p>Rentas Activas</p>
              </div>
            </div>

            <div className="stat-card stat-red">
              <div className="stat-icon">💰</div>
              <div className="stat-info">
                <h3>${stats.pendingPayments.toFixed(2)}</h3>
                <p>Pendiente de Cobro</p>
              </div>
            </div>
          </div>

          {/* Rentas Recientes */}
          <div className="section">
            <div className="section-header">
              <h2>Rentas Recientes</h2>
              <button onClick={() => navigate('/rentals')} className="btn-link">
                Ver todas →
              </button>
            </div>

            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Fechas</th>
                    <th>Estado</th>
                    <th>Total</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {recentRentals.length > 0 ? (
                    recentRentals.map((rental) => (
                      <tr key={rental.id}>
                        <td>{rental.customer_name || 'Sin cliente'}</td>
                        <td>
                          {new Date(rental.start_date).toLocaleDateString()} - {new Date(rental.end_date).toLocaleDateString()}
                        </td>
                        <td>
                          <span className={`status-badge status-${rental.status}`}>
                            {rental.status}
                          </span>
                        </td>
                        <td>${parseFloat(rental.total_amount).toFixed(2)}</td>
                        <td>
                          <button 
                            onClick={() => navigate(`/rentals/${rental.id}`)}
                            className="btn-small"
                          >
                            Ver
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="no-data">No hay rentas recientes</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Accesos Rápidos */}
          <div className="quick-actions">
            <h2>Accesos Rápidos</h2>
            <div className="actions-grid">
              <button onClick={() => navigate('/calendar')} className="action-card">
                <div className="action-icon">📅</div>
                <h3>Calendario</h3>
                <p>Ver rentas en calendario</p>
              </button>

              <button onClick={() => navigate('/reports')} className="action-card">
                <div className="action-icon">📈</div>
                <h3>Reportes</h3>
                <p>Estadísticas y finanzas</p>
              </button>

              <button onClick={() => navigate('/maintenance')} className="action-card">
                <div className="action-icon">🔧</div>
                <h3>Mantenimiento</h3>
                <p>Gestionar mantenimiento</p>
              </button>

              <button onClick={() => navigate('/customers')} className="action-card">
                <div className="action-icon">👥</div>
                <h3>Clientes</h3>
                <p>Administrar clientes</p>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
