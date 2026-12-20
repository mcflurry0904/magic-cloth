import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CLOTH_THEME, DetailViewProps } from '../types';

export function DetailView(props: DetailViewProps): React.JSX.Element {
  const { post, comments, onBack, onToggleLike, onAddComment } = props;
  const [draft, setDraft] = React.useState<string>('');
  const [following, setFollowing] = React.useState<boolean>(false);
  const [likedComments, setLikedComments] = React.useState<Record<string, boolean>>({});

  const paragraphs = React.useMemo<string[]>(() => {
    const raw = post.body.split(/\n+/).map((s: string) => s.trim()).filter((s: string) => s.length > 0);
    return raw.length > 0 ? raw : [post.excerpt];
  }, [post.body, post.excerpt]);

  const avatarInitial = React.useMemo<string>(() => {
    const source = post.author.trim();
    return source.length > 0 ? source.charAt(0).toUpperCase() : '?';
  }, [post.author]);

  const commentCountLabel = comments.length === 1 ? '1 条评论' : `${comments.length} 条评论`;

  const handleSend = (): void => {
    const trimmed = draft.trim();
    if (trimmed.length === 0) return;
    onAddComment(trimmed);
    setDraft('');
  };

  const toggleCommentLike = (commentId: string): void => {
    setLikedComments((prev: Record<string, boolean>) => ({ ...prev, [commentId]: !prev[commentId] }));
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable testID="tap_back" accessibilityRole="button" accessibilityLabel="返回" onPress={onBack}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressedDim]}>
            <Text style={styles.backText}>‹ 返回</Text>
          </Pressable>
          <View style={styles.headerAuthor}>
            <View style={[styles.avatar, { backgroundColor: post.avatarColor }]}>
              <Text style={styles.avatarText}>{avatarInitial}</Text>
            </View>
            <Text style={styles.authorName} numberOfLines={1}>{post.author}</Text>
          </View>
          <Pressable testID="tap_follow" accessibilityRole="button"
            accessibilityLabel={following ? '取消关注' : '关注'} onPress={() => setFollowing((p: boolean) => !p)}
            style={({ pressed }) => [following ? styles.followingButton : styles.followButton, pressed && styles.pressedDim]}>
            <Text style={following ? styles.followingText : styles.followText}>{following ? '已关注' : '关注'}</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={[styles.cover, { backgroundColor: post.coverColor }]}>
            <Text style={styles.coverInitial}>{avatarInitial}</Text>
          </View>
          <View style={styles.tagPill}><Text style={styles.tagText}>{post.tag}</Text></View>
          <Text style={styles.title}>{post.title}</Text>
          {paragraphs.map((paragraph: string, index: number) => (
            <Text key={`paragraph-${index}`} style={styles.paragraph}>{paragraph}</Text>
          ))}

          <View style={styles.actionsRow}>
            <Pressable testID="tap_like_post" accessibilityRole="button"
              accessibilityLabel={post.liked ? '取消点赞' : '点赞'} onPress={() => onToggleLike(post.id)}
              style={({ pressed }) => [styles.likeButton, pressed && styles.pressedDim]}>
              <Text style={post.liked ? styles.likedLikeText : styles.likeText}>
                {post.liked ? '♥' : '♡'} {post.likes}
              </Text>
            </Pressable>
            <Text style={styles.commentCount}>{commentCountLabel}</Text>
          </View>

          <View style={styles.commentsSection}>
            {comments.map((comment) => {
              const commentLiked = likedComments[comment.id] === true;
              return (
                <View key={comment.id} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <Text style={styles.commentAuthor}>{comment.author}</Text>
                    <Text style={styles.commentTime}>{comment.timeLabel}</Text>
                  </View>
                  <Text style={styles.commentContent}>{comment.content}</Text>
                  <Pressable testID={`tap_like_comment_${comment.id}`} accessibilityRole="button"
                    accessibilityLabel={commentLiked ? '取消评论点赞' : '评论点赞'}
                    onPress={() => toggleCommentLike(comment.id)}
                    style={({ pressed }) => [styles.commentLikeButton, pressed && styles.pressedDim]}>
                    <Text style={commentLiked ? styles.likedLikeText : styles.commentLikeText}>
                      {commentLiked ? '♥' : '♡'} {comment.likes + (commentLiked ? 1 : 0)}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
            {comments.length === 0 ? <Text style={styles.emptyComments}>还没有评论，来抢沙发吧。</Text> : null}
          </View>
        </ScrollView>

        <View style={styles.composer}>
          <TextInput style={styles.composerInput} value={draft} onChangeText={setDraft} placeholder="写下你的评论..."
            placeholderTextColor={CLOTH_THEME.text_secondary} returnKeyType="send" onSubmitEditing={handleSend} multiline={false} />
          <Pressable testID="tap_send_comment" accessibilityRole="button" accessibilityLabel="发送评论" onPress={handleSend}
            style={({ pressed }) => [styles.sendButton, draft.trim().length === 0 && styles.sendDisabled, pressed && styles.pressedDim]}>
            <Text style={styles.sendText}>发送</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: CLOTH_THEME.background },
  container: { flex: 1, backgroundColor: CLOTH_THEME.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: CLOTH_THEME.surface, borderBottomWidth: 1, borderBottomColor: CLOTH_THEME.border },
  backButton: { paddingVertical: 6, paddingHorizontal: 8 },
  backText: { color: CLOTH_THEME.text_primary, fontSize: 15, fontWeight: '600' },
  headerAuthor: { flexDirection: 'row', alignItems: 'center', flex: 1, marginHorizontal: 8 },
  avatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  avatarText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  authorName: { color: CLOTH_THEME.text_primary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  followButton: { backgroundColor: CLOTH_THEME.primary, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  followingButton: { backgroundColor: CLOTH_THEME.border, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6 },
  followText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  followingText: { color: CLOTH_THEME.text_secondary, fontSize: 13, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  cover: { height: 180, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  coverInitial: { color: '#FFFFFF', fontSize: 56, fontWeight: '800', opacity: 0.85 },
  tagPill: { alignSelf: 'flex-start', backgroundColor: CLOTH_THEME.primary + '18', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 8 },
  tagText: { color: CLOTH_THEME.primary, fontSize: 12, fontWeight: '600' },
  title: { color: CLOTH_THEME.text_primary, fontSize: 20, fontWeight: '700', marginBottom: 10 },
  paragraph: { color: CLOTH_THEME.text_primary, fontSize: 15, lineHeight: 24, marginBottom: 10 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, marginBottom: 18 },
  likeButton: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, backgroundColor: CLOTH_THEME.surface, borderWidth: 1, borderColor: CLOTH_THEME.border, marginRight: 12 },
  likeText: { color: CLOTH_THEME.text_secondary, fontSize: 14, fontWeight: '600' },
  likedLikeText: { color: CLOTH_THEME.primary, fontSize: 14, fontWeight: '600' },
  commentCount: { color: CLOTH_THEME.text_secondary, fontSize: 13 },
  commentsSection: { marginTop: 4 },
  commentCard: { backgroundColor: CLOTH_THEME.surface, borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: CLOTH_THEME.border },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  commentAuthor: { color: CLOTH_THEME.text_primary, fontSize: 13, fontWeight: '700' },
  commentTime: { color: CLOTH_THEME.text_secondary, fontSize: 12 },
  commentContent: { color: CLOTH_THEME.text_primary, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  commentLikeButton: { alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 4 },
  commentLikeText: { color: CLOTH_THEME.text_secondary, fontSize: 13 },
  emptyComments: { color: CLOTH_THEME.text_secondary, fontSize: 13, textAlign: 'center', paddingVertical: 20 },
  composer: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: CLOTH_THEME.surface, borderTopWidth: 1, borderTopColor: CLOTH_THEME.border },
  composerInput: { flex: 1, height: 38, borderRadius: 19, paddingHorizontal: 14, backgroundColor: CLOTH_THEME.background, color: CLOTH_THEME.text_primary, fontSize: 14, marginRight: 8 },
  sendButton: { backgroundColor: CLOTH_THEME.primary, borderRadius: 19, paddingHorizontal: 16, paddingVertical: 8 },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pressedDim: { opacity: 0.7 },
});
