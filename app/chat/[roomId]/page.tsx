'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, get, remove } from 'firebase/database';
import MessageList from '@/components/MessageList';
import MessageInput from '@/components/MessageInput';
import { User } from '@/lib/types';

export default function RoomChatPage() {
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [roomName, setRoomName] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [roomCreator, setRoomCreator] = useState<string>('');
  const [members, setMembers] = useState<string[]>([]);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [isOneOnOne, setIsOneOnOne] = useState(false);
  const router = useRouter();
  const params = useParams();
  const roomId = params.roomId as string;

  useEffect(() => {
    const storedUserId = sessionStorage.getItem('userId');
    const storedUsername = sessionStorage.getItem('username');

    if (!storedUserId || !storedUsername) {
      router.push('/');
      return;
    }

    setUserId(storedUserId);
    setUsername(storedUsername);

    const database = getFirebaseDatabase();
    const roomRef = ref(database, `rooms/${roomId}`);

    const unsubscribe = onValue(roomRef, async (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setRoomName(data.name);
        setRoomCreator(data.createdBy);
        setIsOneOnOne(data.isOneOnOne || false);

        if (data.members) {
          setMembers(Object.keys(data.members));
        }

        // 如果是一對一聊天室，顯示對方的名稱
        if (data.isOneOnOne && data.participants) {
          const otherUserId = data.participants.find((id: string) => id !== storedUserId);
          if (otherUserId) {
            const userRef = ref(database, `users/${otherUserId}`);
            const userSnapshot = await get(userRef);
            if (userSnapshot.exists()) {
              const otherUser = userSnapshot.val() as User;
              setDisplayName(otherUser.username);
            } else {
              setDisplayName(data.name);
            }
          } else {
            setDisplayName(data.name);
          }
        } else {
          setDisplayName(data.name);
        }
      } else {
        alert('聊天室不存在');
        router.push('/rooms');
      }
    });

    return () => unsubscribe();
  }, [router, roomId]);

  const handleBackToRooms = () => {
    router.push('/rooms');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('userId');
    sessionStorage.removeItem('username');
    router.push('/');
  };
  //退出群組
  const handleLeaveGroup = async () => {
    if (isOneOnOne) {
      alert('一對一聊天室無法退出，請使用刪除功能');
      return;
    }

    if (!confirm('確定要退出此群組嗎？')) {
      return;
    }

    try {
      const database = getFirebaseDatabase();

      // 從成員列表中移除自己
      await remove(ref(database, `rooms/${roomId}/members/${username}`));

      alert('已退出群組');
      router.push('/rooms');
    } catch (error) {
      console.error('退出群組失敗:', error);
      alert('退出群組失敗，請稍後再試');
    }
  };

  if (!username || !roomName) {
    return null;
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      {/* 頂部導覽列 */}
      <header className="bg-indigo-600 text-white p-4 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <button
              onClick={handleBackToRooms}
              className="px-3 py-2 bg-indigo-700 hover:bg-indigo-800 rounded-lg text-sm transition-colors"
            >
              ← 返回
            </button>
            <div>
              <h1 className="text-2xl font-bold">{displayName || roomName}</h1>
              {!isOneOnOne && <p className="text-xs text-indigo-200">聊天室 ID: {roomId}</p>}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm">
              使用者：<span className="font-semibold">{username}</span>
            </span>
            {!isOneOnOne && (
              <button
                onClick={handleLeaveGroup}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg text-sm transition-colors"
              >
                退出群組
              </button>
            )}
            <button
              onClick={() => setShowMembersModal(true)}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 rounded-lg text-sm transition-colors"
            >
              成員列表
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 rounded-lg text-sm transition-colors"
            >
              登出
            </button>
          </div>
        </div>
      </header>

      {/* 聊天訊息區域 */}
      <main className="flex-1 overflow-hidden max-w-4xl w-full mx-auto">
        <MessageList currentUsername={username} roomId={roomId} />
      </main>

      {/* 訊息輸入區域 */}
      <footer className="bg-white border-t border-gray-200 p-4">
        <div className="max-w-4xl mx-auto">
          <MessageInput username={username} roomId={roomId} />
        </div>
      </footer>

      {/* 成員列表 Modal */}
      {showMembersModal && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setShowMembersModal(false)}
        >
          <div
            className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-gray-800">成員列表</h2>
              <button
                onClick={() => setShowMembersModal(false)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            <p className="text-sm text-gray-500 mb-4">成員 {members.length} 人</p>
            
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {members.map((member) => (
                <div
                  key={member}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <span className="text-gray-800 font-medium">{member}</span>
                  {member === roomCreator && (
                    <span className="text-yellow-500 text-xl">👑</span>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowMembersModal(false)}
              className="mt-4 w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors"
            >
              關閉
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
