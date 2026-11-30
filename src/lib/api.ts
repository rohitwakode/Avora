import type {
  ChatRes,
  CommentRes,
  MessRes,
  NotificationRes,
  PostRes,
  ProfileRes,
  ProfileResDto,
  ReelRes,
  StoryRes,
  UserRes,
} from './types';

export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080';

let authToken: string | null = localStorage.getItem('token');

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
}

export function getAuthToken() {
  return authToken;
}

/** Media fields hold either a full URL or a server-relative path. */
export function mediaUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatErrorValue(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) {
    const messages = value.map(formatErrorValue).filter((message): message is string => Boolean(message));
    return messages.length > 0 ? messages.join(', ') : null;
  }
  if (isRecord(value)) {
    for (const key of ['message', 'detail', 'error']) {
      const message = formatErrorValue(value[key]);
      if (message) return message;
    }
    return JSON.stringify(value);
  }
  return String(value);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !(init.body instanceof URLSearchParams) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let hasBackendMessage = false;
    try {
      const body = await res.text();
      if (body) {
        try {
          const parsed: unknown = JSON.parse(body);
          if (isRecord(parsed)) {
            let backendMessage: string | null = null;
            for (const key of ['message', 'detail', 'errors', 'error']) {
              backendMessage = formatErrorValue(parsed[key]);
              if (backendMessage) break;
            }
            if (backendMessage) {
              message = backendMessage;
              hasBackendMessage = true;
            } else {
              message = body.slice(0, 200);
            }
          } else {
            const backendMessage = formatErrorValue(parsed);
            message = backendMessage ?? body.slice(0, 200);
            hasBackendMessage = Boolean(backendMessage);
          }
        } catch {
          message = body.slice(0, 200);
        }
      }
    } catch {
      // keep default message
    }
    if (res.status === 401 || res.status === 403) {
      setAuthToken(null);
      if (!hasBackendMessage) message = 'Your session expired. Please sign in again.';
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  const body = await res.text();
  if (!body) return undefined as T;
  try {
    return JSON.parse(body) as T;
  } catch {
    return body as T;
  }
}

function get<T>(path: string) {
  return request<T>(path);
}

function post<T>(path: string, body?: Record<string, unknown>) {
  return request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
}

function form<T>(path: string, data: FormData, method: 'POST' | 'PUT' = 'POST') {
  return request<T>(path, { method, body: data });
}

function normalizeProfile(profile: ProfileResDto): ProfileRes {
  return {
    id: profile.id,
    name: profile.name,
    image: profile.profile_Image,
    followers: profile.followers,
    followings: profile.followings,
  };
}

// ---------- auth ----------

export async function login(email: string, password: string): Promise<string> {
  const res = await request<{ token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return res.token;
}

export const sendOtp = (email: string) =>
  request<string>(`/auth/send-otp?email=${encodeURIComponent(email)}`, { method: 'POST' });

export const verifyOtp = (email: string, otp: string) =>
  post<string>('/auth/verify-otp', { email, otp });

export const resetPassword = (email: string, token: string, password: string) =>
  post<string>('/auth/reset-password', { email, token, password });

export async function register(name: string, email: string, password: string): Promise<UserRes> {
  return request<UserRes>('/auth/create', {
    method: 'POST',
    body: new URLSearchParams({ name, email, password }),
  });
}

// ---------- users ----------

export const getAllUsers = () => get<UserRes[]>('/users/all');
export async function getUser(id: number): Promise<ProfileRes> {
  return normalizeProfile(await get<ProfileResDto>(`/users/${id}`));
}

export async function getMe(): Promise<ProfileRes> {
  return normalizeProfile(await get<ProfileResDto>('/users/me'));
}

export const deleteMe = () => request<void>('/users/me', { method: 'DELETE' });

export async function followUser(id: number): Promise<ProfileRes> {
  return normalizeProfile(await post<ProfileResDto>(`/users/${id}/follow`));
}

export async function updateMe(data: { name?: string; profile_image?: File }): Promise<ProfileRes> {
  const fd = new FormData();
  if (data.name) fd.append('name', data.name);
  if (data.profile_image) fd.append('profile_image', data.profile_image);
  return normalizeProfile(await form<ProfileResDto>('/users/me', fd, 'PUT'));
}

// ---------- posts ----------

export const getPosts = () => get<PostRes[]>('/posts');
export const getMyPosts = () => get<PostRes[]>('/posts/me');
export const getSavedPosts = () => get<PostRes[]>('/posts/saved');
export const getLikedPosts = () => get<PostRes[]>('/posts/liked');
export const getPost = (id: number) => get<PostRes>(`/posts/${id}`);
export const likePost = (id: number) => post<PostRes>(`/posts/${id}/like`);
export const savePost = (id: number) =>
  request<PostRes>(`/posts/${id}/save`, { method: 'PUT' });
export const deletePost = (id: number) => request<void>(`/posts/${id}`, { method: 'DELETE' });

export function createPost(caption: string, image: File) {
  const fd = new FormData();
  fd.append('caption', caption);
  fd.append('image', image);
  return form<PostRes>('/posts', fd);
}

export function updatePost(id: number, caption: string) {
  return request<PostRes>(`/posts/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ caption }),
  });
}

// ---------- reels ----------

export const getReels = () => get<ReelRes[]>('/reels');
export const getMyReels = () => get<ReelRes[]>('/reels/me');
export const likeReel = (id: number) => post<ReelRes>(`/reels/${id}/like`);
export const deleteReel = (id: number) => request<void>(`/reels/${id}`, { method: 'DELETE' });

export function createReel(video: File, caption: string) {
  const fd = new FormData();
  fd.append('video', video);
  fd.append('caption', caption);
  return form<ReelRes>('/reels', fd);
}

// ---------- stories ----------

export const getUserStories = (userId: number) => get<StoryRes[]>(`/stories/user/${userId}`);

export function createStory(title: string, caption: string, image: File) {
  const fd = new FormData();
  fd.append('title', title);
  fd.append('caption', caption);
  fd.append('image', image);
  return form<StoryRes>('/stories', fd);
}

// ---------- comments ----------

export const commentOnPost = (postId: number, comment: string) =>
  post<CommentRes>(`/api/comments/post/${postId}`, { comment });
export const commentOnReel = (reelId: number, comment: string) =>
  post<CommentRes>(`/api/comments/reel/${reelId}`, { comment });
export const likeComment = (commentId: number) =>
  post<CommentRes>(`/api/comments/${commentId}/like`);

// ---------- chats ----------

export const getChats = () => get<ChatRes[]>('/chat/all');
export const createChat = (userId: number) => post<ChatRes>('/chat', { userId });
export const getMessages = (chatId: number) => get<MessRes[]>(`/mess/${chatId}`);

export function sendMessage(chatId: number, message: string, image?: File | null) {
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  fd.append('message', message);
  if (image) fd.append('image', image);
  return form<MessRes>('/mess', fd);
}

// ---------- notifications ----------

export async function getNotifications(): Promise<NotificationRes[]> {
  let lastError: unknown;
  for (const path of ['/notifications', '/api/notifications']) {
    try {
      const result = await get<NotificationRes[] | { notifications: NotificationRes[] }>(path);
      return Array.isArray(result) ? result : result.notifications ?? [];
    } catch (error) {
      lastError = error;
      // Try the alternate route used by older backend versions.
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not load notifications.');
}

export async function markNotificationRead(id: number | string): Promise<void> {
  let lastError: unknown;
  for (const path of [`/notifications/${encodeURIComponent(String(id))}/read`, `/api/notifications/${encodeURIComponent(String(id))}/read`]) {
    try {
      await request<void>(path, { method: 'PUT' });
      return;
    } catch (error) {
      lastError = error;
      // Try the alternate route used by older backend versions.
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not update the notification.');
}

export async function markAllNotificationsRead(): Promise<void> {
  let lastError: unknown;
  for (const path of ['/notifications/read-all', '/api/notifications/read-all']) {
    try {
      await request<void>(path, { method: 'PUT' });
      return;
    } catch (error) {
      lastError = error;
      // Try the alternate route used by older backend versions.
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not mark notifications as read.');
}
