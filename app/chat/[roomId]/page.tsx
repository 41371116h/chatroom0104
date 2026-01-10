'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, get, remove } from 'firebase/database';
import MessageList from '@/components/MessageList';
import MessageInput from '@/components/MessageInput';
import { User } from '@/lib/types';
import { toast, Toaster } from 'sonner';
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Avatar,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Chip,
  Paper,
  Divider,
} from '@mui/material';
import {
  ArrowBack,
  MoreVert,
  ExitToApp,
  Info,
  Logout,
  People,
  Close,
  Brightness4 as DarkModeIcon,
  Brightness7 as LightModeIcon,
} from '@mui/icons-material';
import { useThemeMode } from '@/components/ThemeRegistry';

export default function RoomChatPage() {
  const { mode, toggleTheme } = useThemeMode();
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [roomName, setRoomName] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [roomCreator, setRoomCreator] = useState<string>('');
  const [members, setMembers] = useState<string[]>([]);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [isOneOnOne, setIsOneOnOne] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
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

    // 直接監聽聊天室資料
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

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLeaveGroupClick = () => {
    handleMenuClose();
    if (isOneOnOne) {
      toast.warning('一對一聊天室無法退出，請使用刪除功能');
      return;
    }
    setShowLeaveDialog(true);
  };

  const handleLeaveGroupConfirm = async () => {
    setShowLeaveDialog(false);

    try {
      const database = getFirebaseDatabase();
      // 從成員列表中移除自己
      await remove(ref(database, `rooms/${roomId}/members/${username}`));

      toast.success('已退出群組');
      router.push('/rooms');
    } catch (error) {
      console.error('退出群組失敗:', error);
      toast.error('退出群組失敗，請稍後再試');
    }
  };

  const handleShowMembers = () => {
    handleMenuClose();
    setShowMembersModal(true);
  };

  // 生成用戶頭像顏色
  const getAvatarColor = (name: string) => {
    const colors = [
      '#0ea5e9',
      '#06b6d4',
      '#f093fb',
      '#4facfe',
      '#43e97b',
      '#fa709a',
      '#fee140',
      '#30cfd0',
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  if (!username) {
    return null;
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        bgcolor: 'background.default',
      }}
    >
      {/* 頂部導覽列 */}
      <AppBar
        position="static"
        elevation={0}
        color="primary"
        sx={{
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
        }}
      >
        <Toolbar>
          {/* 返回按鈕 */}
          <IconButton
            edge="start"
            color="inherit"
            onClick={handleBackToRooms}
            sx={{
              mr: 2,
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
          >
            <ArrowBack />
          </IconButton>

          {/* 聊天室資訊 */}
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {displayName || roomName}
            </Typography>
            {!isOneOnOne && (
              <Typography variant="caption" sx={{ opacity: 0.8 }}>
                {members.length} 位成員
              </Typography>
            )}
          </Box>

          {/* 當前用戶 */}
          <Box sx={{ display: 'flex', alignItems: 'center', mr: 1 }}>
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: getAvatarColor(username),
                fontSize: '0.875rem',
                mr: 1,
              }}
            >
              {username.charAt(0).toUpperCase()}
            </Avatar>
            <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
              {username}
            </Typography>
          </Box>

          {/* 主題切換按鈕 */}
          <IconButton
            onClick={toggleTheme}
            color="inherit"
            sx={{
              mr: 1,
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
          >
            {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>

          {/* 更多選項按鈕 */}
          <IconButton
            color="inherit"
            onClick={handleMenuOpen}
            sx={{
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
              },
            }}
          >
            <MoreVert />
          </IconButton>

          {/* 選項菜單 */}
          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleMenuClose}
            PaperProps={{
              elevation: 3,
              sx: {
                mt: 1,
                minWidth: 200,
                borderRadius: 2,
              },
            }}
          >
            <MenuItem onClick={handleShowMembers}>
              <People sx={{ mr: 1.5, color: 'primary.main' }} />
              成員列表
            </MenuItem>
            {!isOneOnOne && (
              <MenuItem onClick={handleLeaveGroupClick}>
                <ExitToApp sx={{ mr: 1.5, color: 'error.main' }} />
                退出群組
              </MenuItem>
            )}
            <Divider sx={{ my: 0.5 }} />
            <MenuItem onClick={handleLogout}>
              <Logout sx={{ mr: 1.5, color: 'text.secondary' }} />
              登出
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* 聊天訊息區域 */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          overflow: 'hidden',
          maxWidth: '1200px',
          width: '100%',
          mx: 'auto',
          px: { xs: 1, sm: 2 },
          py: 2,
        }}
      >
        <MessageList currentUsername={username} roomId={roomId} />
      </Box>

      {/* 訊息輸入區域 */}
      <Paper
        elevation={8}
        sx={{
          borderTop: '1px solid',
          borderColor: 'divider',
          backgroundColor: 'background.paper',
        }}
      >
        <Box
          sx={{
            maxWidth: '1200px',
            mx: 'auto',
            px: { xs: 1, sm: 2 },
            py: 1.5,
          }}
        >
          <MessageInput username={username} roomId={roomId} />
        </Box>
      </Paper>

      {/* 成員列表 Dialog */}
      <Dialog
        open={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle
          sx={{
            bgcolor: 'primary.main',
            color: 'white',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <People sx={{ mr: 1 }} />
            <Typography variant="h6">成員列表</Typography>
          </Box>
          <IconButton
            onClick={() => setShowMembersModal(false)}
            sx={{ color: 'white' }}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            共 {members.length} 位成員
          </Typography>
          <List sx={{ maxHeight: 400, overflow: 'auto' }}>
            {members.map((member, index) => (
              <ListItem
                key={member}
                sx={{
                  borderRadius: 2,
                  mb: 1,
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                  transition: 'all 0.2s',
                  '&:hover': {
                    boxShadow: 2,
                    transform: 'translateY(-2px)',
                  },
                }}
              >
                <ListItemAvatar>
                  <Avatar
                    sx={{
                      bgcolor: getAvatarColor(member),
                      fontWeight: 600,
                    }}
                  >
                    {member.charAt(0).toUpperCase()}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={member}
                  primaryTypographyProps={{
                    fontWeight: member === roomCreator ? 600 : 400,
                  }}
                />
                {member === roomCreator && (
                  <Chip
                    label="群主"
                    size="small"
                    sx={{
                      background: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
                      color: 'white',
                      fontWeight: 600,
                    }}
                  />
                )}
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setShowMembersModal(false)}
            variant="contained"
            color="primary"
            fullWidth
            sx={{
              py: 1.2,
              fontWeight: 600,
            }}
          >
            關閉
          </Button>
        </DialogActions>
      </Dialog>

      {/* 退出群組確認 Dialog */}
      <Dialog
        open={showLeaveDialog}
        onClose={() => setShowLeaveDialog(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', color: 'error.main' }}>
            <ExitToApp sx={{ mr: 1 }} />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              退出群組
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography>
            確定要退出此群組嗎？退出後將無法查看群組訊息。
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setShowLeaveDialog(false)}
            variant="outlined"
            sx={{ mr: 1 }}
          >
            取消
          </Button>
          <Button
            onClick={handleLeaveGroupConfirm}
            variant="contained"
            color="error"
            sx={{ fontWeight: 600 }}
          >
            確定退出
          </Button>
        </DialogActions>
      </Dialog>

      <Toaster position="top-center" richColors />
    </Box>
  );
}
