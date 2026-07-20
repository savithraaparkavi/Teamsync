import { io, Socket } from 'socket.io-client';

const API_BASE = '/api';

// Retrieve token from localStorage
export function getToken(): string | null {
  return localStorage.getItem('teamsync_token');
}

// Set token in localStorage
export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem('teamsync_token', token);
  } else {
    localStorage.removeItem('teamsync_token');
  }
}

// Request Helper
async function request<T>(endpoint: string, method: string = 'GET', body?: any): Promise<T> {
  const token = getToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method,
    headers,
  };

  if (body) {
    config.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, config);
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, 'GET'),
  post: <T>(endpoint: string, body?: any) => request<T>(endpoint, 'POST', body),
  put: <T>(endpoint: string, body?: any) => request<T>(endpoint, 'PUT', body),
  delete: <T>(endpoint: string) => request<T>(endpoint, 'DELETE'),
};

// === Socket.io Coordinator ===
let socket: Socket | null = null;

export function initSocket(userId: string): Socket {
  if (socket) {
    socket.disconnect();
  }

  // Connects to same host/port by default
  socket = io(window.location.origin, {
    transports: ['websocket', 'polling']
  });

  socket.on('connect', () => {
    console.log('Real-time synchronization connected.');
    // Join user room for private notifications
    socket?.emit('join_user', userId);
  });

  socket.on('disconnect', () => {
    console.log('Real-time synchronization disconnected.');
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
