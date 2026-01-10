'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { getFirebaseDatabase } from '@/lib/firebase';
import { ref, onValue, push, set, get, remove, update } from 'firebase/database';
import { Friend, User, FriendRequest } from '@/lib/types';
import { toast, Toaster } from 'sonner';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Container,
  Box,
  Tabs,
  Tab,
  Card,
  CardContent,
  TextField,
  Avatar,
  Badge,
  List,
  ListItem,
  Chip,
  Collapse,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  People as PeopleIcon,
  PersonAdd as PersonAddIcon,
  Search as SearchIcon,
  Chat as ChatIcon,
  PersonRemove as PersonRemoveIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Cancel as CancelIcon,
  Send as SendIcon,
  Inbox as InboxIcon,
  Outbox as OutboxIcon,
  ChatBubble as ChatBubbleIcon,
  Logout as LogoutIcon,
  Brightness4 as DarkModeIcon,
  Brightness7 as LightModeIcon,
} from '@mui/icons-material';
import { useThemeMode } from '@/components/ThemeRegistry';

type TabType = 0 | 1 | 2;

export default function FriendsPage() {
  const { logout } = usePrivy();
  const { mode, toggleTheme } = useThemeMode();
  const [userId, setUserId] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [receivedRequests, setReceivedRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [currentTab, setCurrentTab] = useState<TabType>(0);

  // 搜尋相關狀態
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [friendToDelete, setFriendToDelete] = useState<Friend | null>(null);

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
    const unsubFriends = onValue(friendsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const friendsArray: Friend[] = Object.values(data);
        friendsArray.sort((a, b) => b.addedAt - a.addedAt);
        setFriends(friendsArray);
      } else {
        setFriends([]);
      }
    });

    // 監聽收到的好友邀請
    const receivedRequestsRef = ref(database, `friendRequests`);
    const unsubReceived = onValue(receivedRequestsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const requests: FriendRequest[] = Object.entries(data)
          .map(([id, req]: [string, any]) => ({ id, ...req }))
          .filter((req: FriendRequest) => req.toUserId === storedUserId && req.status === 'pending');
        requests.sort((a, b) => b.createdAt - a.createdAt);
        setReceivedRequests(requests);
      } else {
        setReceivedRequests([]);
      }
    });

    // 監聽發送的好友邀請
    const unsubSent = onValue(receivedRequestsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const requests: FriendRequest[] = Object.entries(data)
          .map(([id, req]: [string, any]) => ({ id, ...req }))
          .filter((req: FriendRequest) => req.fromUserId === storedUserId);
        requests.sort((a, b) => b.createdAt - a.createdAt);
        setSentRequests(requests);
      } else {
        setSentRequests([]);
      }
    });

    return () => {
      unsubFriends();
      unsubReceived();
      unsubSent();
    };
  }, [router]);

  // 搜尋用戶
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const database = getFirebaseDatabase();
      const usersRef = ref(database, 'users');
      const snapshot = await get(usersRef);

      if (snapshot.exists()) {
        const users = snapshot.val();
        const results = (Object.values(users) as User[]).filter(
          (user: User) =>
            user.username.toLowerCase().includes(searchQuery.toLowerCase()) &&
            user.id !== userId
        );
        setSearchResults(results);
      } else {
        setSearchResults([]);
      }
    } catch (error) {
      console.error('搜尋失敗:', error);
      toast.error('搜尋失敗，請稍後再試');
    } finally {
      setIsSearching(false);
    }
  };

  // 發送好友邀請
  const handleSendRequest = async (targetUser: User) => {
    try {
      const database = getFirebaseDatabase();

      // 檢查是否已經是好友
      const friendRef = ref(database, `friends/${userId}/${targetUser.id}`);
      const friendSnapshot = await get(friendRef);
      if (friendSnapshot.exists()) {
        toast.info('已經是好友了');
        return;
      }

      // 檢查是否已發送過邀請
      const requestsRef = ref(database, 'friendRequests');
      const requestsSnapshot = await get(requestsRef);
      if (requestsSnapshot.exists()) {
        const requests = requestsSnapshot.val();
        const existingRequest = Object.values(requests).find(
          (req: any) =>
            req.fromUserId === userId &&
            req.toUserId === targetUser.id &&
            req.status === 'pending'
        );
        if (existingRequest) {
          toast.info('已經發送過邀請了');
          return;
        }
      }

      // 建立新的好友邀請
      const newRequestRef = push(ref(database, 'friendRequests'));
      await set(newRequestRef, {
        fromUserId: userId,
        fromUsername: username,
        toUserId: targetUser.id,
        toUsername: targetUser.username,
        status: 'pending',
        createdAt: Date.now(),
      });

      toast.success(`已向 ${targetUser.username} 發送好友邀請`);
      setSearchQuery('');
      setSearchResults([]);
      setShowSearch(false);
    } catch (error) {
      console.error('發送邀請失敗:', error);
      toast.error('發送邀請失敗，請稍後再試');
    }
  };

  // 接受好友邀請
  const handleAcceptRequest = async (request: FriendRequest) => {
    try {
      const database = getFirebaseDatabase();

      // 雙向加好友
      await set(ref(database, `friends/${userId}/${request.fromUserId}`), {
        userId: request.fromUserId,
        username: request.fromUsername,
        addedAt: Date.now(),
      });

      await set(ref(database, `friends/${request.fromUserId}/${userId}`), {
        userId: userId,
        username: username,
        addedAt: Date.now(),
      });

      // 更新邀請狀態為已接受
      await update(ref(database, `friendRequests/${request.id}`), {
        status: 'accepted',
      });

      toast.success(`已接受 ${request.fromUsername} 的好友邀請`);
    } catch (error) {
      console.error('接受邀請失敗:', error);
      toast.error('接受邀請失敗，請稍後再試');
    }
  };

  // 拒絕好友邀請
  const handleRejectRequest = async (request: FriendRequest) => {
    try {
      const database = getFirebaseDatabase();

      // 刪除邀請
      await remove(ref(database, `friendRequests/${request.id}`));

      toast.success(`已拒絕 ${request.fromUsername} 的好友邀請`);
    } catch (error) {
      console.error('拒絕邀請失敗:', error);
      toast.error('拒絕邀請失敗，請稍後再試');
    }
  };

  // 取消已發送的邀請
  const handleCancelRequest = async (request: FriendRequest) => {
    try {
      const database = getFirebaseDatabase();
      await remove(ref(database, `friendRequests/${request.id}`));
      toast.success('已取消邀請');
    } catch (error) {
      console.error('取消邀請失敗:', error);
      toast.error('取消邀請失敗，請稍後再試');
    }
  };

  // 開始聊天
  const handleStartChat = async (friend: Friend) => {
    try {
      const database = getFirebaseDatabase();

      // 檢查是否已經有一對一聊天室存在
      const roomsRef = ref(database, 'rooms');
      const roomsSnapshot = await get(roomsRef);

      let existingRoomId = null;
      if (roomsSnapshot.exists()) {
        const rooms = roomsSnapshot.val();
        // 找尋已存在的一對一聊天室
        for (const [roomId, roomData] of Object.entries(rooms)) {
          const room = roomData as any;
          if (room.isOneOnOne && room.participants) {
            const participants = room.participants as string[];
            if (participants.includes(userId) && participants.includes(friend.userId)) {
              existingRoomId = roomId;
              break;
            }
          }
        }
      }

      if (existingRoomId) {
        // 如果已有聊天室，直接進入
        router.push(`/chat/${existingRoomId}`);
      } else {
        // 創建新的一對一聊天室
        const newRoomRef = push(roomsRef);
        const newRoomData = {
          name: `${username} & ${friend.username}`,
          createdAt: Date.now(),
          createdBy: username,
          members: {
            [username]: true,
            [friend.username]: true,
          },
          isOneOnOne: true,
          participants: [userId, friend.userId],
        };

        await set(newRoomRef, newRoomData);
        router.push(`/chat/${newRoomRef.key}`);
      }
    } catch (error) {
      console.error('開始聊天失敗:', error);
      toast.error('開始聊天失敗，請稍後再試');
    }
  };

  // 刪除好友
  const handleRemoveFriend = async (friend: Friend) => {
    setFriendToDelete(friend);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteFriend = async () => {
    if (!friendToDelete) return;

    try {
      const database = getFirebaseDatabase();
      await remove(ref(database, `friends/${userId}/${friendToDelete.userId}`));
      await remove(ref(database, `friends/${friendToDelete.userId}/${userId}`));
      toast.success(`已刪除好友：${friendToDelete.username}`);
      setDeleteDialogOpen(false);
      setFriendToDelete(null);
    } catch (error) {
      console.error('刪除好友失敗:', error);
      toast.error('刪除好友失敗，請稍後再試');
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
      router.push('/');
    }
  };

  const navigateToRooms = () => {
    router.push('/rooms');
  };

  if (!userId) {
    return null;
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        pb: 4,
      }}
    >
      {/* AppBar */}
      <AppBar
        position="static"
        elevation={0}
        color="default"
      >
        <Toolbar>
          <PeopleIcon sx={{ mr: 2 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            好友
          </Typography>
          <Typography variant="body2" sx={{ mr: 2, fontWeight: 600 }}>
            {username}
          </Typography>
          <IconButton
            onClick={toggleTheme}
            color="inherit"
            sx={{ mr: 1 }}
          >
            {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>
          <Button
            variant="contained"
            color="primary"
            startIcon={<ChatBubbleIcon />}
            onClick={navigateToRooms}
            sx={{ mr: 1 }}
          >
            聊天室列表
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<LogoutIcon />}
            onClick={handleLogout}
          >
            登出
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4 }}>
        {/* 搜尋卡片 */}
        <Card
          sx={{
            mb: 3,
            borderRadius: 3,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
            transition: 'all 0.3s ease',
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)',
            },
          }}
        >
          <CardContent sx={{ p: 3 }}>
            <Collapse in={!showSearch}>
              <Button
                fullWidth
                variant="contained"
                color="success"
                size="large"
                startIcon={<SearchIcon />}
                onClick={() => setShowSearch(true)}
                sx={{
                  py: 1.5,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontSize: '1rem',
                  fontWeight: 600,
                }}
              >
                搜尋用戶
              </Button>
            </Collapse>

            <Collapse in={showSearch}>
              <Box>
                <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>
                  搜尋用戶
                </Typography>
                <Box component="form" onSubmit={handleSearch}>
                  <TextField
                    fullWidth
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="輸入用戶名稱..."
                    disabled={isSearching}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon color="action" />
                        </InputAdornment>
                      ),
                    }}
                    sx={{ mb: 2 }}
                  />
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Button
                      type="submit"
                      fullWidth
                      variant="contained"
                      color="success"
                      disabled={!searchQuery.trim() || isSearching}
                      startIcon={<SearchIcon />}
                      sx={{ textTransform: 'none', fontWeight: 600 }}
                    >
                      {isSearching ? '搜尋中...' : '搜尋'}
                    </Button>
                    <Button
                      variant="contained"
                      color="inherit"
                      onClick={() => {
                        setShowSearch(false);
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                      sx={{ textTransform: 'none', fontWeight: 600, minWidth: 100 }}
                    >
                      取消
                    </Button>
                  </Box>
                </Box>

                {/* 搜尋結果 */}
                {searchResults.length > 0 && (
                  <Box sx={{ mt: 3 }}>
                    <Typography variant="subtitle2" sx={{ mb: 2, color: 'text.secondary' }}>
                      搜尋結果：
                    </Typography>
                    <List sx={{ p: 0 }}>
                      {searchResults.map((user) => (
                        <ListItem
                          key={user.id}
                          sx={{
                            border: '1px solid',
                            borderColor: 'divider',
                            borderRadius: 2,
                            mb: 1,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            '&:hover': {
                              bgcolor: 'action.hover',
                            },
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Avatar sx={{ bgcolor: 'primary.main' }}>
                              {user.username.charAt(0).toUpperCase()}
                            </Avatar>
                            <Typography variant="body1" sx={{ fontWeight: 600 }}>
                              {user.username}
                            </Typography>
                          </Box>
                          <Button
                            variant="contained"
                            color="primary"
                            size="small"
                            startIcon={<PersonAddIcon />}
                            onClick={() => handleSendRequest(user)}
                            sx={{ textTransform: 'none', fontWeight: 600 }}
                          >
                            加好友
                          </Button>
                        </ListItem>
                      ))}
                    </List>
                  </Box>
                )}
              </Box>
            </Collapse>
          </CardContent>
        </Card>

        {/* 分頁卡片 */}
        <Card
          sx={{
            borderRadius: 3,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          }}
        >
          <Tabs
            value={currentTab}
            onChange={(_, newValue) => setCurrentTab(newValue)}
            variant="fullWidth"
            sx={{
              borderBottom: 1,
              borderColor: 'divider',
              '& .MuiTab-root': {
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '1rem',
                py: 2,
              },
            }}
          >
            <Tab
              icon={<PeopleIcon />}
              iconPosition="start"
              label={`好友 (${friends.length})`}
            />
            <Tab
              icon={
                <Badge badgeContent={receivedRequests.length} color="error">
                  <InboxIcon />
                </Badge>
              }
              iconPosition="start"
              label={`收到的邀請 (${receivedRequests.length})`}
            />
            <Tab
              icon={<OutboxIcon />}
              iconPosition="start"
              label={`已發送 (${sentRequests.filter((r) => r.status === 'pending').length})`}
            />
          </Tabs>

          <CardContent sx={{ p: 3 }}>
            {/* Tab 1: 好友列表 */}
            {currentTab === 0 && (
              <Box>
                {friends.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 8 }}>
                    <PeopleIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary" gutterBottom>
                      目前沒有好友
                    </Typography>
                    <Typography variant="body2" color="text.disabled">
                      搜尋用戶並發送好友邀請吧！
                    </Typography>
                  </Box>
                ) : (
                  <List sx={{ p: 0 }}>
                    {friends.map((friend) => (
                      <Card
                        key={friend.userId}
                        variant="outlined"
                        sx={{
                          mb: 2,
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            bgcolor: 'action.hover',
                            transform: 'translateX(4px)',
                            boxShadow: 2,
                          },
                        }}
                      >
                        <CardContent>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                              <Avatar
                                sx={{
                                  width: 48,
                                  height: 48,
                                  bgcolor: 'primary.main',
                                }}
                              >
                                {friend.username.charAt(0).toUpperCase()}
                              </Avatar>
                              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                {friend.username}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <Button
                                variant="contained"
                                color="primary"
                                startIcon={<ChatIcon />}
                                onClick={() => handleStartChat(friend)}
                                sx={{
                                  textTransform: 'none',
                                  fontWeight: 600,
                                }}
                              >
                                開始聊天
                              </Button>
                              <IconButton
                                color="error"
                                onClick={() => handleRemoveFriend(friend)}
                                sx={{
                                  '&:hover': {
                                    bgcolor: 'error.lighter',
                                  },
                                }}
                              >
                                <PersonRemoveIcon />
                              </IconButton>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    ))}
                  </List>
                )}
              </Box>
            )}

            {/* Tab 2: 收到的邀請 */}
            {currentTab === 1 && (
              <Box>
                {receivedRequests.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 8 }}>
                    <InboxIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary">
                      目前沒有收到好友邀請
                    </Typography>
                  </Box>
                ) : (
                  <List sx={{ p: 0 }}>
                    {receivedRequests.map((request) => (
                      <Card
                        key={request.id}
                        variant="outlined"
                        sx={{
                          mb: 2,
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            bgcolor: 'action.hover',
                            transform: 'translateX(4px)',
                            boxShadow: 2,
                          },
                        }}
                      >
                        <CardContent>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                              <Avatar
                                sx={{
                                  width: 48,
                                  height: 48,
                                  bgcolor: 'info.main',
                                }}
                              >
                                {request.fromUsername.charAt(0).toUpperCase()}
                              </Avatar>
                              <Box>
                                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                  {request.fromUsername}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                  想要加你為好友
                                </Typography>
                              </Box>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <Button
                                variant="contained"
                                color="success"
                                startIcon={<CheckIcon />}
                                onClick={() => handleAcceptRequest(request)}
                                sx={{ textTransform: 'none', fontWeight: 600 }}
                              >
                                確認
                              </Button>
                              <IconButton
                                color="error"
                                onClick={() => handleRejectRequest(request)}
                              >
                                <CloseIcon />
                              </IconButton>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    ))}
                  </List>
                )}
              </Box>
            )}

            {/* Tab 3: 已發送的邀請 */}
            {currentTab === 2 && (
              <Box>
                {sentRequests.length === 0 ? (
                  <Box sx={{ textAlign: 'center', py: 8 }}>
                    <OutboxIcon sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
                    <Typography variant="h6" color="text.secondary">
                      目前沒有已發送的邀請
                    </Typography>
                  </Box>
                ) : (
                  <List sx={{ p: 0 }}>
                    {sentRequests.map((request) => (
                      <Card
                        key={request.id}
                        variant="outlined"
                        sx={{
                          mb: 2,
                          transition: 'all 0.3s ease',
                          '&:hover': {
                            bgcolor: 'action.hover',
                            transform: 'translateX(4px)',
                            boxShadow: 2,
                          },
                        }}
                      >
                        <CardContent>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                              <Avatar
                                sx={{
                                  width: 48,
                                  height: 48,
                                  bgcolor: 'warning.main',
                                }}
                              >
                                {request.toUsername.charAt(0).toUpperCase()}
                              </Avatar>
                              <Box>
                                <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                  {request.toUsername}
                                </Typography>
                                {request.status === 'pending' && (
                                  <Chip
                                    label="等待回應中"
                                    size="small"
                                    color="warning"
                                    icon={<SendIcon />}
                                  />
                                )}
                                {request.status === 'accepted' && (
                                  <Chip
                                    label="已接受"
                                    size="small"
                                    color="success"
                                    icon={<CheckIcon />}
                                  />
                                )}
                                {request.status === 'rejected' && (
                                  <Chip
                                    label="已拒絕"
                                    size="small"
                                    color="error"
                                    icon={<CloseIcon />}
                                  />
                                )}
                              </Box>
                            </Box>
                            {request.status === 'pending' && (
                              <Button
                                variant="outlined"
                                color="inherit"
                                startIcon={<CancelIcon />}
                                onClick={() => handleCancelRequest(request)}
                                sx={{ textTransform: 'none', fontWeight: 600 }}
                              >
                                取消邀請
                              </Button>
                            )}
                          </Box>
                        </CardContent>
                      </Card>
                    ))}
                  </List>
                )}
              </Box>
            )}
          </CardContent>
        </Card>
      </Container>

      {/* 刪除好友確認對話框 */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        PaperProps={{
          sx: {
            borderRadius: 3,
            minWidth: 400,
          },
        }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>確認刪除好友</DialogTitle>
        <DialogContent>
          <Typography>
            確定要刪除好友 <strong>{friendToDelete?.username}</strong> 嗎？
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={() => setDeleteDialogOpen(false)}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            取消
          </Button>
          <Button
            onClick={confirmDeleteFriend}
            color="error"
            variant="contained"
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            確認刪除
          </Button>
        </DialogActions>
      </Dialog>

      <Toaster position="top-center" richColors />
    </Box>
  );
}
