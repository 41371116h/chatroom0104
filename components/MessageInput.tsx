'use client';

import { useState, useEffect, useRef } from 'react';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, push, set, onValue, remove } from 'firebase/database';
import { TypingStatus } from '@/lib/types';
import { TextField, Button, Box, Typography } from '@mui/material';
import { Send as SendIcon } from '@mui/icons-material';
import { toast } from 'sonner';

interface MessageInputProps {
  username: string;
  roomId?: string;
}

export default function MessageInput({ username, roomId }: MessageInputProps) {
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 監聽正在輸入中的使用者
  useEffect(() => {
    const database = getFirebaseDatabase();
    const typingPath = roomId ? `typing/${roomId}` : 'typing/global';
    const typingRef = ref(database, typingPath);

    const unsubscribe = onValue(typingRef, (snapshot) => {
      const data: TypingStatus = snapshot.val() || {};
      const now = Date.now();
      const activeTypers = Object.entries(data)
        .filter(([user, timestamp]) => user !== username && now - timestamp < 3000)
        .map(([user]) => user);
      setTypingUsers(activeTypers);
    });

    return () => {
      unsubscribe();
      // 清除正在輸入狀態
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [roomId, username]);

  // 更新正在輸入中狀態
  const updateTypingStatus = () => {
    const database = getFirebaseDatabase();
    const typingPath = roomId ? `typing/${roomId}` : 'typing/global';
    const userTypingRef = ref(database, `${typingPath}/${username}`);

    // 清除舊的 timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // 設定正在輸入
    set(userTypingRef, Date.now());

    // 3 秒後清除
    typingTimeoutRef.current = setTimeout(() => {
      remove(userTypingRef);
    }, 3000);
  };

  const handleMessageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage(e.target.value);
    if (e.target.value.trim()) {
      updateTypingStatus();
    }
  };

  // 處理圖片貼上
  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          await handleImageFile(file);
        }
        return;
      }
    }
  };

  // 處理圖片檔案
  const handleImageFile = async (file: File) => {
    // 檢查檔案大小 (2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('圖片大小不能超過 2MB');
      return;
    }

    setIsSending(true);

    try {
      // 轉換為 base64
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Image = e.target?.result as string;
        await sendMessage(base64Image);
      };
      reader.onerror = () => {
        toast.error('圖片讀取失敗');
        setIsSending(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('處理圖片失敗:', error);
      toast.error('處理圖片失敗，請稍後再試');
      setIsSending(false);
    }
  };

  const sendMessage = async (imageUrl?: string) => {
    const database = getFirebaseDatabase();

    // 建立訊息資料
    const newMessage = {
      username,
      text: message.trim() || (imageUrl ? '（圖片）' : ''),
      timestamp: Date.now(),
      ...(imageUrl && { imageUrl }),
    };

    // 根據是否有 roomId 決定資料路徑
    const messagesPath = roomId ? `roomMessages/${roomId}` : 'messages';
    const messagesRef = ref(database, messagesPath);
    await push(messagesRef, newMessage);

    // 更新聊天室最後訊息
    if (roomId) {
      const roomRef = ref(database, `rooms/${roomId}/lastMessage`);
      await set(roomRef, {
        text: newMessage.text,
        timestamp: newMessage.timestamp,
        username,
      });
    }

    // 清除正在輸入狀態
    const typingPath = roomId ? `typing/${roomId}` : 'typing/global';
    const userTypingRef = ref(database, `${typingPath}/${username}`);
    await remove(userTypingRef);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!message.trim() || isSending) return;

    setIsSending(true);

    try {
      await sendMessage();

      // 清空輸入框
      setMessage('');
    } catch (error) {
      console.error('發送訊息失敗:', error);
      toast.error('發送訊息失敗，請稍後再試');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Ctrl/Cmd + Enter 發送訊息
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  return (
    <Box>
      {/* 正在輸入中提示 */}
      {typingUsers.length > 0 && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mb: 1,
            px: 1,
            animation: 'pulse 1.5s ease-in-out infinite',
            '@keyframes pulse': {
              '0%, 100%': { opacity: 1 },
              '50%': { opacity: 0.5 },
            },
          }}
        >
          {typingUsers.join(', ')} 正在輸入中...
        </Typography>
      )}

      <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', gap: 1.5 }}>
        <TextField
          inputRef={textareaRef}
          value={message}
          onChange={handleMessageChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="輸入訊息... (可直接貼上圖片 / Ctrl+Enter 發送)"
          multiline
          maxRows={4}
          fullWidth
          disabled={isSending}
          inputProps={{
            maxLength: 500,
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 2,
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          color="primary"
          disabled={!message.trim() || isSending}
          endIcon={<SendIcon />}
          sx={{
            minWidth: 100,
            borderRadius: 2,
            fontWeight: 600,
          }}
        >
          {isSending ? '發送中' : '發送'}
        </Button>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ mt: 1, px: 1, display: 'block' }}>
        提示：可以直接 Ctrl+V 貼上圖片
      </Typography>
    </Box>
  );
}
