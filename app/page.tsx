'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, set, get } from 'firebase/database';
import { User } from '@/lib/types';
import { toast, Toaster } from 'sonner';
import {
  Box,
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  CircularProgress,
  Stack,
  Fade,
  alpha
} from '@mui/material';
import {
  ChatBubble as ChatBubbleIcon,
  Login as LoginIcon,
  ArrowBack as ArrowBackIcon
} from '@mui/icons-material';

export default function Home() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const [username, setUsername] = useState('');
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [needsUsername, setNeedsUsername] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;

    const checkUser = async () => {
      if (authenticated && user) {
        const db = getFirebaseDatabase();
        const userRef = ref(db, `users/${user.id}`);
        const snapshot = await get(userRef);

        if (snapshot.exists()) {
          const userData = snapshot.val();
          sessionStorage.setItem('userId', user.id);
          sessionStorage.setItem('username', userData.username);
          router.push('/rooms');
        } else {
          setNeedsUsername(true);
        }
      }
    };

    checkUser();
  }, [ready, authenticated, user, router]);

  const handleSetupUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !user) return;

    setIsSettingUp(true);
    try {
      const db = getFirebaseDatabase();

      // 檢查用戶名是否已被使用
      const usersRef = ref(db, 'users');
      const snapshot = await get(usersRef);

      if (snapshot.exists()) {
        const users = snapshot.val();
        const existingUser = (Object.values(users) as User[]).find(
          (u: User) => u.username === username.trim()
        );

        if (existingUser) {
          toast.error('此用戶名稱已被使用，請選擇其他名稱');
          setIsSettingUp(false);
          return;
        }
      }

      const userRef = ref(db, `users/${user.id}`);
      await set(userRef, {
        id: user.id,
        username: username.trim(),
        email: user.email?.address || '',
        createdAt: Date.now(),
      });

      sessionStorage.setItem('userId', user.id);
      sessionStorage.setItem('username', username.trim());

      toast.success(`歡迎，${username.trim()}！`);
      router.push('/rooms');
    } catch (error) {
      console.error('Error setting up user:', error);
      toast.error('設定用戶資料失敗，請稍後再試');
    } finally {
      setIsSettingUp(false);
    }
  };

  if (!ready) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress size={60} sx={{ color: 'white' }} />
      </Box>
    );
  }

  if (needsUsername) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
          py: 4,
        }}
      >
        <Container maxWidth="sm">
          <Fade in timeout={800}>
            <Paper
              elevation={24}
              sx={{
                p: 5,
                borderRadius: 4,
                background: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(10px)',
              }}
            >
              <Stack spacing={4} alignItems="center">
                <Box
                  sx={{
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 8px 32px rgba(14, 165, 233, 0.4)',
                  }}
                >
                  <ChatBubbleIcon sx={{ fontSize: 40, color: 'white' }} />
                </Box>

                <Typography variant="h4" fontWeight={700} textAlign="center" color="primary">
                  設定您的用戶名稱
                </Typography>

                <Typography variant="body1" color="text.secondary" textAlign="center">
                  請選擇一個獨特的用戶名稱來開始使用
                </Typography>

                <Box component="form" onSubmit={handleSetupUsername} sx={{ width: '100%' }}>
                  <Stack spacing={3}>
                    <TextField
                      fullWidth
                      label="用戶名稱"
                      variant="outlined"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="輸入您的用戶名稱..."
                      required
                      inputProps={{ minLength: 2, maxLength: 20 }}
                      disabled={isSettingUp}
                      autoFocus
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          '&:hover fieldset': {
                            borderColor: 'primary.main',
                          },
                        },
                      }}
                    />

                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      size="large"
                      fullWidth
                      disabled={!username.trim() || isSettingUp}
                      sx={{
                        py: 1.5,
                        fontSize: '1.1rem',
                        fontWeight: 600,
                        transition: 'all 0.3s ease',
                      }}
                    >
                      {isSettingUp ? <CircularProgress size={24} sx={{ color: 'white' }} /> : '開始使用'}
                    </Button>

                    <Button
                      variant="text"
                      startIcon={<ArrowBackIcon />}
                      onClick={() => {
                        logout();
                        setNeedsUsername(false);
                      }}
                      sx={{ color: 'text.secondary' }}
                    >
                      返回登入
                    </Button>
                  </Stack>
                </Box>
              </Stack>
            </Paper>
          </Fade>
        </Container>
        <Toaster position="top-center" richColors />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8f9fa',
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          width: '200%',
          height: '200%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px',
          animation: 'drift 20s linear infinite',
        },
        '@keyframes drift': {
          '0%': { transform: 'translate(0, 0)' },
          '100%': { transform: 'translate(50px, 50px)' },
        },
      }}
    >
      <Container maxWidth="sm">
        <Fade in timeout={800}>
          <Paper
            elevation={24}
            sx={{
              p: 6,
              borderRadius: 4,
              background: 'rgba(255, 255, 255, 0.98)',
              backdropFilter: 'blur(10px)',
              position: 'relative',
              zIndex: 1,
            }}
          >
            <Stack spacing={4} alignItems="center">
              <Box
                sx={{
                  width: 100,
                  height: 100,
                  borderRadius: '50%',
                  bgcolor: 'primary.main',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 12px 40px rgba(14, 165, 233, 0.5)',
                  animation: 'pulse 2s ease-in-out infinite',
                  '@keyframes pulse': {
                    '0%, 100%': { transform: 'scale(1)' },
                    '50%': { transform: 'scale(1.05)' },
                  },
                }}
              >
                <ChatBubbleIcon sx={{ fontSize: 50, color: 'white' }} />
              </Box>

              <Stack spacing={1} alignItems="center">
                <Typography
                  variant="h3"
                  fontWeight={800}
                  textAlign="center"
                  color="text.primary"
                  sx={{
                    background: 'linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}
                >
                  歡迎來到聊天室
                </Typography>

                <Typography variant="body1" color="text.secondary" textAlign="center">
                  連接朋友，分享時刻
                </Typography>
              </Stack>

              <Button
                variant="contained"
                color="primary"
                size="large"
                fullWidth
                startIcon={<LoginIcon />}
                onClick={() => login()}
                sx={{
                  py: 2,
                  fontSize: '1.1rem',
                  fontWeight: 600,
                  transition: 'all 0.3s ease',
                }}
              >
                登入或註冊
              </Button>

              <Typography variant="caption" color="text.secondary" textAlign="center">
                點擊後選擇您喜歡的登入方式
              </Typography>
            </Stack>
          </Paper>
        </Fade>
      </Container>
      <Toaster position="top-center" richColors />
    </Box>
  );
}
