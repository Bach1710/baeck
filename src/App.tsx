import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore';
import { useThemeStore } from './store/useThemeStore';
import { Toaster } from 'react-hot-toast';
import { isConfigured } from './firebase/config';

import Register from './pages/Register';
import Login from './pages/Login';
import ChatApp from './pages/ChatApp';
import SetupGuide from './components/SetupGuide';

export default function App() {
  const { user, isLoading, initialize } = useAuthStore();
  const { isDarkMode } = useThemeStore();

  useEffect(() => {
    if (isConfigured) {
      initialize();
    }
  }, [initialize]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        useAuthStore.getState().updateStatus('offline');
      } else {
        useAuthStore.getState().updateStatus('online');
      }
    };

    const handleBeforeUnload = () => {
      useAuthStore.getState().updateStatus('offline');
    };

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  if (!isConfigured) {
    return <SetupGuide />;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <Router>
      <Toaster position="top-center" />
      <Routes>
        <Route path="/register" element={!user ? <Register /> : <Navigate to="/" />} />
        <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
        <Route path="/" element={user ? <ChatApp /> : <Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}
