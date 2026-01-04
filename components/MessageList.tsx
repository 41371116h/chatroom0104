'use client';

import { useEffect, useState, useRef } from 'react';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, query, orderByChild, limitToLast, update } from 'firebase/database';
import { Message } from '@/lib/types';

interface MessageListProps {
  currentUsername: string;
  roomId?: string;
}

export default function MessageList({ currentUsername, roomId }: MessageListProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [imageModal, setImageModal] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const database = getFirebaseDatabase();
    const messagesPath = roomId ? `roomMessages/${roomId}` : 'messages';
    const messagesRef = ref(database, messagesPath);

    const messagesQuery = query(
      messagesRef,
      orderByChild('timestamp'),
      limitToLast(100)
    );

    const unsubscribe = onValue(messagesQuery, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const messagesArray: Message[] = Object.keys(data).map((key) => ({
          id: key,
          ...data[key],
        }));
        messagesArray.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messagesArray);

        // 只標記別人的訊息為已讀（不包括自己的）
        messagesArray.forEach((msg) => {
          if (msg.username !== currentUsername && !msg.readBy?.[currentUsername]) {
            const msgRef = ref(database, `${messagesPath}/${msg.id}/readBy/${currentUsername}`);
            update(msgRef.parent!, { [currentUsername]: true });
          }
        });
      } else {
        setMessages([]);
      }
    });

    return () => unsubscribe();
  }, [roomId, currentUsername]);

  // 刪除訊息
  const handleDelete = async (messageId: string) => {
    if (!confirm('確定要刪除此訊息嗎？')) return;

    try {
      const database = getFirebaseDatabase();
      const messagesPath = roomId ? `roomMessages/${roomId}` : 'messages';
      const msgRef = ref(database, `${messagesPath}/${messageId}`);
      await update(msgRef, { deleted: true });
    } catch (error) {
      console.error('刪除訊息失敗:', error);
    }
  };

  // 開始編輯
  const handleStartEdit = (message: Message) => {
    setEditingMessageId(message.id);
    setEditText(message.text);
  };

  // 儲存編輯
  const handleSaveEdit = async (messageId: string) => {
    if (!editText.trim()) return;

    try {
      const database = getFirebaseDatabase();
      const messagesPath = roomId ? `roomMessages/${roomId}` : 'messages';
      const msgRef = ref(database, `${messagesPath}/${messageId}`);
      await update(msgRef, {
        text: editText.trim(),
        edited: true,
        editedAt: Date.now(),
      });
      setEditingMessageId(null);
      setEditText('');
    } catch (error) {
      console.error('編輯訊息失敗:', error);
    }
  };

  // Emoji 反應
  const handleReaction = async (messageId: string, emoji: string) => {
    try {
      const database = getFirebaseDatabase();
      const messagesPath = roomId ? `roomMessages/${roomId}` : 'messages';
      const message = messages.find((m) => m.id === messageId);
      if (!message) return;

      const reactions = message.reactions || {};
      const emojiUsers = reactions[emoji] || [];

      let newEmojiUsers;
      if (emojiUsers.includes(currentUsername)) {
        newEmojiUsers = emojiUsers.filter((u) => u !== currentUsername);
      } else {
        newEmojiUsers = [...emojiUsers, currentUsername];
      }

      const msgRef = ref(database, `${messagesPath}/${messageId}/reactions/${emoji}`);
      await update(msgRef.parent!, { [emoji]: newEmojiUsers.length > 0 ? newEmojiUsers : null });

      // 關閉 emoji picker
      setShowEmojiPicker(null);
    } catch (error) {
      console.error('反應失敗:', error);
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 獲取已讀狀態文字
  const getReadStatus = (message: Message) => {
    if (message.username !== currentUsername) return null;

    const readBy = message.readBy || {};
    const readUsers = Object.keys(readBy).filter(u => u !== currentUsername);
    const readCount = readUsers.length;

    if (readCount > 0) {
      return <span className="text-xs opacity-70">已讀 {readCount}</span>;
    }
    return <span className="text-xs opacity-70">已傳送</span>;
  };

  return (
    <>
      <div className="h-full overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-500 text-center">
              目前沒有訊息<br />
              <span className="text-sm">開始聊天吧！</span>
            </p>
          </div>
        ) : (
          <>
            {messages.map((message) => {
              const isOwnMessage = message.username === currentUsername;
              const isDeleted = message.deleted;

              return (
                <div key={message.id}>
                  <div
                    className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-lg shadow ${
                        isOwnMessage
                          ? 'bg-green-100 text-gray-800'
                          : 'bg-white text-gray-800'
                      }`}
                    >
                      {!isOwnMessage && (
                        <p className="text-xs font-semibold mb-1 text-indigo-600">
                          {message.username}
                        </p>
                      )}

                      {/* 訊息內容 */}
                      {isDeleted ? (
                        <p className="italic text-gray-400">（此訊息已被刪除）</p>
                      ) : editingMessageId === message.id ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="w-full px-2 py-1 text-sm border rounded text-gray-800"
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleSaveEdit(message.id)}
                              className="px-2 py-1 bg-green-500 text-white text-xs rounded"
                            >
                              儲存
                            </button>
                            <button
                              onClick={() => setEditingMessageId(null)}
                              className="px-2 py-1 bg-gray-500 text-white text-xs rounded"
                            >
                              取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* 圖片 */}
                          {message.imageUrl && (
                            <img
                              src={message.imageUrl}
                              alt="uploaded"
                              className="max-w-full rounded cursor-pointer mb-2"
                              onClick={() => setImageModal(message.imageUrl!)}
                            />
                          )}

                          {/* 文字訊息 */}
                          <p className="break-words">
                            {message.text}
                            {message.edited && (
                              <span className="text-xs ml-2 opacity-70">（已編輯）</span>
                            )}
                          </p>

                          {/* 時間和已讀狀態 */}
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-xs text-gray-500">
                              {formatTime(message.timestamp)}
                            </p>
                            {getReadStatus(message)}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Emoji 反應顯示 - 在框框外面 */}
                  {!isDeleted && message.reactions && Object.keys(message.reactions).length > 0 && (
                    <div className={`flex gap-1 mt-1 flex-wrap ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                      {Object.entries(message.reactions).map(([emoji, users]) =>
                        users && users.length > 0 ? (
                          <span
                            key={emoji}
                            className={`text-xs px-2 py-1 rounded-full cursor-pointer ${
                              users.includes(currentUsername)
                                ? 'bg-blue-200 text-gray-800'
                                : 'bg-gray-200 text-gray-800'
                            }`}
                            onClick={() => handleReaction(message.id, emoji)}
                          >
                            {emoji} {users.length}
                          </span>
                        ) : null
                      )}
                    </div>
                  )}

                  {/* 操作按鈕 - 在框框外面 */}
                  {!isDeleted && (
                    <div className={`flex gap-2 mt-1 items-center ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                      {/* Emoji 笑臉按鈕 */}
                      <div className="relative">
                        <button
                          onClick={() => setShowEmojiPicker(showEmojiPicker === message.id ? null : message.id)}
                          className="text-base hover:scale-110 transition-transform bg-gray-100 px-1.5 py-0.5 rounded"
                          title="反應"
                        >
                          😊
                        </button>

                        {/* Emoji 選擇器 */}
                        {showEmojiPicker === message.id && (
                          <div className="absolute bottom-full mb-1 bg-transparent rounded-lg px-0.5 py-1 flex gap-0 z-10">
                            {['👍', '❤️', '😂'].map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => handleReaction(message.id, emoji)}
                                className="text-sm hover:scale-110 transition-transform px-1.5 py-0.5 bg-gray-100 rounded"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* 編輯/刪除按鈕 - 只有自己的訊息才顯示 */}
                      {isOwnMessage && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleStartEdit(message)}
                            className="text-xs text-gray-600 hover:text-indigo-600 underline"
                          >
                            編輯
                          </button>
                          <button
                            onClick={() => handleDelete(message.id)}
                            className="text-xs text-gray-600 hover:text-red-600 underline"
                          >
                            刪除
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* 圖片放大 Modal */}
      {imageModal && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
          onClick={() => setImageModal(null)}
        >
          <img src={imageModal} alt="enlarged" className="max-w-4xl max-h-screen" />
        </div>
      )}
    </>
  );
}
