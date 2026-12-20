import React from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { TemplatePost } from './types';

export interface DetailScreenProps {
  post: TemplatePost;
  onBack: () => void;
  onToggleLike: (postId: string) => void;
}

export function DetailScreen({
  post,
  onBack,
  onToggleLike,
}: DetailScreenProps): React.JSX.Element {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.navBar}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backText}>← 返回</Text>
        </Pressable>
        <Text style={styles.navAuthor}>{post.author}</Text>
        <Pressable onPress={() => onToggleLike(post.id)} style={styles.likePill}>
          <Text style={[styles.likePillText, post.liked && styles.likedText]}>
            {post.liked ? '♥' : '♡'} {post.likes}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.hero, { backgroundColor: post.coverColor }]}>
          <Text style={styles.heroTag}>{post.tag}</Text>
        </View>
        <Text style={styles.title}>{post.title}</Text>
        <Text style={styles.paragraph}>{post.body}</Text>

        <Text style={styles.commentHeader}>评论 ({post.comments.length})</Text>
        {post.comments.map((comment) => (
          <View key={comment.id} style={styles.commentCard}>
            <View style={styles.commentTop}>
              <Text style={styles.commentAuthor}>{comment.author}</Text>
              <Text style={styles.commentTime}>{comment.time}</Text>
            </View>
            <Text style={styles.commentText}>{comment.text}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 10,
  },
  backText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  navAuthor: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  likePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  likePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4B5563',
  },
  likedText: {
    color: '#FF2D55',
  },
  body: {
    padding: 18,
  },
  hero: {
    height: 220,
    borderRadius: 18,
    padding: 14,
    justifyContent: 'flex-end',
    marginBottom: 16,
  },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.92)',
    color: '#111827',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 10,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: '#374151',
    marginBottom: 24,
  },
  commentHeader: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 10,
  },
  commentCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  commentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  commentTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  commentText: {
    fontSize: 14,
    color: '#374151',
  },
});
