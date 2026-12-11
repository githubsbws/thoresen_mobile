import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import NewsHtmlContent from '../../src/components/NewsHtmlContent';
import { getNewsDetail, NewsItem } from '../../src/services/news';

// ============================================================================
// THEME
// ============================================================================

const PRIMARY = '#001B74';
const RED = '#E30613';
const BG = '#F4F6FA';

const PLACEHOLDER_IMAGE =
  'https://placehold.co/600x400/DDE1E8/768095?text=No+Image';

// ============================================================================
// COMPONENT
// ============================================================================

export default function NewsDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const newsId = Array.isArray(id) ? id[0] : id;

  const [news, setNews] = useState<NewsItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState(false);

  useEffect(() => {
    let mounted = true;

    const fetchNewsDetail = async () => {
      if (!newsId) {
        if (mounted) {
          setNews(null);
          setError(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        setCoverError(false);

        const item = await getNewsDetail(newsId);
        if (mounted) {
          setNews(item);
        }
      } catch (err: any) {
        if (!mounted) return;
        const status = err?.response?.status;
        setNews(null);
        if (status === 404) {
          setError(null);
        } else {
          setError('ไม่สามารถโหลดข้อมูลข่าวสารได้');
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void fetchNewsDetail();

    return () => {
      mounted = false;
    };
  }, [newsId]);

  const handleOpenExternalLink = async (url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Unsupported protocol');
      }
      await Linking.openURL(parsed.toString());
    } catch {
      Alert.alert('เปิดลิงก์ไม่ได้', 'ไม่สามารถเปิดลิงก์ข่าวนี้ได้ในขณะนี้');
    }
  };

  // ==========================================================================
  // LOADING STATE
  // ==========================================================================

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.stateText}>Loading news...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================================================
  // ERROR / NOT FOUND STATE
  // ==========================================================================

  if (error || !news) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.notFound}>
          <Ionicons
            name={error ? 'warning-outline' : 'newspaper-outline'}
            size={64}
            color="#A0A8B8"
          />

          <Text style={styles.notFoundTitle}>
            {error ? 'เกิดข้อผิดพลาด' : 'ไม่พบข่าวนี้'}
          </Text>

          <Text style={styles.notFoundText}>
            {error ?? 'ไม่พบข้อมูลข่าวที่คุณกำลังค้นหา'}
          </Text>

          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>กลับหน้าข่าว</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const coverUri =
    news.image && !coverError ? news.image : PLACEHOLDER_IMAGE;

  // ==========================================================================
  // MAIN UI
  // ==========================================================================

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={23} color={PRIMARY} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>News Detail</Text>

        <View style={styles.headerSpacer} />
      </View>

      {/* ARTICLE */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Image
          source={{ uri: coverUri }}
          style={styles.coverImage}
          resizeMethod="resize"
          onError={() => setCoverError(true)}
        />

        <View style={styles.articleCard}>
          <View style={styles.topRow}>
            <Text style={styles.category}>{news.category}</Text>

            <View style={styles.dateRow}>
              <Ionicons name="calendar-outline" size={14} color="#768095" />
              <Text style={styles.date}>{news.date}</Text>
            </View>
          </View>

          <Text style={styles.title}>{news.title}</Text>

          {news.detail.trim().length > 0 && (
            <Text style={styles.summary}>{news.detail}</Text>
          )}

          <View style={styles.divider} />

          {news.content.trim().length > 0 && (
            <NewsHtmlContent html={news.content} />
          )}

          {news.typeDisplay === 'url' && news.externalLink && (
            <TouchableOpacity
              style={styles.externalLinkButton}
              activeOpacity={0.85}
              onPress={() => void handleOpenExternalLink(news.externalLink!)}
            >
              <Ionicons name="open-outline" size={18} color="#FFFFFF" />
              <Text style={styles.externalLinkText}>เปิดลิงก์ข่าวสาร</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.infoCard}>
          <Ionicons
            name="information-circle-outline"
            size={22}
            color={PRIMARY}
          />

          <Text style={styles.infoText}>
            Stay updated with company announcements, training courses, safety
            news, and learning activities from THORESEN e-Learning.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.bottomButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={18} color="#FFF" />
          <Text style={styles.bottomButtonText}>Back to News</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },

  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  stateText: {
    marginTop: 12,
    color: '#596174',
    fontSize: 14,
  },

  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  notFoundTitle: {
    color: PRIMARY,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 14,
  },

  notFoundText: {
    color: '#596174',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },

  backButton: {
    backgroundColor: PRIMARY,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 13,
    marginTop: 18,
  },

  backButtonText: {
    color: '#FFF',
    fontWeight: '800',
  },

  header: {
    height: 62,
    paddingHorizontal: 14,
    backgroundColor: '#FFF',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5EAF3',
  },

  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F4F4',
  },

  headerTitle: {
    flex: 1,
    color: PRIMARY,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },

  headerSpacer: {
    width: 42,
    height: 42,
  },

  scrollContent: {
    paddingBottom: 30,
  },

  coverImage: {
    width: '100%',
    height: 245,
    backgroundColor: '#DDE1E8',
  },

  articleCard: {
    backgroundColor: '#FFF',
    margin: 14,
    marginTop: -22,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5EAF3',
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  category: {
    color: '#FFF',
    backgroundColor: RED,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    fontSize: 10,
    fontWeight: '900',
  },

  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  date: {
    color: '#768095',
    fontSize: 11,
    fontWeight: '600',
  },

  title: {
    color: PRIMARY,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '900',
    marginTop: 18,
  },

  summary: {
    color: '#596174',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 12,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: '#E7EAF0',
    marginVertical: 18,
  },

  externalLinkButton: {
    marginTop: 16,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#0B63CE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  externalLinkText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  infoCard: {
    marginHorizontal: 14,
    backgroundColor: '#EAF0FF',
    borderWidth: 1,
    borderColor: '#D8E3FF',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },

  infoText: {
    flex: 1,
    color: '#36415A',
    fontSize: 12,
    lineHeight: 19,
  },

  bottomButton: {
    height: 50,
    marginHorizontal: 14,
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  bottomButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
