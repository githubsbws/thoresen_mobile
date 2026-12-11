import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import AppHeader from '../../src/components/AppHeader';
import { getNewsList, NewsItem } from '../../src/services/news';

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

export default function NewsScreen() {
  const [newsData, setNewsData] = useState<NewsItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageStage, setImageStage] = useState<
    Record<string, 'original' | 'placeholder'>
  >({});

  const fetchNews = useCallback(async (refresh = false) => {
    try {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const items = await getNewsList();
      setNewsData(items);
      setImageStage({});
    } catch {
      setError('ไม่สามารถโหลดข้อมูลข่าวสารได้');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchNews(false);
  }, [fetchNews]);

  const handleHeroImageError = useCallback((id: string) => {
    setImageStage((prev) =>
      prev[id] === 'placeholder' ? prev : { ...prev, [id]: 'placeholder' },
    );
  }, []);

  const handleCardImageError = useCallback((item: NewsItem) => {
    setImageStage((prev) => {
      const current = prev[item.id];
      if (current === 'placeholder') {
        return prev;
      }
      if (
        !current &&
        item.thumbnail &&
        item.image &&
        item.thumbnail !== item.image
      ) {
        return { ...prev, [item.id]: 'original' };
      }
      return { ...prev, [item.id]: 'placeholder' };
    });
  }, []);

  const getCardImageUri = useCallback(
    (item: NewsItem): string => {
      const stage = imageStage[item.id];
      if (stage === 'placeholder') {
        return PLACEHOLDER_IMAGE;
      }
      if (stage === 'original') {
        return item.image || PLACEHOLDER_IMAGE;
      }
      return item.thumbnail || item.image || PLACEHOLDER_IMAGE;
    },
    [imageStage],
  );

  const handlePressNews = useCallback(async (item: NewsItem) => {
    if (item.typeDisplay === 'url' && item.externalLink) {
      try {
        const parsed = new URL(item.externalLink);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          throw new Error('Unsupported protocol');
        }
        await Linking.openURL(parsed.toString());
      } catch {
        Alert.alert('เปิดลิงก์ไม่ได้', 'ไม่สามารถเปิดลิงก์ข่าวนี้ได้ในขณะนี้');
      }
      return;
    }

    router.push(`/news/${item.id}` as any);
  }, []);

  const mainNews = newsData[0] ?? null;
  const otherNews = newsData.slice(1);

  // ==========================================================================
  // LOADING STATE
  // ==========================================================================

  if (isLoading && newsData.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={styles.stateText}>กำลังโหลดข่าวสาร...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ==========================================================================
  // ERROR / EMPTY STATE (when no items are loaded)
  // ==========================================================================

  if (!mainNews) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <AppHeader />

        <View style={styles.centerState}>
          <Ionicons
            name={error ? 'warning-outline' : 'newspaper-outline'}
            size={56}
            color={error ? RED : '#A0A8B8'}
          />

          <Text style={styles.emptyTitle}>
            {error ? 'โหลดข่าวสารไม่สำเร็จ' : 'No news available'}
          </Text>

          <Text style={styles.emptyText}>
            {error ?? 'ยังไม่มีข้อมูลข่าวสารในขณะนี้'}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            activeOpacity={0.85}
            onPress={() => void fetchNews(false)}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" />
            <Text style={styles.retryButtonText}>ลองใหม่อีกครั้ง</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const mainImageUri =
    mainNews.image && imageStage[mainNews.id] !== 'placeholder'
      ? mainNews.image
      : PLACEHOLDER_IMAGE;

  const renderHeader = () => (
    <View>
      <AppHeader />

      <View style={styles.headerContent}>
        {error && (
          <View style={styles.errorBox}>
            <Ionicons name="warning-outline" size={20} color={RED} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => void fetchNews(false)}>
              <Text style={styles.inlineRetryText}>ลองใหม่</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* HERO NEWS */}
        <TouchableOpacity
          style={styles.heroCard}
          activeOpacity={0.9}
          onPress={() => void handlePressNews(mainNews)}
        >
          <Image
            source={{ uri: mainImageUri }}
            style={styles.heroImage}
            resizeMethod="resize"
            onError={() => handleHeroImageError(mainNews.id)}
          />

          <View style={styles.heroOverlay}>
            <Text style={styles.heroBadge}>{mainNews.category}</Text>

            <Text style={styles.heroTitle} numberOfLines={2}>
              {mainNews.title}
            </Text>

            {!!mainNews.detail && (
              <Text style={styles.heroDetail} numberOfLines={2}>
                {mainNews.detail}
              </Text>
            )}

            <View style={styles.heroBottom}>
              <Text style={styles.heroDate}>{mainNews.date}</Text>

              <View style={styles.readMoreRow}>
                <Text style={styles.readMoreText}>Read more</Text>
                <Ionicons name="arrow-forward" size={14} color="#fff" />
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* ABOUT NEWS */}
        <View style={styles.aboutBox}>
          <Text style={styles.aboutTitle}>Thoresen News & Updates</Text>

          <Text style={styles.aboutText}>
            Stay updated with company announcements, training courses, safety
            news, and learning activities from THORESEN e-Learning.
          </Text>
        </View>

        {/* LATEST NEWS HEADER */}
        {otherNews.length > 0 && (
          <View style={styles.sectionRow}>
            <View>
              <Text style={styles.sectionTitle}>Latest News</Text>
              <Text style={styles.sectionSub}>ข่าวสารและประกาศล่าสุด</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );

  const renderNewsItem = ({ item }: { item: NewsItem }) => (
    <View style={styles.newsItemWrapper}>
      <TouchableOpacity
        style={styles.newsCard}
        activeOpacity={0.85}
        onPress={() => void handlePressNews(item)}
      >
        <Image
          source={{ uri: getCardImageUri(item) }}
          style={styles.newsImage}
          resizeMethod="resize"
          onError={() => handleCardImageError(item)}
        />

        <View style={styles.newsContent}>
          <View style={styles.newsTop}>
            <Text style={styles.newsCategory}>{item.category}</Text>
            <Text style={styles.newsDate}>{item.date}</Text>
          </View>

          <Text style={styles.newsTitle} numberOfLines={2}>
            {item.title}
          </Text>

          <View style={styles.newsBottom}>
            <Text style={styles.newsDetail} numberOfLines={2}>
              {item.detail}
            </Text>

            <Ionicons name="chevron-forward" size={20} color={PRIMARY} />
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footerContainer}>
      <View style={styles.quoteCard}>
        <Ionicons name="school-outline" size={24} color={PRIMARY} />

        <Text style={styles.quoteText}>
          “Learn well, grow well” is one of our core values. We aim to encourage
          staff learning and development within our organization.
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>© 2026 Thoresen e-Learning</Text>
      </View>
    </View>
  );

  // ==========================================================================
  // MAIN UI
  // ==========================================================================

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={otherNews}
        keyExtractor={(item) => item.id}
        renderItem={renderNewsItem}
        ListHeaderComponent={renderHeader()}
        ListFooterComponent={renderFooter()}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void fetchNews(true)}
            colors={[PRIMARY]}
            tintColor={PRIMARY}
          />
        }
      />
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

  headerContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
  },

  // --------------------------------------------------------------------------
  // Loading / Empty / Error
  // --------------------------------------------------------------------------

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

  emptyTitle: {
    marginTop: 14,
    color: PRIMARY,
    fontSize: 20,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 6,
    color: '#596174',
    fontSize: 13,
    textAlign: 'center',
  },

  retryButton: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PRIMARY,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF0F0',
    borderWidth: 1,
    borderColor: '#FFD5D5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },

  errorText: {
    flex: 1,
    color: RED,
    fontSize: 12,
    fontWeight: '700',
  },

  inlineRetryText: {
    color: PRIMARY,
    fontSize: 12,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },

  // --------------------------------------------------------------------------
  // Hero News
  // --------------------------------------------------------------------------

  heroCard: {
    height: 210,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#DDD',
    marginBottom: 14,
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  heroOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    backgroundColor: 'rgba(0, 27, 116, 0.72)',
  },

  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: RED,
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 8,
  },

  heroTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900',
  },

  heroDetail: {
    color: '#E8EDFF',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },

  heroDate: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 8,
  },

  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },

  readMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  readMoreText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },

  // --------------------------------------------------------------------------
  // About
  // --------------------------------------------------------------------------

  aboutBox: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5EAF3',
    marginBottom: 18,
  },

  aboutTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: PRIMARY,
    marginBottom: 6,
  },

  aboutText: {
    fontSize: 12,
    color: '#555',
    lineHeight: 19,
  },

  // --------------------------------------------------------------------------
  // Section
  // --------------------------------------------------------------------------

  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: PRIMARY,
  },

  sectionSub: {
    fontSize: 11,
    color: '#777',
    marginTop: 2,
  },

  // --------------------------------------------------------------------------
  // News List
  // --------------------------------------------------------------------------

  newsItemWrapper: {
    paddingHorizontal: 14,
    marginBottom: 12,
  },

  newsCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 10,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#E4E8F0',
  },

  newsImage: {
    width: 92,
    height: 92,
    borderRadius: 13,
    backgroundColor: '#DDD',
  },

  newsContent: {
    flex: 1,
    paddingLeft: 10,
    paddingRight: 4,
  },

  newsTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  newsCategory: {
    color: RED,
    fontSize: 9,
    fontWeight: '900',
  },

  newsDate: {
    color: '#999',
    fontSize: 9,
    fontWeight: '600',
  },

  newsTitle: {
    fontSize: 13,
    color: '#111',
    fontWeight: '900',
    marginTop: 6,
    lineHeight: 18,
  },

  newsBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  newsDetail: {
    flex: 1,
    fontSize: 11,
    color: '#666',
    lineHeight: 16,
    marginTop: 4,
  },

  // --------------------------------------------------------------------------
  // Quote
  // --------------------------------------------------------------------------

  footerContainer: {
    paddingTop: 4,
  },

  quoteCard: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#EFF4FF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDE7FF',
  },

  quoteText: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 12,
    color: '#333',
    lineHeight: 19,
  },

  // --------------------------------------------------------------------------
  // Footer
  // --------------------------------------------------------------------------

  footer: {
    height: 42,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },

  footerText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
});
