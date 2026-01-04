'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, push, set, get, remove } from 'firebase/database';
import { Friend, User } from '@/lib/types';

export default function FriendsPage() {
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [friendIdInput, setFriendIdInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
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
    const unsubscribe = onValue(friendsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const friendsArray: Friend[] = Object.values(data);
        friendsArray.sort((a, b) => b.addedAt - a.addedAt);
        setFriends(friendsArray);
      } else {
        setFriends([]);
      }
    });

    return () => unsubscribe();
  }, [router]);

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendIdInput.trim() || isAdding) return;

    const targetId = friendIdInput.trim();

    if (targetId === userId) {
      alert('不能加自己為好友');
      return;
    }

    setIsAdding(true);
    try {
      const database = getFirebaseDatabase();

      // 檢查該用戶是否存在
      const userRef = ref(database, `users/${targetId}`);
      const userSnapshot = await get(userRef);

      if (!userSnapshot.exists()) {
        alert('找不到該用戶ID，請確認是否正確');
        setIsAdding(false);
        return;
      }

      const targetUser = userSnapshot.val() as User;

      // 檢查是否已經是好友
      const friendRef = ref(database, `friends/${userId}/${targetId}`);
      const friendSnapshot = await get(friendRef);

      if (friendSnapshot.exists()) {
        alert('已經是好友了');
        setIsAdding(false);
        return;
      }

      // 雙向加好友
      await set(ref(database, `friends/${userId}/${targetId}`), {
        userId: targetId,
        username: targetUser.username,
        addedAt: Date.now(),
      });

      await set(ref(database, `friends/${targetId}/${userId}`), {
        userId: userId,
        username: username,
        addedAt: Date.now(),
      });

      alert(`成功加入好友：${targetUser.username}`);
      setFriendIdInput('');
      setShowAddFriend(false);
    } catch (error) {
      console.error('加好友失敗:', error);
      alert('加好友失敗，請稍後再試');
    } finally {
      setIsAdding(false);
    }
  };
// 點擊好友 → 開始聊天
  const handleStartChat = async (friend: Friend) => {
    try {
      const database = getFirebaseDatabase();

      // 生成一對一聊天室的 ID（確保兩個人的聊天室ID一致）
      const chatRoomId = [userId, friend.userId].sort().join('_');

      // 檢查聊天室是否已存在
      const roomRef = ref(database, `rooms/${chatRoomId}`);
      const roomSnapshot = await get(roomRef);

      if (!roomSnapshot.exists()) {
        // 建立一對一聊天室
        await set(roomRef, {
          name: `${username} & ${friend.username}`,
          createdAt: Date.now(),
          createdBy: userId,
          members: {
            [username]: true,
            [friend.username]: true,
          },
          isOneOnOne: true,
          participants: [userId, friend.userId],
        });
      }

      router.push(`/chat/${chatRoomId}`);
    } catch (error) {
      console.error('開始聊天失敗:', error);
      alert('開始聊天失敗，請稍後再試');
    }
  };
//刪除好友
  const handleRemoveFriend = async (friend: Friend) => {
    if (!confirm(`確定要刪除好友 ${friend.username} 嗎？`)) return;

    try {
      const database = getFirebaseDatabase();

      // 雙向刪除好友關係
      await remove(ref(database, `friends/${userId}/${friend.userId}`));
      await remove(ref(database, `friends/${friend.userId}/${userId}`));

      alert(`已刪除好友：${friend.username}`);
    } catch (error) {
      console.error('刪除好友失敗:', error);
      alert('刪除好友失敗，請稍後再試');
    }
  };
// 使用者登出
  const handleLogout = () => {
    sessionStorage.removeItem('userId');
    sessionStorage.removeItem('username');
    router.push('/');
  };
// 前往聊天室列表頁面
  const navigateToRooms = () => {
    router.push('/rooms');
  };
// 複製自己的 userId 到剪貼簿
  const copyUserId = () => {
    navigator.clipboard.writeText(userId);
    alert('已複製您的用戶ID');
  };
// 如果沒有 userId，代表尚未登入，直接不顯示畫面
  if (!userId) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <header className="bg-indigo-600 text-white p-4 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold">好友列表</h1>
          <div className="flex items-center gap-4">
            <button
              onClick={navigateToRooms}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 rounded-lg text-sm transition-colors"
            >
              聊天室列表
            </button>
            <div className="text-sm">
              <div className="font-semibold">{username}</div>
              <button
                onClick={copyUserId}
                className="text-xs text-indigo-200 hover:text-white underline"
              >
                ID: {userId} (點擊複製)
              </button>
            </div>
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
        {/* 加好友按鈕 */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          {!showAddFriend ? (
            <button
              onClick={() => setShowAddFriend(true)}
              className="w-full py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors"
            >
              ➕ 加好友
            </button>
          ) : (
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-4">加入新好友</h2>
              <form onSubmit={handleAddFriend} className="space-y-3">
                <input
                  type="text"
                  value={friendIdInput}
                  onChange={(e) => setFriendIdInput(e.target.value)}
                  placeholder="輸入好友的用戶ID..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none text-gray-800"
                  disabled={isAdding}
                />
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={!friendIdInput.trim() || isAdding}
                    className="flex-1 px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                  >
                    {isAdding ? '加入中...' : '加入好友'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddFriend(false);
                      setFriendIdInput('');
                    }}
                    className="px-6 py-3 bg-gray-400 hover:bg-gray-500 text-white font-semibold rounded-lg transition-colors"
                  >
                    取消
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* 好友列表 */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            我的好友 ({friends.length})
          </h2>

          {friends.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-2">目前沒有好友</p>
              <p className="text-sm text-gray-400">
                點擊上方「加好友」按鈕，輸入對方的用戶ID來加好友吧！
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {friends.map((friend) => (
                <div
                  key={friend.userId}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-800">
                        {friend.username}
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">
                        ID: {friend.userId}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleStartChat(friend)}
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
                      >
                        開始聊天
                      </button>
                      <button
                        onClick={() => handleRemoveFriend(friend)}
                        className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-colors"
                      >
                        刪除
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
