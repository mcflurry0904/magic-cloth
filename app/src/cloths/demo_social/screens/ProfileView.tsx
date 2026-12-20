import React, { useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, ClothPost, ProfileViewProps } from '../types';

type ProfileSegment = 'notes' | 'favorites' | 'likes';

const SEGMENTS: { key: ProfileSegment; label: string }[] = [
  { key: 'notes', label: 'Notes' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'likes', label: 'Likes' },
];

function PostCard({
  post,
  onPress,
}: {
  post: ClothPost;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable style={styles.card} onPress={onPress} accessibilityRole="button">
      <View style={[styles.cover, { backgroundColor: post.coverColor }]} />
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {post.title}
        </Text>
        <Text style={styles.cardExcerpt} numberOfLines={2}>
          {post.excerpt}
        </Text>
        <View style={styles.cardMeta}>
          <Text style={styles.cardTag}>{post.tag}</Text>
          <Text style={styles.cardLikes}>{post.likes} likes</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function ProfileView({
  profile,
  posts,
  onSelectPost,
}: ProfileViewProps): React.JSX.Element {
  const [segment, setSegment] = useState<ProfileSegment>('notes');

  const visiblePosts =
    segment === 'notes'
      ? posts
      : segment === 'likes'
        ? posts.filter((post) => post.liked)
        : [];

  const initial = profile.nickname.trim().slice(0, 1).toUpperCase();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial || 'C'}</Text>
          </View>
          <Text style={styles.nickname}>{profile.nickname}</Text>
          <Text style={styles.handle}>{profile.handle}</Text>
          <Text style={styles.bio}>{profile.bio}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{profile.following}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{profile.followers}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{profile.totalLikes}</Text>
              <Text style={styles.statLabel}>Likes</Text>
            </View>
          </View>
        </View>

        <View style={styles.segmentRow}>
          {SEGMENTS.map((item) => {
            const active = item.key === segment;
            return (
              <Pressable
                key={item.key}
                onPress={() => setSegment(item.key)}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                accessibilityRole="button"
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.grid}>
          {visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onPress={() => onSelectPost(post.id)}
            />
          ))}
        </View>

        {visiblePosts.length === 0 && (
          <Text style={styles.empty}>No posts to show yet.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: CLOTH_THEME.background },
  content: { padding: 16, paddingBottom: 32 },
  header: {
    backgroundColor: CLOTH_THEME.secondary,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: CLOTH_THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: { color: CLOTH_THEME.surface, fontSize: 28, fontWeight: '700' },
  nickname: { color: CLOTH_THEME.surface, fontSize: 20, fontWeight: '700' },
  handle: { color: '#9CA3AF', fontSize: 13, marginTop: 2 },
  bio: { color: CLOTH_THEME.surface, fontSize: 13, textAlign: 'center', marginTop: 8 },
  statsRow: { flexDirection: 'row', marginTop: 16, gap: 24 },
  statItem: { alignItems: 'center' },
  statValue: { color: CLOTH_THEME.surface, fontSize: 16, fontWeight: '700' },
  statLabel: { color: '#9CA3AF', fontSize: 11, marginTop: 2 },
  segmentRow: { flexDirection: 'row', gap: 8, marginTop: 16, marginBottom: 12 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: CLOTH_THEME.surface,
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: CLOTH_THEME.primary, borderColor: CLOTH_THEME.primary },
  segmentText: { color: CLOTH_THEME.text_secondary, fontSize: 13, fontWeight: '600' },
  segmentTextActive: { color: CLOTH_THEME.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  card: {
    width: '48%',
    backgroundColor: CLOTH_THEME.surface,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: CLOTH_THEME.border,
  },
  cover: { height: 90, width: '100%' },
  cardBody: { padding: 10 },
  cardTitle: { color: CLOTH_THEME.text_primary, fontSize: 13, fontWeight: '700' },
  cardExcerpt: { color: CLOTH_THEME.text_secondary, fontSize: 11, marginTop: 4 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  cardTag: { color: CLOTH_THEME.primary, fontSize: 10, fontWeight: '700' },
  cardLikes: { color: CLOTH_THEME.text_secondary, fontSize: 10 },
  empty: { color: CLOTH_THEME.text_secondary, fontSize: 13, textAlign: 'center', marginTop: 24 },
});
