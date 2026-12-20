import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { TemplatePost } from './types';

export interface FeedScreenProps {
  posts: TemplatePost[];
  refreshing: boolean;
  onRefresh: () => void;
  onSelectPost: (postId: string) => void;
  onToggleLike: (postId: string) => void;
}

export function FeedScreen({
  posts,
  refreshing,
  onRefresh,
  onSelectPost,
  onToggleLike,
}: FeedScreenProps): React.JSX.Element {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>发现灵感</Text>
        <Text style={styles.headerSub}>样板布 · 离线可复现</Text>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF2D55" />
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => onSelectPost(item.id)} style={styles.card}>
            <View style={[styles.cover, { backgroundColor: item.coverColor }]}>
              <Text style={styles.tagPill}>{item.tag}</Text>
            </View>
            <View style={styles.cardBody}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.excerpt}>{item.excerpt}</Text>
              <View style={styles.footer}>
                <View style={styles.authorRow}>
                  <View style={[styles.avatar, { backgroundColor: item.avatarColor }]} />
                  <Text style={styles.authorName}>{item.author}</Text>
                </View>
                <Pressable
                  onPress={() => onToggleLike(item.id)}
                  style={styles.likeBtn}
                  hitSlop={8}
                >
                  <Text style={[styles.likeText, item.liked && styles.likedText]}>
                    {item.liked ? '♥' : '♡'} {item.likes}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  headerSub: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  listContent: {
    padding: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cover: {
    height: 140,
    padding: 12,
    justifyContent: 'flex-end',
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.9)',
    color: '#111827',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cardBody: {
    padding: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
  },
  excerpt: {
    fontSize: 13,
    lineHeight: 19,
    color: '#4B5563',
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginRight: 8,
  },
  authorName: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '500',
  },
  likeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  likeText: {
    fontSize: 13,
    color: '#4B5563',
    fontWeight: '600',
  },
  likedText: {
    color: '#FF2D55',
  },
});
