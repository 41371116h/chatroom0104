'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, set, get, query, orderByChild, equalTo } from 'firebase/database';

// 生成唯一用戶 ID
const generateUserId = () => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 8);
  return `UID-${timestamp}-${randomStr}`.toUpperCase();
};

export default function Home() {
  const [username, setUsername] = useState('');
  const router = useRouter();

  useEffect(() => {
    // 檢查是否已有用戶 ID
    const existingUserId = sessionStorage.getItem('userId');
    const existingUsername = sessionStorage.getItem('username');

    if (existingUserId && existingUsername) {
      // 已登入，直接跳轉
      router.push('/rooms');
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      try {
        const db = getFirebaseDatabase();
        const usersRef = ref(db, 'users');

        // 查找是否已存在相同用戶名稱的用戶
        const snapshot = await get(usersRef);
        let existingUserId = null;

        if (snapshot.exists()) {
          const users = snapshot.val();
          // 遍歷所有用戶，查找匹配的用戶名稱
          for (const [uid, userData] of Object.entries(users)) {
            if ((userData as any).username === username.trim()) {
              existingUserId = uid;
              break;
            }
          }
        }

        let userId: string;

        if (existingUserId) {
          // 使用現有的用戶 ID
          userId = existingUserId;
        } else {
          // 創建新用戶
          userId = generateUserId();
          const userRef = ref(db, `users/${userId}`);
          await set(userRef, {
            id: userId,
            username: username.trim(),
            createdAt: Date.now(),
          });
        }

        // 儲存到 sessionStorage
        sessionStorage.setItem('userId', userId);
        sessionStorage.setItem('username', username.trim());

        // 導向聊天室列表頁面
        router.push('/rooms');
      } catch (error) {
        console.error('Error creating user:', error);
        alert('建立用戶失敗，請稍後再試');
      }
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-2xl">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-8">
          歡迎來到聊天室
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
              請輸入您的使用者名稱
            </label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="輸入名稱..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-gray-800"
              required
              minLength={1}
              maxLength={20}
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors duration-200 shadow-md hover:shadow-lg"
          >
            進入聊天室
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          輸入名稱後系統將自動為您生成唯一ID
        </p>
      </div>
    </div>
  );
}
