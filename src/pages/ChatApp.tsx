import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatArea from '../components/ChatArea';
import { useChatStore } from '../store/useChatStore';

export default function ChatApp() {
  const { activeChat } = useChatStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  return (
    <div className="flex h-screen bg-white dark:bg-gray-900 overflow-hidden">
      {/* Mobile Sidebar Toggle */}
      <div className={`md:hidden fixed inset-0 z-40 bg-black/50 transition-opacity ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsSidebarOpen(false)} />
      
      <div className={`fixed md:static inset-y-0 left-0 z-50 w-80 transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 flex-shrink-0 border-r border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900`}>
        <Sidebar onClose={() => setIsSidebarOpen(false)} />
      </div>

      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-gray-900">
        {activeChat ? (
          <ChatArea onMenuClick={() => setIsSidebarOpen(true)} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500 dark:text-gray-400">
            <div className="text-center">
              <div className="md:hidden mb-4">
                <button 
                  onClick={() => setIsSidebarOpen(true)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg"
                >
                  Open Menu
                </button>
              </div>
              <p>Select a chat to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
