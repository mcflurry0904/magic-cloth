export interface TemplatePost {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  author: string;
  tag: string;
  coverColor: string;
  avatarColor: string;
  likes: number;
  liked: boolean;
  comments: Array<{
    id: string;
    author: string;
    text: string;
    time: string;
  }>;
}

export interface TemplateState {
  posts: TemplatePost[];
  selectedPostId: string | null;
  refreshing: boolean;
  refreshCount: number;
}
