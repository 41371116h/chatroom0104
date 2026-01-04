'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, push, set, update, remove, get } from 'firebase/database';
import { Room, Message, User, Friend } from '@/lib/types';

export default function RoomsPage() {
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [newRoomName, setNewRoomName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<{[roomId: string]: number}>({});
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [editRoomName, setEditRoomName] = useState('');
  const [roomDisplayNames, setRoomDisplayNames] = useState<{[roomId: string]: string}>({});
  const router = useRouter();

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

    // 監聽好友列表
    const friendsRef = ref(database, `friends/${storedUserId}`);
    const unsubscribeFriends = onValue(friendsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const friendsArray: Friend[] = Object.values(data);
        setFriends(friendsArray);
      } else {
        setFriends([]);
      }
    });

    // 監聽聊天室列表
    const roomsRef = ref(database, 'rooms');
    const unsubscribeRooms = onValue(roomsRef, async (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const roomsArray: Room[] = Object.keys(data).map((key) => ({
          id: key,
          ...data[key],
        }));

        // 只顯示包含當前用戶的聊天室
        const myRooms = roomsArray.filter(room =>
          room.members && room.members[storedUsername]
        );
// 依照最後訊息時間排序（新訊息的聊天室排前面）
        myRooms.sort((a, b) => (b.lastMessage?.timestamp || b.createdAt) - (a.lastMessage?.timestamp || a.createdAt));
        setRooms(myRooms);

        // 處理一對一聊天室的顯示名稱
        const displayNames: {[roomId: string]: string} = {};
        for (const room of myRooms) {
          if (room.isOneOnOne && room.participants) {
            // 找出對方的用戶ID
            const otherUserId = room.participants.find(id => id !== storedUserId);
            if (otherUserId) {
              const userRef = ref(database, `users/${otherUserId}`);
              const userSnapshot = await get(userRef);
              if (userSnapshot.exists()) {
                const otherUser = userSnapshot.val() as User;
                displayNames[room.id] = otherUser.username;
              }
            }
          }
        }
        setRoomDisplayNames(displayNames);

        // 計算每個房間的未讀訊息數
        myRooms.forEach((room) => {
          const messagesRef = ref(database, `roomMessages/${room.id}`);
          onValue(messagesRef, (msgSnapshot) => {
            const messages: any = msgSnapshot.val();
            if (messages) {
              const unreadCount = Object.values(messages).filter(
                (msg: any) => msg.username !== storedUsername && !msg.readBy?.[storedUsername]
              ).length;
              setUnreadCounts(prev => ({ ...prev, [room.id]: unreadCount }));
            }
          });
        });
      } else {
        setRooms([]);
      }
    });

    return () => {
      unsubscribeRooms();
      unsubscribeFriends();
    };
  }, [router]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || isCreating) return;

    setIsCreating(true);
    try {
      const database = getFirebaseDatabase();
      const roomsRef = ref(database, 'rooms');
      const newRoomRef = push(roomsRef);

      // 建立成員列表（包含創建者和被邀請的好友）
      const members: { [username: string]: boolean } = { [username]: true };

      // 加入被選中的好友
      for (const friendUserId of selectedFriends) {
        const friend = friends.find(f => f.userId === friendUserId);
        if (friend) {
          members[friend.username] = true;
        }
      }

      await set(newRoomRef, {
        name: newRoomName.trim(),
        createdAt: Date.now(),
        createdBy: userId,
        members: members,
        isOneOnOne: false,
      });

      setNewRoomName('');
      setSelectedFriends([]);
      setShowCreateModal(false);
      router.push(`/chat/${newRoomRef.key}`);
    } catch (error) {
      console.error('建立聊天室失敗:', error);
      alert('建立聊天室失敗，請稍後再試');
    } finally {
      setIsCreating(false);
    }
  };

  const toggleFriendSelection = (friendUserId: string) => {
    setSelectedFriends(prev => {
      if (prev.includes(friendUserId)) {
        return prev.filter(id => id !== friendUserId);
      } else {
        return [...prev, friendUserId];
      }
    });
  };

  const handleJoinRoom = (roomId: string) => {
    // 加入成員列表
    const database = getFirebaseDatabase();
    const memberRef = ref(database, `rooms/${roomId}/members/${username}`);
    set(memberRef, true);

    router.push(`/chat/${roomId}`);
  };

  const handleStartEditRoom = (room: Room) => {
    if (room.createdBy !== username) {
      alert('只有建立者可以修改聊天室名稱');
      return;
    }
    setEditingRoomId(room.id);
    setEditRoomName(room.name);
  };

  const handleSaveRoomName = async (roomId: string) => {
    if (!editRoomName.trim()) return;

    try {
      const database = getFirebaseDatabase();
      const roomRef = ref(database, `rooms/${roomId}`);
      await update(roomRef, { name: editRoomName.trim() });
      setEditingRoomId(null);
      setEditRoomName('');
    } catch (error) {
      console.error('更新聊天室名稱失敗:', error);
      alert('更新失敗');
    }
  };

  const handleDeleteRoom = async (roomId: string, roomName: string) => {
    if (!confirm(`確定要刪除聊天室「${roomName}」嗎？所有訊息都將被刪除！`)) {
      return;
    }

    try {
      const database = getFirebaseDatabase();

      // 刪除聊天室
      await remove(ref(database, `rooms/${roomId}`));
      // 刪除所有訊息
      await remove(ref(database, `roomMessages/${roomId}`));
      // 刪除輸入狀態
      await remove(ref(database, `typing/${roomId}`));

      alert('聊天室已刪除');
    } catch (error) {
      console.error('刪除聊天室失敗:', error);
      alert('刪除失敗，請稍後再試');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('userId');
    sessionStorage.removeItem('username');
    router.push('/');
  };

  const navigateToFriends = () => {
    router.push('/friends');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    // 一天內顯示時間
    if (diff < 86400000) {
      return date.toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }

    // 否則顯示日期
    return date.toLocaleDateString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
    });
  };

  if (!userId) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-indigo-600 text-white p-4 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold">聊天室列表</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={navigateToFriends}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg text-sm transition-colors"
            >
              好友列表
            </button>
            <span className="text-sm">
              使用者：<span className="font-semibold">{username}</span>
            </span>
            <button
              onClick={handleLogout}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 rounded-lg text-sm transition-colors"
            >
              登出
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6">
        {/* 建立新聊天室按鈕 */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <button
            onClick={() => setShowCreateModal(true)}
            className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
          >
            ➕ 建立新聊天室
          </button>
        </div>

        {/* 聊天室列表 */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            現有聊天室 ({rooms.length})
          </h2>

          {rooms.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-2">目前沒有聊天室</p>
              <p className="text-sm text-gray-400">建立一個新的聊天室開始聊天吧！</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rooms.map((room) => {
                const unreadCount = unreadCounts[room.id] || 0;
                const isCreator = room.createdBy === username || room.createdBy === userId;
                const isOneOnOne = room.isOneOnOne;
                const displayName = isOneOnOne && roomDisplayNames[room.id]
                  ? roomDisplayNames[room.id]
                  : room.name;

                return (
                  <div
                    key={room.id}
                    className={`p-4 border rounded-lg transition-colors ${
                      unreadCount > 0
                        ? 'border-indigo-400 bg-indigo-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        {editingRoomId === room.id && !isOneOnOne ? (
                          <div className="flex gap-2 mb-2">
                            <input
                              type="text"
                              value={editRoomName}
                              onChange={(e) => setEditRoomName(e.target.value)}
                              className="flex-1 px-2 py-1 border rounded text-gray-800"
                              autoFocus
                            />
                            <button
                              onClick={() => handleSaveRoomName(room.id)}
                              className="px-3 py-1 bg-green-500 text-white text-sm rounded"
                            >
                              儲存
                            </button>
                            <button
                              onClick={() => setEditingRoomId(null)}
                              className="px-3 py-1 bg-gray-500 text-white text-sm rounded"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <h3 className={`text-lg ${unreadCount > 0 ? 'font-bold' : 'font-semibold'} text-gray-800`}>
                              {displayName}
                              {isCreator && !isOneOnOne && <span className="ml-2 text-yellow-500">👑</span>}
                            </h3>
                            {unreadCount > 0 && (
                              <span className="px-2 py-1 bg-red-500 text-white text-xs rounded-full">
                                {unreadCount}
                              </span>
                            )}
                          </div>
                        )}

                        <p className="text-sm text-gray-500 mt-1">
                          建立者：{room.createdBy} • {formatTime(room.createdAt)}
                        </p>

                        {room.lastMessage && (
                          <p className={`text-sm mt-2 ${unreadCount > 0 ? 'font-semibold text-gray-800' : 'text-gray-600'}`}>
                            {room.lastMessage.username}: {room.lastMessage.text}
                            <span className="text-gray-400 ml-2 text-xs">
                              {formatTime(room.lastMessage.timestamp)}
                            </span>
                          </p>
                        )}

                        {room.members && (
                          <p className="text-xs text-gray-400 mt-1">
                            成員：{Object.keys(room.members).length} 人
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {isCreator && editingRoomId !== room.id && !isOneOnOne && (
                          <button
                            onClick={() => handleStartEditRoom(room)}
                            className="px-3 py-1 text-xs text-gray-600 hover:text-indigo-600 underline"
                          >
                            重新命名
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteRoom(room.id, displayName)}
                          className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-colors"
                        >
                          刪除
                        </button>
                        <button
                          onClick={() => handleJoinRoom(room.id)}
                          className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
                        >
                          進入
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* 建立聊天室 Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">建立新聊天室</h2>

            <form onSubmit={handleCreateRoom} className="space-y-4">
              {/* 聊天室名稱 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  聊天室名稱
                </label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="輸入聊天室名稱..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-gray-800"
                  maxLength={30}
                  disabled={isCreating}
                  required
                />
              </div>

              {/* 邀請好友 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  邀請好友（可選）
                </label>
                {friends.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">目前沒有好友</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-2">
                    {friends.map((friend) => (
                      <label
                        key={friend.userId}
                        className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedFriends.includes(friend.userId)}
                          onChange={() => toggleFriendSelection(friend.userId)}
                          className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                          disabled={isCreating}
                        />
                        <span className="text-gray-800">{friend.username}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* 已選擇的好友數量 */}
              {selectedFriends.length > 0 && (
                <p className="text-sm text-gray-600">
                  已選擇 {selectedFriends.length} 位好友
                </p>
              )}

              {/* 按鈕 */}
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setNewRoomName('');
                    setSelectedFriends([]);
                  }}
                  className="flex-1 px-6 py-3 bg-gray-400 hover:bg-gray-500 text-white font-semibold rounded-lg transition-colors"
                  disabled={isCreating}
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={!newRoomName.trim() || isCreating}
                  className="flex-1 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                >
                  {isCreating ? '建立中...' : '建立'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
