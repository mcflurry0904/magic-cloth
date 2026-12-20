import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CLOTH_THEME, type DetailViewProps } from '../types';

const TOP_INSET = Platform.OS === 'android' ? Math.max(StatusBar.currentHeight ?? 0, 32) : 12;

export function DetailView(props: DetailViewProps): React.JSX.Element {
  const { post, comments, onBack, onToggleLike, onAddComment } = props;
  const [draft, setDraft] = React.useState<string>('');
  const [following, setFollowing] = React.useState<boolean>(false);

  const paragraphs = React.useMemo<string[]>(() => {
    const raw = post.body
      .split(/\n+/)
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 0);
    return raw.length > 0 ? raw : [post.excerpt];
  }, [post.body, post.excerpt]);

  const handleSend = (): void => {
    const trimmed = draft.trim();
    if (trimmed.length === 0) return;
    onAddComment(trimmed);
    setDraft('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              testID="tap_back"
              accessibilityRole="button"
              accessibilityLabel="返回"
              onPress={onBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressedDim]}
            >
              <Text style={styles.backText}>←</Text>
            </Pressable>
            <View style={[styles.avatar, { backgroundColor: post.avatarColor }]} />
            <Text style={styles.authorName} numberOfLines={1}>
              {post.author}
            </Text>
          </View>

          <Pressable
            testID="tap_follow"
            accessibilityRole="button"
            accessibilityLabel={following ? '取消关注' : '关注'}
            onPress={() => setFollowing((p: boolean) => !p)}
            style={({ pressed }) => [
              following ? styles.followingButton : styles.followButton,
              pressed && styles.pressedDim,
            ]}
          >
            <Text style={following ? styles.followingText : styles.followText}>
              {following ? '已关注' : '+ 关注'}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.cover, { backgroundColor: post.coverColor }]}>
            <View style={styles.coverArtworkRow}>
              <View style={styles.coverCircle} />
              <View style={styles.coverBars}>
                <View style={styles.coverBarLong} />
                <View style={styles.coverBarShort} />
              </View>
            </View>
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>{post.tag}</Text>
            </View>
          </View>

          <Text style={styles.title}>{post.title}</Text>
          {paragraphs.map((paragraph: string, index: number) => (
            <Text key={`paragraph-${index}`} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}

          <View style={styles.divider} />
          <Text style={styles.commentsHeader}>共 {comments.length} 条评论</Text>

          <View style={styles.commentsSection}>
            {comments.map((comment) => (
              <View key={comment.id} style={styles.commentCard}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentAuthor}>{comment.author}</Text>
                  <Text style={styles.commentTime}>{comment.timeLabel}</Text>
                </View>
                <Text style={styles.commentContent}>{comment.content}</Text>
              </View>
            ))}
            {comments.length === 0 ? (
              <Text style={styles.emptyComments}>还没有评论，来抢沙发吧。</Text>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            value={draft}
            onChangeText={setDraft}
            placeholder="说点什么..."
            placeholderTextColor="#9CA3AF"
            returnKeyType="send"
            onSubmitEditing={handleSend}
            multiline={false}
          />
          {draft.trim().length > 0 ? (
            <Pressable
              testID="tap_send_comment"
              accessibilityRole="button"
              accessibilityLabel="发送评论"
              onPress={handleSend}
              style={({ pressed }) => [styles.sendButton, pressed && styles.pressedDim]}
            >
              <Text style={styles.sendText}>发送</Text>
            </Pressable>
          ) : (
            <Pressable
              testID="tap_like_post"
              accessibilityRole="button"
              accessibilityLabel={post.liked ? '取消点赞' : '点赞'}
              onPress={() => onToggleLike(post.id)}
              style={({ pressed }) => [
                styles.likePill,
                post.liked && styles.likePillActive,
                pressed && styles.pressedDim,
              ]}
            >
              <Text style={post.liked ? styles.likedLikeText : styles.likeText}>
                {post.liked ? '♥' : '♡'} {post.likes}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: CLOTH_THEME.surface },
  container: { flex: 1, backgroundColor: CLOTH_THEME.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: TOP_INSET + 8,
    paddingBottom: 10,
    paddingHorizontal: 14,
    backgroundColor: CLOTH_THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: CLOTH_THEME.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  backButton: { paddingVertical: 4, paddingRight: 12 },
  backText: { color: CLOTH_THEME.text_primary, fontSize: 20, fontWeight: '700' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  authorName: {
    color: CLOTH_THEME.text_primary,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  followButton: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: CLOTH_THEME.primary,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  followingButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  followText: { color: CLOTH_THEME.primary, fontSize: 13, fontWeight: '700' },
  followingText: { color: CLOTH_THEME.text_secondary, fontSize: 13, fontWeight: '600' },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  cover: {
    height: 260,
    borderRadius: 16,
    padding: 18,
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  coverArtworkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 18,
  },
  coverCircle: {
    width: 106,
    height: 106,
    borderRadius: 53,
    backgroundColor: '#FFFFFF',
  },
  coverBars: {
    flex: 1,
    gap: 14,
  },
  coverBarLong: {
    height: 34,
    width: '94%',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  coverBarShort: {
    height: 28,
    width: '74%',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  tagText: { color: CLOTH_THEME.text_primary, fontSize: 12, fontWeight: '700' },
  title: {
    color: CLOTH_THEME.text_primary,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 10,
  },
  paragraph: {
    color: '#374151',
    fontSize: 14,
    lineHeight: 23,
    marginBottom: 8,
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: CLOTH_THEME.border,
    marginVertical: 16,
  },
  commentsHeader: {
    color: CLOTH_THEME.text_primary,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 12,
  },
  commentsSection: { gap: 10 },
  commentCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  commentAuthor: { color: CLOTH_THEME.text_primary, fontSize: 13, fontWeight: '700' },
  commentTime: { color: '#9CA3AF', fontSize: 12 },
  commentContent: { color: '#374151', fontSize: 13, lineHeight: 20 },
  emptyComments: {
    color: CLOTH_THEME.text_secondary,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 20,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 22,
    backgroundColor: CLOTH_THEME.surface,
    borderTopWidth: 1,
    borderTopColor: CLOTH_THEME.border,
    gap: 10,
  },
  composerInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: '#F3F4F6',
    color: CLOTH_THEME.text_primary,
    fontSize: 14,
  },
  likePill: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  likePillActive: {
    backgroundColor: '#FFF1F2',
  },
  likeText: { color: '#374151', fontSize: 15, fontWeight: '700' },
  likedLikeText: { color: CLOTH_THEME.primary, fontSize: 15, fontWeight: '700' },
  sendButton: {
    height: 40,
    backgroundColor: CLOTH_THEME.primary,
    borderRadius: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pressedDim: { opacity: 0.72 },
});
