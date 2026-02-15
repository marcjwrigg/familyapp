export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  photo_backup_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type Chat = {
  id: string;
  name: string | null;
  is_group: boolean;
  created_by: string;
  created_at: string;
};

export type ChatMember = {
  chat_id: string;
  user_id: string;
  role: "admin" | "member";
  joined_at: string;
  last_read_at: string;
};

export type Message = {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string | null;
  type: "text" | "image" | "file" | "system";
  reply_to_id: string | null;
  edited_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ReactionEmoji = "thumbsup" | "heart" | "laugh" | "surprised" | "sad" | "angry";

export type MessageReaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: ReactionEmoji;
  created_at: string;
};

export type MessageAttachment = {
  id: string;
  message_id: string;
  file_url: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  thumbnail_url: string | null;
  created_at: string;
};

export type Album = {
  id: string;
  name: string;
  description: string | null;
  cover_photo_url: string | null;
  is_public: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type AlbumMember = {
  album_id: string;
  user_id: string;
  role: "owner" | "editor" | "viewer";
};

export type AlbumPhoto = {
  id: string;
  album_id: string;
  uploaded_by: string;
  file_url: string;
  thumbnail_url: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  taken_at: string | null;
  created_at: string;
};

export type DocumentFolder = {
  id: string;
  name: string;
  parent_id: string | null;
  is_public: boolean;
  created_by: string;
  created_at: string;
};

export type Document = {
  id: string;
  name: string;
  file_url: string;
  file_type: string;
  file_size: number | null;
  folder_id: string | null;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
};

export type Calendar = {
  id: string;
  name: string;
  color: string;
  created_by: string;
  created_at: string;
};

export type CalendarMember = {
  calendar_id: string;
  user_id: string;
  role: "owner" | "editor" | "viewer";
};

export type CalendarEvent = {
  id: string;
  calendar_id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string;
  all_day: boolean;
  location: string | null;
  recurrence_rule: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type MessageWithSender = Message & {
  sender: Profile;
  attachments?: MessageAttachment[];
  reactions?: MessageReaction[];
  reply_to?: (Message & { sender: Profile }) | null;
};

export type ChatWithDetails = Chat & {
  members: (ChatMember & { profile: Profile })[];
  last_message?: Message;
  unread_count?: number;
};

export type List = {
  id: string;
  name: string;
  type: "shopping" | "todo";
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type ListMember = {
  list_id: string;
  user_id: string;
  role: "owner" | "editor" | "viewer";
};

export type ListItem = {
  id: string;
  list_id: string;
  text: string;
  completed: boolean;
  completed_by: string | null;
  position: number;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  notify_chat: boolean;
  notify_album: boolean;
  notify_calendar: boolean;
  notify_documents: boolean;
  created_at: string;
  updated_at: string;
};

export type UserActiveChat = {
  user_id: string;
  chat_id: string;
  updated_at: string;
};
