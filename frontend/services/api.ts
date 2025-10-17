import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user_data');
    }
    return Promise.reject(error);
  }
);

export default api;

// Types
export interface User {
  _id: string;
  email: string;
  nombre: string;
  telefono?: string;
  tipo: string;
  fecha_registro: string;
  tiene_suscripcion_activa: boolean;
}

export interface Property {
  _id: string;
  titulo: string;
  tipo: 'renta' | 'venta';
  tipo_inmueble: string;
  precio: number;
  direccion: string;
  coordenadas?: { lat: number; lng: number };
  descripcion: string;
  imagenes_base64: string[];
  contacto_email?: string;
  contacto_telefono?: string;
  contacto_whatsapp?: string;
  user_id: string;
  fecha_publicacion: string;
  estado: string;
  destacado: boolean;
  visitas: number;
}

export interface Plan {
  _id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  duracion_dias: number;
  activo: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  nombre: string;
  telefono?: string;
  password: string;
}

export interface PropertyCreateData {
  titulo: string;
  tipo: 'renta' | 'venta';
  tipo_inmueble: string;
  precio: number;
  direccion: string;
  descripcion: string;
  imagenes_base64: string[];
  contacto_email?: string;
  contacto_telefono?: string;
  contacto_whatsapp?: string;
}

// API Functions
export const authAPI = {
  login: async (credentials: LoginCredentials) => {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },
  register: async (data: RegisterData) => {
    const response = await api.post('/auth/register', data);
    return response.data;
  },
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
};

export const propertiesAPI = {
  getAll: async (filters?: {
    tipo?: string;
    tipo_inmueble?: string;
    precio_min?: number;
    precio_max?: number;
  }) => {
    const response = await api.get('/properties', { params: filters });
    return response.data;
  },
  getById: async (id: string) => {
    const response = await api.get(`/properties/${id}`);
    return response.data;
  },
  create: async (data: PropertyCreateData) => {
    const response = await api.post('/properties', data);
    return response.data;
  },
  update: async (id: string, data: Partial<PropertyCreateData>) => {
    const response = await api.put(`/properties/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/properties/${id}`);
    return response.data;
  },
  getMyProperties: async () => {
    const response = await api.get('/properties/my/list');
    return response.data;
  },
};

export const plansAPI = {
  getAll: async () => {
    const response = await api.get('/plans');
    return response.data;
  },
};

export const subscriptionsAPI = {
  createCheckout: async (planId: string, originUrl: string) => {
    const response = await api.post('/subscriptions/create-checkout', {
      plan_id: planId,
      origin_url: originUrl,
    });
    return response.data;
  },
  getCheckoutStatus: async (sessionId: string) => {
    const response = await api.get(`/subscriptions/checkout-status/${sessionId}`);
    return response.data;
  },
  getStatus: async () => {
    const response = await api.get('/subscriptions/status');
    return response.data;
  },
};
