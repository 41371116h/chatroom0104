'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, push, set, update, remove, get } from 'firebase/database';
import { Room, Message, User, Friend } from '@/lib/types';
import { toast, Toaster } from 'sonner';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Card,
  CardContent,
  CardActions,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Badge,
  IconButton,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  ListItemButton,
  Checkbox,
  Box,
  Container,
  Fade,
  Zoom,
  Paper,
} from '@mui/material';
import {
  Chat as ChatIcon,
  AddCircle as AddCircleIcon,
  People as PeopleIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Logout as LogoutIcon,
  Person as PersonIcon,
  Star as StarIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  GroupAdd as GroupAddIcon,
  Brightness4 as DarkModeIcon,
  Brightness7 as LightModeIcon,
} from '@mui/icons-material';
import { useThemeMode } from '@/components/ThemeRegistry';

export default function RoomsPage() {
  const { logout } = usePrivy();
  const { mode, toggleTheme } = useThemeMode();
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
  const [creatorDisplayNames, setCreatorDisplayNames] = useState<{[roomId: string]: string}>({});
  const [showEditUsername, setShowEditUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false);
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

        // 處理一對一聊天室的顯示名稱和建立者名稱
        const displayNames: {[roomId: string]: string} = {};
        const creatorNames: {[roomId: string]: string} = {};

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

          // 處理建立者名稱（如果 createdBy 是 userId 格式）
          if (room.createdBy && room.createdBy.startsWith('did:privy:')) {
            const creatorRef = ref(database, `users/${room.createdBy}`);
            const creatorSnapshot = await get(creatorRef);
            if (creatorSnapshot.exists()) {
              const creator = creatorSnapshot.val() as User;
              creatorNames[room.id] = creator.username;
            } else {
              creatorNames[room.id] = room.createdBy;
            }
          } else {
            creatorNames[room.id] = room.createdBy;
          }
        }

        setRoomDisplayNames(displayNames);
        setCreatorDisplayNames(creatorNames);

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
        createdBy: username,
        members: members,
        isOneOnOne: false,
      });

      setNewRoomName('');
      setSelectedFriends([]);
      setShowCreateModal(false);
      router.push(`/chat/${newRoomRef.key}`);
    } catch (error) {
      console.error('建立聊天室失敗:', error);
      toast.error('建立聊天室失敗，請稍後再試');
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
      toast.warning('只有建立者可以修改聊天室名稱');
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
      toast.error('更新失敗');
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

      toast.success('聊天室已刪除');
    } catch (error) {
      console.error('刪除聊天室失敗:', error);
      toast.error('刪除失敗，請稍後再試');
    }
  };

  const handleLogout = async () => {
    try {
      sessionStorage.removeItem('userId');
      sessionStorage.removeItem('username');
      await logout();
      router.push('/');
    } catch (error) {
      console.error('登出失敗:', error);
      // 即使 Privy logout 失敗，也清除 session 並跳轉
      router.push('/');
    }
  };

  const handleUpdateUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || isUpdatingUsername) return;

    if (newUsername.trim() === username) {
      toast.info('新名稱與目前名稱相同');
      return;
    }

    setIsUpdatingUsername(true);
    try {
      const database = getFirebaseDatabase();

      // 檢查新用戶名是否已被使用
      const usersRef = ref(database, 'users');
      const snapshot = await get(usersRef);

      if (snapshot.exists()) {
        const users = snapshot.val();
        const existingUser = (Object.values(users) as User[]).find(
          (u: User) => u.username === newUsername.trim() && u.id !== userId
        );

        if (existingUser) {
          toast.error('此用戶名稱已被使用，請選擇其他名稱');
          setIsUpdatingUsername(false);
          return;
        }
      }

      // 更新用戶資料
      const userRef = ref(database, `users/${userId}`);
      await update(userRef, {
        username: newUsername.trim(),
      });

      // 更新所有好友關係中的用戶名稱
      const friendsSnapshot = await get(ref(database, 'friends'));
      if (friendsSnapshot.exists()) {
        const allFriends = friendsSnapshot.val();
        const updates: any = {};

        // 找出所有包含當前用戶的好友關係
        Object.entries(allFriends).forEach(([friendOwnerId, friends]: [string, any]) => {
          Object.entries(friends).forEach(([friendId, friendData]: [string, any]) => {
            if (friendId === userId) {
              // 更新別人的好友列表中我的名稱
              updates[`friends/${friendOwnerId}/${userId}/username`] = newUsername.trim();
            }
          });
        });

        // 批次更新
        if (Object.keys(updates).length > 0) {
          await update(ref(database), updates);
        }
      }

      // 更新 sessionStorage
      sessionStorage.setItem('username', newUsername.trim());
      setUsername(newUsername.trim());
      setShowEditUsername(false);
      setNewUsername('');
      toast.success('用戶名稱已更新！');
    } catch (error) {
      console.error('更新用戶名稱失敗:', error);
      toast.error('更新失敗，請稍後再試');
    } finally {
      setIsUpdatingUsername(false);
    }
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
    <Box
      sx={{
        minHeight: '100vh',
        position: 'relative',
      }}
    >
      <AppBar
        position="sticky"
        color="default"
        sx={{
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
        }}
      >
        <Toolbar sx={{ maxWidth: 1200, width: '100%', mx: 'auto', px: { xs: 2, sm: 3 } }}>
          <ChatIcon sx={{ mr: 2, fontSize: 32 }} />
          <Typography variant="h5" component="h1" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            聊天室列表
          </Typography>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button
              variant="contained"
              startIcon={<PeopleIcon />}
              onClick={navigateToFriends}
              sx={{
                bgcolor: 'success.main',
                '&:hover': { bgcolor: 'success.dark' },
                display: { xs: 'none', sm: 'flex' },
              }}
            >
              好友列表
            </Button>
            <IconButton
              color="inherit"
              onClick={navigateToFriends}
              sx={{ display: { xs: 'flex', sm: 'none' } }}
            >
              <PeopleIcon />
            </IconButton>

            <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1 }}>
              <PersonIcon sx={{ fontSize: 20 }} />
              <Typography variant="body2">
                <strong>{username}</strong>
              </Typography>
              <Button
                size="small"
                onClick={() => {
                  setShowEditUsername(true);
                  setNewUsername(username);
                }}
                sx={{
                  color: mode === 'dark' ? 'rgba(255,255,255,0.8)' : 'text.primary',
                  '&:hover': { color: mode === 'dark' ? 'white' : 'primary.main' },
                  textDecoration: 'underline',
                  textTransform: 'none',
                  minWidth: 'auto',
                }}
              >
                修改名稱
              </Button>
            </Box>

            <IconButton
              onClick={toggleTheme}
              color="inherit"
              sx={{ mx: 1 }}
            >
              {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>

            <Button
              variant="outlined"
              color="error"
              startIcon={<LogoutIcon />}
              onClick={handleLogout}
              sx={{
                display: { xs: 'none', sm: 'flex' },
                borderColor: 'error.main',
                color: 'error.main',
                '&:hover': {
                  borderColor: 'error.dark',
                  bgcolor: 'error.main',
                  color: 'white',
                },
              }}
            >
              登出
            </Button>
            <IconButton
              color="inherit"
              onClick={handleLogout}
              sx={{ display: { xs: 'flex', sm: 'none' } }}
            >
              <LogoutIcon />
            </IconButton>
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4, position: 'relative', zIndex: 1 }}>
        {/* 建立新聊天室按鈕 */}
        <Zoom in timeout={500}>
          <Paper
            elevation={8}
            sx={{
              p: 3,
              mb: 3,
              borderRadius: 3,
            }}
          >
            <Button
              fullWidth
              variant="contained"
              color="primary"
              size="large"
              startIcon={<AddCircleIcon />}
              onClick={() => setShowCreateModal(true)}
              sx={{
                py: 1.5,
                transition: 'all 0.3s ease',
                fontWeight: 'bold',
                fontSize: '1.1rem',
              }}
            >
              建立新聊天室
            </Button>
          </Paper>
        </Zoom>

        {/* 聊天室列表 */}
        <Fade in timeout={800}>
          <Paper
            elevation={8}
            sx={{
              p: 4,
              borderRadius: 3,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 1 }}>
              <ChatIcon sx={{ color: '#0ea5e9', fontSize: 28 }} />
              <Typography variant="h5" sx={{ fontWeight: 'bold', color: 'text.primary' }}>
                現有聊天室
              </Typography>
              <Chip
                label={rooms.length}
                size="small"
                color="primary"
                sx={{
                  fontWeight: 'bold',
                }}
              />
            </Box>

            {rooms.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 8 }}>
                <ChatIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2, opacity: 0.3 }} />
                <Typography variant="h6" color="text.secondary" gutterBottom>
                  目前沒有聊天室
                </Typography>
                <Typography variant="body2" color="text.disabled">
                  建立一個新的聊天室開始聊天吧！
                </Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {rooms.map((room, index) => {
                  const unreadCount = unreadCounts[room.id] || 0;
                  const isCreator = room.createdBy === username || room.createdBy === userId;
                  const isOneOnOne = room.isOneOnOne;
                  const displayName = isOneOnOne && roomDisplayNames[room.id]
                    ? roomDisplayNames[room.id]
                    : room.name;

                  return (
                    <Zoom in key={room.id} style={{ transitionDelay: `${index * 50}ms` }}>
                      <Card
                        elevation={unreadCount > 0 ? 12 : 3}
                        sx={{
                          borderRadius: 2,
                          border: unreadCount > 0 ? '2px solid' : '1px solid',
                          borderColor: unreadCount > 0 ? 'primary.main' : 'divider',
                          bgcolor: unreadCount > 0 ? 'action.selected' : 'background.paper',
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            transform: 'translateY(-4px)',
                            boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
                          },
                        }}
                      >
                        <CardContent sx={{ pb: 1 }}>
                          {editingRoomId === room.id && !isOneOnOne ? (
                            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                              <TextField
                                fullWidth
                                size="small"
                                value={editRoomName}
                                onChange={(e) => setEditRoomName(e.target.value)}
                                autoFocus
                              />
                              <IconButton
                                size="small"
                                color="success"
                                onClick={() => handleSaveRoomName(room.id)}
                              >
                                <CheckIcon />
                              </IconButton>
                              <IconButton
                                size="small"
                                color="default"
                                onClick={() => setEditingRoomId(null)}
                              >
                                <CloseIcon />
                              </IconButton>
                            </Box>
                          ) : (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                              <Avatar
                                sx={{
                                  bgcolor: isOneOnOne ? '#4caf50' : 'linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)',
                                  background: isOneOnOne ? '#4caf50' : 'linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)',
                                  width: 40,
                                  height: 40,
                                }}
                              >
                                {isOneOnOne ? <PersonIcon /> : <ChatIcon />}
                              </Avatar>
                              <Box sx={{ flex: 1 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Typography
                                    variant="h6"
                                    sx={{
                                      fontWeight: unreadCount > 0 ? 'bold' : 600,
                                      fontSize: '1.1rem',
                                    }}
                                  >
                                    {displayName}
                                  </Typography>
                                  {isCreator && !isOneOnOne && (
                                    <StarIcon sx={{ color: '#ffc107', fontSize: 20 }} />
                                  )}
                                  {unreadCount > 0 && (
                                    <Badge
                                      badgeContent={unreadCount}
                                      color="error"
                                      max={99}
                                      sx={{
                                        '& .MuiBadge-badge': {
                                          fontSize: '0.75rem',
                                          fontWeight: 'bold',
                                        },
                                      }}
                                    />
                                  )}
                                </Box>
                              </Box>
                            </Box>
                          )}

                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                            建立者：{creatorDisplayNames[room.id] || room.createdBy} • {formatTime(room.createdAt)}
                          </Typography>

                          {room.lastMessage && (
                            <Box
                              sx={{
                                mt: 1.5,
                                p: 1.5,
                                bgcolor: unreadCount > 0 ? 'action.hover' : 'action.hover',
                                borderRadius: 1,
                                borderLeft: unreadCount > 0 ? '3px solid' : '3px solid transparent',
                                borderLeftColor: unreadCount > 0 ? 'primary.main' : 'transparent',
                              }}
                            >
                              <Typography
                                variant="body2"
                                sx={{
                                  fontWeight: unreadCount > 0 ? 600 : 400,
                                  color: unreadCount > 0 ? 'text.primary' : 'text.secondary',
                                }}
                              >
                                <strong>{room.lastMessage.username}:</strong> {room.lastMessage.text}
                              </Typography>
                              <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: 'block' }}>
                                {formatTime(room.lastMessage.timestamp)}
                              </Typography>
                            </Box>
                          )}

                          {room.members && (
                            <Chip
                              size="small"
                              icon={<PeopleIcon />}
                              label={`${Object.keys(room.members).length} 人`}
                              sx={{ mt: 1, fontSize: '0.75rem' }}
                              variant="outlined"
                            />
                          )}
                        </CardContent>

                        <CardActions sx={{ justifyContent: 'flex-end', gap: 1, px: 2, pb: 2 }}>
                          {isCreator && editingRoomId !== room.id && !isOneOnOne && (
                            <Button
                              size="medium"
                              startIcon={<EditIcon />}
                              onClick={() => handleStartEditRoom(room)}
                              sx={{ textTransform: 'none' }}
                            >
                              重新命名
                            </Button>
                          )}
                          <Button
                            variant="outlined"
                            color="error"
                            size="medium"
                            startIcon={<DeleteIcon />}
                            onClick={() => handleDeleteRoom(room.id, displayName)}
                            sx={{ px: 2, py: 1 }}
                          >
                            刪除
                          </Button>
                          <Button
                            variant="contained"
                            color="primary"
                            size="medium"
                            startIcon={<ChatIcon />}
                            onClick={() => handleJoinRoom(room.id)}
                            sx={{ px: 2, py: 1 }}
                          >
                            進入
                          </Button>
                        </CardActions>
                      </Card>
                    </Zoom>
                  );
                })}
              </Box>
            )}
          </Paper>
        </Fade>
      </Container>

      {/* 更改使用者名稱 Dialog */}
      <Dialog
        open={showEditUsername}
        onClose={() => {
          if (!isUpdatingUsername) {
            setShowEditUsername(false);
            setNewUsername('');
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          },
        }}
      >
        <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonIcon sx={{ color: '#0ea5e9' }} />
          <Typography variant="h6" component="span" sx={{ fontWeight: 'bold' }}>
            更改使用者名稱
          </Typography>
        </DialogTitle>
        <form onSubmit={handleUpdateUsername}>
          <DialogContent sx={{ pt: 2 }}>
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                目前名稱
              </Typography>
              <TextField
                fullWidth
                value={username}
                disabled
                sx={{
                  '& .MuiInputBase-root': {
                    bgcolor: 'rgba(0,0,0,0.05)',
                  },
                }}
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                新名稱
              </Typography>
              <TextField
                fullWidth
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="輸入新的使用者名稱..."
                disabled={isUpdatingUsername}
                required
                inputProps={{
                  minLength: 2,
                  maxLength: 20,
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&.Mui-focused fieldset': {
                      borderColor: '#0ea5e9',
                      borderWidth: 2,
                    },
                  },
                }}
              />
            </Box>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button
              onClick={() => {
                setShowEditUsername(false);
                setNewUsername('');
              }}
              disabled={isUpdatingUsername}
              variant="outlined"
              sx={{ flex: 1 }}
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={!newUsername.trim() || isUpdatingUsername || newUsername.trim() === username}
              variant="contained"
              sx={{
                flex: 1,
                background: '#f8f9fa',
                '&:hover': {
                  background: 'linear-gradient(135deg, #0284c7 0%, #0891b2 100%)',
                },
                '&.Mui-disabled': {
                  background: 'rgba(0,0,0,0.12)',
                },
              }}
            >
              {isUpdatingUsername ? '更新中...' : '確認更新'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* 建立聊天室 Dialog */}
      <Dialog
        open={showCreateModal}
        onClose={() => {
          if (!isCreating) {
            setShowCreateModal(false);
            setNewRoomName('');
            setSelectedFriends([]);
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          },
        }}
      >
        <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <GroupAddIcon sx={{ color: '#0ea5e9' }} />
          <Typography variant="h6" component="span" sx={{ fontWeight: 'bold' }}>
            建立新聊天室
          </Typography>
        </DialogTitle>
        <form onSubmit={handleCreateRoom}>
          <DialogContent sx={{ pt: 2 }}>
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
                聊天室名稱
              </Typography>
              <TextField
                fullWidth
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="輸入聊天室名稱..."
                disabled={isCreating}
                required
                inputProps={{
                  maxLength: 30,
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    '&.Mui-focused fieldset': {
                      borderColor: '#0ea5e9',
                      borderWidth: 2,
                    },
                  },
                }}
              />
            </Box>

            <Box>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PeopleIcon sx={{ fontSize: 18 }} />
                邀請好友（可選）
              </Typography>
              {friends.length === 0 ? (
                <Typography variant="body2" color="text.disabled" sx={{ fontStyle: 'italic', py: 2 }}>
                  目前沒有好友
                </Typography>
              ) : (
                <Paper
                  variant="outlined"
                  sx={{
                    maxHeight: 240,
                    overflow: 'auto',
                    borderRadius: 2,
                  }}
                >
                  <List sx={{ py: 0 }}>
                    {friends.map((friend, index) => (
                      <ListItem
                        key={friend.userId}
                        disablePadding
                        divider={index < friends.length - 1}
                      >
                        <ListItemButton
                          onClick={() => toggleFriendSelection(friend.userId)}
                          disabled={isCreating}
                          sx={{
                            '&:hover': {
                              bgcolor: 'rgba(102, 126, 234, 0.08)',
                            },
                          }}
                        >
                          <Checkbox
                            checked={selectedFriends.includes(friend.userId)}
                            disabled={isCreating}
                            sx={{
                              color: '#0ea5e9',
                              '&.Mui-checked': {
                                color: '#0ea5e9',
                              },
                            }}
                          />
                          <ListItemAvatar>
                            <Avatar sx={{ bgcolor: '#4caf50', width: 32, height: 32 }}>
                              <PersonIcon sx={{ fontSize: 20 }} />
                            </Avatar>
                          </ListItemAvatar>
                          <ListItemText
                            primary={friend.username}
                            primaryTypographyProps={{
                              fontWeight: selectedFriends.includes(friend.userId) ? 600 : 400,
                            }}
                          />
                        </ListItemButton>
                      </ListItem>
                    ))}
                  </List>
                </Paper>
              )}
            </Box>

            {selectedFriends.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Chip
                  icon={<PeopleIcon />}
                  label={`已選擇 ${selectedFriends.length} 位好友`}
                  color="primary"
                  sx={{
                    background: '#f8f9fa',
                    color: 'white',
                  }}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button
              onClick={() => {
                setShowCreateModal(false);
                setNewRoomName('');
                setSelectedFriends([]);
              }}
              disabled={isCreating}
              variant="outlined"
              sx={{ flex: 1 }}
            >
              取消
            </Button>
            <Button
              type="submit"
              disabled={!newRoomName.trim() || isCreating}
              variant="contained"
              sx={{
                flex: 1,
                background: '#f8f9fa',
                '&:hover': {
                  background: 'linear-gradient(135deg, #0284c7 0%, #0891b2 100%)',
                },
                '&.Mui-disabled': {
                  background: 'rgba(0,0,0,0.12)',
                },
              }}
            >
              {isCreating ? '建立中...' : '建立'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Toaster position="top-center" richColors />
    </Box>
  );
}
