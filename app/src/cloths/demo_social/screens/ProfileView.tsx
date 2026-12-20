import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CLOTH_THEME, type ClothPost, type ProfileViewProps } from '../types';

const TOP_INSET = Platform.OS === 'android' ? Math.max(StatusBar.currentHeight ?? 0, 32) : 12;

type ProfileSegment = 'notes' | 'favorites' | 'likes';

function formatStatNumber(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function ProfileView({
  profile,
  posts,
  onSelectPost,
}: ProfileViewProps): React.JSX.Element {
  const [segment, setSegment] = useState<ProfileSegment>('notes');

  const likedPosts = posts.filter((post) => post.liked);
  const visiblePosts: ClothPost[] =
    segment === 'notes'
      ? posts
      : segment === 'favorites'
        ? posts.slice(0, 2)
        : likedPosts.length > 0
          ? likedPosts
          : posts.slice(0, 1);

  const segments: Array<{ key: ProfileSegment; label: string }> = [
    { key: 'notes', label: `笔记 (${posts.length})` },
    { key: 'favorites', label: '收藏 (12)' },
    { key: 'likes', label: `赞过 (${29 + likedPosts.length})` },
  ];

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
        <View style={styles.header}>
          <View style={styles.profileTopRow}>
            <View style={styles.avatar} />
            <View style={styles.profileMeta}>
              <Text style={styles.nickname} numberOfLines={1}>
                {profile.nickname}
              </Text>
              <Text style={styles.handle} numberOfLines={1}>
                {profile.handle}
              </Text>
            </View>
          </View>

          <Text style={styles.bio} numberOfLines={2}>
            {profile.bio}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{formatStatNumber(profile.following)}</Text>
              <Text style={styles.statLabel}>关注</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{formatStatNumber(profile.followers)}</Text>
              <Text style={styles.statLabel}>粉丝</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{formatStatNumber(profile.totalLikes)}</Text>
              <Text style={styles.statLabel}>获赞与收藏</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.segmentCard} testID="profile-segment-bar">
            {segments.map((item) => {
              const active = item.key === segment;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setSegment(item.key)}
                  style={styles.segmentTab}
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
              <Pressable
                key={post.id}
                style={styles.card}
                onPress={() => onSelectPost(post.id)}
                accessibilityRole="button"
              >
                <View style={[styles.cover, { backgroundColor: post.coverColor }]} />
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2} ellipsizeMode="tail">
                    {post.title}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CLOTH_THEME.background },
  scrollBody: { paddingBottom: 24 },
  header: {
    backgroundColor: CLOTH_THEME.secondary,
    paddingTop: TOP_INSET + 18,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: CLOTH_THEME.primary,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    marginRight: 14,
  },
  profileMeta: {
    flex: 1,
  },
  nickname: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
  },
  handle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 4,
  },
  bio: {
    color: '#E5E7EB',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: 16,
  },
  statItem: {
    alignItems: 'flex-start',
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 3,
  },
  body: {
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  segmentCard: {
    flexDirection: 'row',
    backgroundColor: CLOTH_THEME.surface,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  segmentTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '500',
    color: CLOTH_THEME.text_secondary,
  },
  segmentTextActive: {
    fontWeight: '800',
    color: CLOTH_THEME.text_primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  card: {
    width: '48.4%',
    backgroundColor: CLOTH_THEME.surface,
    borderRadius: 14,
    padding: 8,
  },
  cover: {
    height: 128,
    borderRadius: 10,
    marginBottom: 8,
  },
  cardBody: {
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  cardTitle: {
    color: CLOTH_THEME.text_primary,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
});
