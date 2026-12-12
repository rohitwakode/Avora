
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes
} from 'react-router-dom';

import { MeProvider, useMe } from '@/lib/me';
import { SocketProvider } from '@/context/SocketContext';

import Layout from '@/components/Layout';
import Auth from '@/pages/Auth';
import Feed from '@/pages/Feed';
import ReelsPage from '@/pages/ReelsPage';
import Chats from '@/pages/Chats';
import ChatRoom from '@/pages/ChatRoom';
import Profile from '@/pages/Profile';
import Create from '@/pages/Create';
import Settings from '@/pages/Settings';
import PostDetail from '@/pages/PostDetail';

function AuthedApp() {
  const { me, loading } = useMe();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-accent" />
      </div>
    );
  }

  if (!me) {
    return <Navigate to="/auth" replace />;
  }

  const token = localStorage.getItem('token');

  return (
    <SocketProvider token={token}>
      <Layout me={me} />
    </SocketProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MeProvider>
        <Routes>
          <Route path="/auth" element={<Auth />} />

          <Route path="/" element={<AuthedApp />}>
            <Route index element={<Feed />} />
            <Route path="reels" element={<ReelsPage />} />
            <Route path="create" element={<Create />} />
            <Route path="chats" element={<Chats />} />
            <Route path="chats/:id" element={<ChatRoom />} />
            <Route path="profile" element={<Profile />} />
            <Route path="profile/:id" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
            <Route path="posts/:id" element={<PostDetail />} />
          </Route>

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </MeProvider>
    </BrowserRouter>
  );
}
