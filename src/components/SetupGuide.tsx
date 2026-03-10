import React from 'react';
import { Settings, ExternalLink, ShieldCheck } from 'lucide-react';

export default function SetupGuide() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4 py-12">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 rounded-3xl shadow-2xl overflow-hidden border border-gray-100 dark:border-gray-700">
        <div className="bg-indigo-600 p-8 text-white">
          <div className="flex items-center space-x-4 mb-4">
            <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-sm">
              <Settings className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold">Configuration Required</h1>
          </div>
          <p className="text-indigo-100 text-lg">
            To start using the Realtime Chat App, you need to connect your Firebase project.
          </p>
        </div>
        
        <div className="p-8 space-y-8">
          <section>
            <h2 className="flex items-center text-xl font-bold text-gray-900 dark:text-white mb-4">
              <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">1</span>
              Create a Firebase Project
            </h2>
            <p className="text-gray-600 dark:text-gray-400 ml-11 mb-4">
              Go to the <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center">Firebase Console <ExternalLink className="w-3 h-3 ml-1" /></a> and create a new project.
            </p>
            <div className="ml-11 space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <p className="flex items-center"><ShieldCheck className="w-4 h-4 mr-2 text-green-500" /> Enable <strong>Email/Password</strong> Authentication</p>
              <p className="flex items-center"><ShieldCheck className="w-4 h-4 mr-2 text-green-500" /> Create a <strong>Cloud Firestore</strong> database</p>
              <p className="flex items-center"><ShieldCheck className="w-4 h-4 mr-2 text-green-500" /> Enable <strong>Cloud Storage</strong></p>
            </div>
          </section>

          <section>
            <h2 className="flex items-center text-xl font-bold text-gray-900 dark:text-white mb-4">
              <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">2</span>
              Get your Web App Config
            </h2>
            <p className="text-gray-600 dark:text-gray-400 ml-11">
              Register a Web App in your Firebase project settings and copy the configuration object.
            </p>
          </section>

          <section>
            <h2 className="flex items-center text-xl font-bold text-gray-900 dark:text-white mb-4">
              <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">3</span>
              Add Secrets to AI Studio
            </h2>
            <p className="text-gray-600 dark:text-gray-400 ml-11 mb-4">
              Open the <strong>Settings</strong> menu (top right) and add the following environment variables:
            </p>
            <div className="ml-11 bg-gray-50 dark:bg-gray-900 p-4 rounded-xl font-mono text-xs space-y-1 border border-gray-100 dark:border-gray-800">
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_API_KEY</p>
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_AUTH_DOMAIN</p>
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_PROJECT_ID</p>
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_STORAGE_BUCKET</p>
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_MESSAGING_SENDER_ID</p>
              <p className="text-indigo-600 dark:text-indigo-400">VITE_FIREBASE_APP_ID</p>
            </div>
          </section>
        </div>
        
        <div className="bg-gray-50 dark:bg-gray-800/50 p-6 border-t border-gray-100 dark:border-gray-700 text-center">
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Once you've added the secrets, refresh the page to start chatting.
          </p>
        </div>
      </div>
    </div>
  );
}
