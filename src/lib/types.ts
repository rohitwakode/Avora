export interface UserRes {
  id: number;
  name: string;
  image: string | null;
}

export interface ProfileRes extends UserRes {
  followers: UserRes[];
  followings: UserRes[];
}

export interface ProfileResDto {
  id: number;
  name: string;
  profile_Image: string | null;
  followers: UserRes[];
  followings: UserRes[];
}

export interface CommentRes {
  Id: number;
  comment: string;
  userRes: UserRes;
  commentLikes: UserRes[];
  created_at: string | null;
}

export interface PostRes {
  id: number;
  caption: string;
  image: string;
  created_at: string;
  user: UserRes;
  likes: UserRes[];
  comments: CommentRes[];
  saved?: boolean;
}

export interface ReelRes {
  id: number;
  video: string;
  caption: string;
  user: UserRes;
  created_at: string;
  likes: UserRes[];
  comments: CommentRes[];
}

export interface StoryRes {
  id: number;
  user: UserRes;
  title: string;
  image: string;
  caption: string;
}

export interface MessRes {
  id: number;
  content: string;
  images: string;
  createdAt: string;
  user: UserRes;
}

export interface ChatRes {
  id: number;
  messages: MessRes[];
}

export interface NotificationRes {
  id: number | string;
  type?: string | null;
  message?: string | null;
  content?: string | null;
  title?: string | null;
  read?: boolean | null;
  isRead?: boolean | null;
  createdAt?: string | null;
  created_at?: string | null;
  actor?: UserRes | null;
  user?: UserRes | null;
  targetUrl?: string | null;
  link?: string | null;
  postId?: number | null;
  reelId?: number | null;
  chatId?: number | null;
  profileId?: number | null;
}
