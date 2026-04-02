import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Crear instancia de axios
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar token a las requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    const tenantId = localStorage.getItem('tenant_id');
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores de autenticación
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 || error.response?.status === 403) {
      localStorage.removeItem('token');
      localStorage.removeItem('tenant_id');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Servicios de autenticación
export const authService = {
  login: async (email, password, tenant_id) => {
    const response = await api.post('/auth/login', { email, password, tenant_id });
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('tenant_id', response.data.user.tenant_id);
      localStorage.setItem('user', JSON.stringify(response.data.user));
    }
    return response.data;
  },
  
  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },
  
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('tenant_id');
    localStorage.removeItem('user');
  },
  
  getCurrentUser: () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  },
  
  isAuthenticated: () => {
    return !!localStorage.getItem('token');
  },
};

// Servicios de equipos
export const equipmentService = {
  getAll: async (params = {}) => {
    const response = await api.get('/equipment', { params });
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/equipment/${id}`);
    return response.data;
  },
  
  create: async (data) => {
    const response = await api.post('/equipment', data);
    return response.data;
  },
  
  update: async (id, data) => {
    const response = await api.put(`/equipment/${id}`, data);
    return response.data;
  },
  
  delete: async (id) => {
    const response = await api.delete(`/equipment/${id}`);
    return response.data;
  },
  
  checkAvailability: async (start_date, end_date) => {
    const response = await api.get('/equipment/availability', {
      params: { start_date, end_date },
    });
    return response.data;
  },
};

// Servicios de rentas
export const rentalsService = {
  getAll: async (params = {}) => {
    const response = await api.get('/rentals', { params });
    return response.data;
  },
  
  getById: async (id) => {
    const response = await api.get(`/rentals/${id}`);
    return response.data;
  },
  
  create: async (data) => {
    const response = await api.post('/rentals', data);
    return response.data;
  },
  
  updateStatus: async (id, status) => {
    const response = await api.patch(`/rentals/${id}/status`, { status });
    return response.data;
  },
  
  getCalendarEvents: async (year, month) => {
    const response = await api.get('/rentals/calendar', { params: { year, month } });
    return response.data;
  },
};

// Servicios de pagos
export const paymentsService = {
  getAll: async (params = {}) => {
    const response = await api.get('/payments', { params });
    return response.data;
  },
  
  create: async (data) => {
    const response = await api.post('/payments', data);
    return response.data;
  },
  
  getFinancialSummary: async (params = {}) => {
    const response = await api.get('/payments/summary', { params });
    return response.data;
  },
};

export default api;
