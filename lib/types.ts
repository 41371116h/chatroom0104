// 用戶型別定義
export interface User {
  id: string; // 唯一用戶 ID (例如: UID-123456)
  username: string; // 用戶名稱
  createdAt: number;
}

// 訊息型別定義
export interface Message {
  id: string;
  username: string;
  text: string;
  timestamp: number;
  readBy?: { [username: string]: boolean }; // 已讀狀態
  deleted?: boolean; // 是否已刪除
  edited?: boolean; // 是否已編輯
  editedAt?: number; // 編輯時間
  imageUrl?: string; // 圖片 URL
  reactions?: { [emoji: string]: string[] }; // emoji 反應 { '👍': ['userA', 'userB'] }
}

// 聊天室型別定義
export interface Room {
  id: string;
  name: string;
  createdAt: number;
  createdBy: string;
  members?: { [username: string]: boolean }; // 成員列表
  lastMessage?: {
    text: string;
    timestamp: number;
    username: string;
  };
  isOneOnOne?: boolean; // 是否為一對一聊天室
  participants?: string[]; // 一對一聊天室的參與者用戶ID (只有2個)
}

// 正在輸入中的狀態
export interface TypingStatus {
  [username: string]: number; // username: timestamp
}

// 好友關係
export interface Friend {
  userId: string; // 好友的用戶 ID
  username: string; // 好友的用戶名稱
  addedAt: number; // 加為好友的時間
}

// 好友邀請
export interface FriendRequest {
  id: string; // 邀請ID
  fromUserId: string; // 發送者的用戶 ID
  fromUsername: string; // 發送者的用戶名稱
  toUserId: string; // 接收者的用戶 ID
  toUsername: string; // 接收者的用戶名稱
  status: 'pending' | 'accepted' | 'rejected'; // 邀請狀態
  createdAt: number; // 發送時間
}
