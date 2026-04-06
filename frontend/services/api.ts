// services/api.ts - Cliente HTTP centralizado con Axios
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const BASE_URL = "http://10.0.2.2:8000";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});

// Adjunta el token JWT en cada request
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Note {
  id: number;
  title: string;
  content: string | null;
  is_synced: boolean;
  created_at: string;
  updated_at: string;
  owner_id: number;
}

export interface NoteCreate {
  title: string;
  content?: string;
}

export const authAPI = {
  register: (username: string, email: string, password: string) =>
    api.post<User>("/auth/register", { username, email, password }),

  login: (username: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { username, password }),
};

export const notesAPI = {
  getAll: () => api.get<Note[]>("/notes"),
  create: (note: NoteCreate) => api.post<Note>("/notes", note),
  update: (id: number, note: Partial<NoteCreate>) =>
    api.put<Note>(`/notes/${id}`, note),
  delete: (id: number) => api.delete(`/notes/${id}`),
  sync: (notes: NoteCreate[]) => api.post<Note[]>("/notes/sync", notes),
};

export default api;
