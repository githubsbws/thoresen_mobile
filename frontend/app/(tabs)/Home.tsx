import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  Animated,
  Dimensions,
  Easing,
  Modal,
  StatusBar,
  Alert,
  ActivityIndicator,
  Linking,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";
import { VideoView, useVideoPlayer } from "expo-video";
import { WebView } from "react-native-webview";
import i18n from "../../src/locales/i18n";
import { decodeWebText } from "../../src/utils/decodeWebText";
import {
  getHome,
  Banner,
  Course,
  News,
  Video,
} from "../../src/services/home";

const PRIMARY = "#001B74";
const SECONDARY = "#0A4FB3";
const ACCENT = "#2563EB";
const RED = "#E30613";
const BACKGROUND = "#F4F7FC";
const TEXT = "#101828";
const MUTED = "#667085";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const logoImg = require("../../assets/images/banner/logo-new.png");
const cityImg = require("../../assets/images/banner/city.png");
const seaImg = require("../../assets/images/banner/sea.png");
const portImg = require("../../assets/images/banner/ship-left.png");
const shipCenterImg = require("../../assets/images/banner/ship-center.png");
const shipRightImg = require("../../assets/images/banner/ship-right.png");
const roadImg = require("../../assets/images/banner/tanon.png");
const carImg = require("../../assets/images/banner/car1.png");
const trainImg = require("../../assets/images/banner/rodfi.png");
// const reportVideo1 = require("../../assets/videos/test_1.mp4");



export default function HomeScreen() {
  const { t } = useTranslation();

  const introOpacity = useRef(new Animated.Value(1)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslate = useRef(new Animated.Value(24)).current;
  const shipOneAnim = useRef(new Animated.Value(SCREEN_WIDTH + 120)).current;
  const shipTwoAnim = useRef(new Animated.Value(-180)).current;
  const carAnim = useRef(new Animated.Value(0)).current;
  const trainAnim = useRef(new Animated.Value(0)).current;

  const [banners, setBanners] = useState<Banner[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [video, setVideo] = useState<Video | null>(null);
  const [visitorCount, setVisitorCount] = useState(0);
  const [homeError, setHomeError] = useState(false);
  const [homeLoading, setHomeLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failedBannerIds, setFailedBannerIds] = useState<number[]>([]);
  const [galleryImages, setGalleryImages] = useState<string[] | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const [currentAd, setCurrentAd] = useState(0);

  const [showIntro, setShowIntro] = useState(true);
  const [menuVisible, setMenuVisible] = useState(false);

  const menuList = [
    { label: t("home"), route: "Home", icon: "home-outline" },
    {label: t("about"),route: "About Us", icon: "information-circle-outline",},
    { label: t("course"), route: "Course", icon: "school-outline" },
    { label: t("howto"), route: "How to Use", icon: "help-buoy-outline" },
    { label: t("faq"), route: "FAQ", icon: "chatbubbles-outline" },
    { label: t("contact"), route: "Contact Us", icon: "call-outline" },
    { label: t("messroom"), route: "Mess-room", icon: "restaurant-outline" },
    { label: t("library"), route: "Library", icon: "library-outline" },
    { label: t("terms"), route: "Terms & Conditions",icon: "document-text-outline",},
    { label: t("report"), route: "Report", icon: "megaphone-outline" },
  ];

  const startSceneAnimation = () => {
    carAnim.setValue(0);
    trainAnim.setValue(0);
    shipOneAnim.setValue(SCREEN_WIDTH + 120);
    shipTwoAnim.setValue(-180);

    Animated.loop(
      Animated.timing(carAnim, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(trainAnim, {
          toValue: 1,
          duration: 12000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.delay(1500),
      ]),
    ).start();

    Animated.loop(
      Animated.parallel([
        Animated.timing(shipOneAnim, {
          toValue: -280,
          duration: 19000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shipTwoAnim, {
          toValue: SCREEN_WIDTH + 180,
          duration: 23000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  };

  useEffect(() => {
    startSceneAnimation();

    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslate, {
        toValue: 0,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const introTimer = setTimeout(() => {
      Animated.timing(introOpacity, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }).start(() => setShowIntro(false));
    }, 3500);

    return () => clearTimeout(introTimer);
  }, []);
  const langId = i18n.language.toLowerCase().startsWith("th") ? 2 : 1;

  const loadHome = useCallback(async () => {
    setRefreshing(true);
    setHomeError(false);
    try {
      const data = await getHome(langId);

      setBanners(Array.isArray(data.banners) ? data.banners : []);
      setCourses(Array.isArray(data.courses) ? data.courses : []);
      setNews(Array.isArray(data.news) ? data.news : []);
      setVideo(data.videos ?? null);
      setVisitorCount(Number.isFinite(data.visitorCount) ? data.visitorCount : 0);
      setFailedBannerIds([]);

      setCurrentAd(0);
    } catch {
      setHomeError(true);
    } finally {
      setHomeLoading(false);
      setRefreshing(false);
    }
  }, [langId]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);
  
  useEffect(() => {
    if (banners.length <= 1) return;

    const adTimer = setInterval(() => {
      setCurrentAd((prev) => (prev + 1) % banners.length);
    }, 4500);

    return () => clearInterval(adTimer);
  }, [banners.length]);

  const handleMenuPress = (route: string) => {
    setMenuVisible(false);

    if (route === "Home") router.push("/(tabs)/Home" as any);
    if (route === "About Us") router.push("/(tabs)/about" as any);
    if (route === "Course") router.push("/(tabs)/courses" as any);
    if (route === "How to Use") router.push("/(tabs)/how-to-use" as any);
    if (route === "FAQ") router.push("/(tabs)/faq" as any);
    if (route === "Contact Us") router.push("/(tabs)/contact" as any);
    if (route === "Library") router.push("/(tabs)/library" as any);
    if (route === "Terms & Conditions") router.push("/(tabs)/terms" as any);
    if (route === "Report") router.push("/(tabs)/report" as any);
    if (route === "Mess-room") router.push("/(tabs)/Mess-room" as any);
  };

  const openHomeLink = useCallback(async (value: string | null) => {
    const link = value?.trim();
    if (!link) return;

    const newsMatch = link.match(/^\/?news\/detail\/?(\d+)/i);
    if (newsMatch) {
      router.push({ pathname: "/news/[id]", params: { id: newsMatch[1] } } as any);
      return;
    }

    const courseMatch = link.match(/^\/?course\/detail\/?(\d+)/i);
    if (courseMatch) {
      router.push({ pathname: "/course/[id]", params: { id: courseMatch[1] } } as any);
      return;
    }

    if (link.startsWith("/")) {
      router.push(link as any);
      return;
    }

    try {
      const parsed = new URL(link);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("Unsupported link protocol");
      }
      await Linking.openURL(parsed.toString());
    } catch {
      Alert.alert(t("openLinkError"));
    }
  }, [t]);

  const openBanner = (banner: Banner) => {
    if (banner.link) {
      void openHomeLink(banner.link);
    } else if (banner.galleryImages?.length) {
      setGalleryImages(banner.galleryImages);
      setGalleryIndex(0);
    }
  };

  const openCourse = (course: Course) => {
    const openDetail = () =>
      router.push({ pathname: "/course/[id]", params: { id: String(course.id) } } as any);

    if (!course.courseOpen || course.action === "courseNotOpen") {
      Alert.alert(t("courseNotOpen"));
      return;
    }
    if (course.userCourseExpired || course.action === "userCourseExpired") {
      Alert.alert(t("courseExpired"));
      return;
    }
    if (course.action === "startCourse") {
      Alert.alert(t("startCourse"), t("startCoursePrompt"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("open"), onPress: openDetail },
      ]);
      return;
    }
    openDetail();
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === "en" ? "th" : "en";
    i18n.changeLanguage(nextLang);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <Animated.View
        style={[
          styles.page,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadHome()} />}
        >
          {homeError && (
            <View style={styles.homeError}>
              <Text style={styles.homeErrorText}>{t("loadHomeError")}</Text>
              <TouchableOpacity onPress={() => void loadHome()} style={styles.retryBtn}>
                <Text style={styles.retryText}>{t("retry")}</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.header}>
            <Image source={logoImg} style={styles.logo} resizeMode="contain" />

            <View style={styles.headerActions}>
              <TouchableOpacity style={styles.languageBtn} onPress={toggleLanguage}>
                <Text style={styles.languageText}>{i18n.language.startsWith("th") ? "EN" : "TH"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={() => router.push("/(tabs)/news" as any)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="notifications-outline"
                  size={22}
                  color={PRIMARY}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.headerIconBtn}
                onPress={() => setMenuVisible(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="menu" size={25} color={PRIMARY} />
              </TouchableOpacity>
            </View>
          </View>

          {homeLoading && banners.length === 0 && courses.length === 0 && news.length === 0 && (
            <View style={styles.loadState}>
              <ActivityIndicator size="small" color={PRIMARY} />
              <Text style={styles.emptyText}>{t("loading")}</Text>
            </View>
          )}

          <View style={styles.heroCard}>
            <LinearGradient
              colors={[PRIMARY, SECONDARY, "#1885D8"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.heroTopContent}>
              <View style={styles.heroCopy}>
                <View style={styles.heroPill}>
                  <Ionicons name="sparkles" size={13} color="#FFFFFF" />
                  <Text style={styles.heroPillText}>THORESEN E-LEARNING</Text>
                </View>

                <Text style={styles.heroHeading}>
                  {t("homeHeroHeading")}
                </Text>
                <Text style={styles.heroDescription}>
                  {t("homeHeroDescription")}
                </Text>

                <TouchableOpacity
                  style={styles.startBtn}
                  onPress={() => router.push("/(tabs)/courses" as any)}
                  activeOpacity={0.86}
                >
                  <Text style={styles.startBtnText}>{t("startLearning")}</Text>
                  <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.scene}>
              <Image
                source={seaImg}
                style={styles.seaImage}
                resizeMode="stretch"
              />

              <Animated.Image
                source={trainImg}
                resizeMode="contain"
                style={[
                  styles.train,
                  {
                    transform: [
                      {
                        translateX: trainAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [SCREEN_WIDTH + 160, -220],
                        }),
                      },
                    ],
                  },
                ]}
              />

              <Image
                source={cityImg}
                style={styles.cityImage}
                resizeMode="stretch"
              />
              <Image
                source={roadImg}
                style={styles.roadImage}
                resizeMode="stretch"
              />
              <Image
                source={portImg}
                style={styles.portImage}
                resizeMode="contain"
              />

              <Animated.Image
                source={shipCenterImg}
                style={[
                  styles.smallShip,
                  { transform: [{ translateX: shipTwoAnim }] },
                ]}
                resizeMode="contain"
              />

              <Animated.Image
                source={shipRightImg}
                style={[
                  styles.bigShip,
                  { transform: [{ translateX: shipOneAnim }] },
                ]}
                resizeMode="contain"
              />

              <Animated.Image
                source={carImg}
                style={[
                  styles.car,
                  {
                    transform: [
                      {
                        translateX: carAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-70, SCREEN_WIDTH + 70],
                        }),
                      },
                    ],
                  },
                ]}
                resizeMode="contain"
              />
            </View>

            {showIntro && (
              <Animated.View
                style={[styles.introOverlay, { opacity: introOpacity }]}
                pointerEvents="none"
              >
                <View style={styles.introLogoCircle}>
                  <Ionicons name="boat" size={30} color={PRIMARY} />
                </View>
                <Text style={styles.introTitle}>Welcome aboard</Text>
                <Text style={styles.introSubtitle}>
                  Thoresen & Co., (Bangkok) Ltd.
                </Text>
              </Animated.View>
            )}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t("quickAccess")}
              subtitle={t("quickAccessDescription")}
            />

            <View style={styles.quickGrid}>
              <QuickCard
                title={t("library")}
                subtitle={t("manualsSubtitle")}
                icon="library-outline"
                iconBackground="#E8F0FF"
                iconColor="#2563EB"
                onPress={() => router.push("/(tabs)/library" as any)}
              />
              <QuickCard
                title={t("howto")}
                subtitle={t("howToSubtitle")}
                icon="help-buoy-outline"
                iconBackground="#FFF1E8"
                iconColor="#F97316"
                onPress={() => router.push("/(tabs)/how-to-use" as any)}
              />
              <QuickCard
                title={t("faq")}
                subtitle={t("faqSubtitle")}
                icon="chatbubbles-outline"
                iconBackground="#E8FBFF"
                iconColor="#0891B2"
                onPress={() => router.push("/(tabs)/faq" as any)}
              />
              <QuickCard
                title={t("websiteVisitors")}
                subtitle={`${visitorCount.toLocaleString()} · ${t("visitorSubtitle")}`}
                icon="people-outline"
                iconBackground="#FFE9ED"
                iconColor={RED}
                onPress={() => Alert.alert(t("websiteVisitors"), `${visitorCount.toLocaleString()} ${t("visitorSubtitle")}`)}
              />
            </View>
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t("advertising")}
              subtitle={t("latestAnnouncements")}
            />

            {banners.length > 0 && (
              <View style={styles.adCard}>
                <TouchableOpacity
                  activeOpacity={banners[currentAd].link || banners[currentAd].galleryImages?.length ? 0.9 : 1}
                  disabled={!banners[currentAd].link && !banners[currentAd].galleryImages?.length}
                  onPress={() => openBanner(banners[currentAd])}
                >
                  <Image
                    source={banners[currentAd].image && !failedBannerIds.includes(banners[currentAd].id)
                      ? { uri: banners[currentAd].image }
                      : logoImg}
                    style={styles.adImage}
                    resizeMode="cover"
                    onError={() => setFailedBannerIds((prev) => [...new Set([...prev, banners[currentAd].id])])}
                  />
                </TouchableOpacity>

                <LinearGradient
                  colors={["transparent", "rgba(0,27,116,0.78)"]}
                  style={styles.adGradient}
                />

                {banners.length > 1 && (
                  <>
                    <TouchableOpacity
                      style={[styles.adArrow, styles.adArrowLeft]}
                      onPress={() =>
                        setCurrentAd(
                          (prev) => (prev - 1 + banners.length) % banners.length
                        )
                      }
                    >
                      <Ionicons name="chevron-back" size={19} color="#FFFFFF" />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.adArrow, styles.adArrowRight]}
                      onPress={() =>
                        setCurrentAd((prev) => (prev + 1) % banners.length)
                      }
                    >
                      <Ionicons name="chevron-forward" size={19} color="#FFFFFF" />
                    </TouchableOpacity>
                  </>
                )}

                <View style={styles.adBottomRow}>
                  <View>
                    <Text style={styles.adBadge}>{t("announcement")}</Text>

                    <Text style={styles.adTitle}>
                      {decodeWebText(banners[currentAd].title)}
                    </Text>
                  </View>

                  {banners.length > 1 && (
                    <View style={styles.dotsRow}>
                      {banners.map((_, index) => (
                        <View
                          key={index}
                          style={[
                            styles.dot,
                            index === currentAd && styles.activeDot,
                          ]}
                        />
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )}
            {!homeLoading && banners.length === 0 && <Text style={styles.emptyText}>{t("noBanners")}</Text>}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t("course")}
              subtitle={t("continueLearning")}
              onViewAll={() => router.push("/(tabs)/courses" as any)}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}
            >
              {courses.map((item, index) => (
                <CourseCard
                  key={item.id}
                  title={decodeWebText(item.title)}
                  image={item.picture}
                  index={index}
                  status={item.status === "pass" ? t("completed") : item.status === "learning" ? t("inProgress") : t("registered")}
                  actionLabel={item.action === "startCourse" ? t("startCourse") : t("open")}
                  categoryLabel={t("courseCategory")}
                  onPress={() => openCourse(item)}
                />
              ))}
            </ScrollView>
            {!homeLoading && courses.length === 0 && <Text style={styles.emptyText}>{t("noCourses")}</Text>}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t("news")}
              subtitle={t("companyNews")}
              onViewAll={() => router.push("/(tabs)/news" as any)}
            />

            <View style={styles.newsList}>
              {news.map((item, index) => (
                <NewsCard
                  key={item.id}
                  title={decodeWebText(item.title)}
                  shortTitle={decodeWebText(item.shortTitle, 2)}
                  image={item.picture}
                  date={
                    item.createDate
                      ? new Date(item.createDate).toLocaleDateString(
                          i18n.language === "th"
                            ? "th-TH"
                            : "en-US",
                        )
                      : ""
                  }
                  isLast={index === news.length - 1}
                  onPress={() => void openHomeLink(item.link)}
                />
              ))}
            </View>
            {!homeLoading && news.length === 0 && <Text style={styles.emptyText}>{t("noNews")}</Text>}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={t("video")}
              subtitle={t("watchLearn")}
            />

            {video && (
              <View>
                <VideoCard video={video} />
              </View>
            )}
            {!homeLoading && !video && <Text style={styles.emptyText}>{t("noVideo")}</Text>}
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>© {new Date().getFullYear()} Thoresen e-Learning</Text>
          </View>
        </ScrollView>
      </Animated.View>

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.menuOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setMenuVisible(false)}
          />

          <View style={styles.menuPanel}>
            <View style={styles.menuHeader}>
              <View>
                <Text style={styles.menuEyebrow}>THORESEN</Text>
                <Text style={styles.menuTitle}>{t("menu")}</Text>
              </View>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setMenuVisible(false)}
              >
                <Ionicons name="close" size={22} color={PRIMARY} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {menuList.map((item) => (
                <TouchableOpacity
                  key={item.route}
                  style={styles.menuItem}
                  onPress={() => handleMenuPress(item.route)}
                  activeOpacity={0.75}
                >
                  <View style={styles.menuItemLeft}>
                    <View style={styles.menuIconBox}>
                      <Ionicons
                        name={item.icon as any}
                        size={20}
                        color={PRIMARY}
                      />
                    </View>
                    <Text style={styles.menuItemText}>{item.label}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#98A2B3" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!galleryImages?.length}
        transparent
        animationType="fade"
        onRequestClose={() => setGalleryImages(null)}
      >
        <View style={styles.galleryModal}>
          <TouchableOpacity
            style={styles.galleryClose}
            onPress={() => setGalleryImages(null)}
            accessibilityLabel={t("close")}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {!!galleryImages?.[galleryIndex] && (
            <Image
              source={{ uri: galleryImages[galleryIndex] }}
              style={styles.galleryImage}
              resizeMode="contain"
            />
          )}
          {!!galleryImages && galleryImages.length > 1 && (
            <View style={styles.galleryControls}>
              <TouchableOpacity
                style={styles.galleryArrow}
                onPress={() => setGalleryIndex((index) => (index - 1 + galleryImages.length) % galleryImages.length)}
              >
                <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.galleryCount}>{galleryIndex + 1} / {galleryImages.length}</Text>
              <TouchableOpacity
                style={styles.galleryArrow}
                onPress={() => setGalleryIndex((index) => (index + 1) % galleryImages.length)}
              >
                <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

            function SectionHeader({
              title,
              subtitle,
              onViewAll,
            }: {
              title: string;
              subtitle: string;
              onViewAll?: () => void;
            }) {
              return (
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleWrap}>
                    <Text style={styles.sectionTitle}>{title}</Text>
                    <Text style={styles.sectionSubtitle}>{subtitle}</Text>
                  </View>

                  {onViewAll && (
                    <TouchableOpacity
                      style={styles.viewAllBtn}
                      onPress={onViewAll}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.viewAllText}>{i18n.t("viewAll")}</Text>
                      <Ionicons name="arrow-forward" size={15} color={PRIMARY} />
                    </TouchableOpacity>
                  )}
                </View>
              );
            }

            function QuickCard({
              title,
              subtitle,
              icon,
              iconBackground,
              iconColor,
              onPress,
            }: {
              title: string;
              subtitle: string;
              icon: any;
              iconBackground: string;
              iconColor: string;
              onPress: () => void;
            }) {
              return (
                <TouchableOpacity
                  style={styles.quickCard}
                  onPress={onPress}
                  activeOpacity={0.82}
                >
                  <View style={[styles.quickIconBox, { backgroundColor: iconBackground }]}>
                    <Ionicons name={icon} size={25} color={iconColor} />
                  </View>

                  <Text style={styles.quickTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  <Text style={styles.quickSubtitle} numberOfLines={2}>
                    {subtitle}
                  </Text>

                  <View style={styles.quickArrow}>
                    <Ionicons name="arrow-forward" size={14} color={PRIMARY} />
                  </View>
                </TouchableOpacity>
              );
            }

            function CourseCard({
              title,
              image,
              index,
              status,
              actionLabel,
              categoryLabel,
              onPress,
            }: {
              title: string;
              image: string | null;
              index: number;
              status: string;
              actionLabel: string;
              categoryLabel: string;
              onPress: () => void;
            }) {
              const [imageFailed, setImageFailed] = useState(false);

              return (
                <TouchableOpacity
                  style={styles.courseCard}
                  onPress={onPress}
                  activeOpacity={0.85}
                >
                  <Image
                    source={image && !imageFailed ? { uri: image } : logoImg}
                    style={styles.courseImage}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                  />

                  <View style={styles.courseImageOverlay}>
                    <View style={styles.courseNumberBadge}>
                      <Text style={styles.courseNumberText}>
                        {String(index + 1).padStart(2, "0")}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.courseBody}>
                    <Text style={styles.courseCategory}>{categoryLabel}</Text>
                    <Text style={styles.courseTitle} numberOfLines={2}>
                      {title}
                    </Text>

                    <View style={styles.courseFooterRow}>
                      <Text style={styles.courseStatus} numberOfLines={1}>{status}</Text>

                      <View style={styles.continueBtn}>
                        <Text style={styles.continueText}>{actionLabel}</Text>
                        <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }

            function NewsCard({
              title,
              shortTitle,
              image,
              date,
              isLast,
              onPress,
            }: {
              title: string;
              shortTitle: string;
              image: string | null;
              date: string;
              isLast: boolean;
              onPress: () => void;
            }) {
              const [imageFailed, setImageFailed] = useState(false);

              return (
                <TouchableOpacity
                  style={[styles.newsCard, isLast && styles.newsCardLast]}
                  onPress={onPress}
                  activeOpacity={0.8}
                >
                  <Image
                    source={image && !imageFailed ? { uri: image } : logoImg}
                    style={styles.newsImage}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                  />

                  <View style={styles.newsBody}>
                    <Text style={styles.newsLabel}>{i18n.t("latestNews")}</Text>
                    <Text style={styles.newsTitle} numberOfLines={2}>
                      {title}
                    </Text>
                    {!!shortTitle && <Text style={styles.newsSummary} numberOfLines={2}>{shortTitle}</Text>}
                    <View style={styles.newsMetaRow}>
                      <Ionicons name="calendar-outline" size={13} color="#98A2B3" />
                      <Text style={styles.newsDate}>{date}</Text>
                    </View>
                  </View>

                  <View style={styles.newsArrowBox}>
                    <Ionicons name="chevron-forward" size={18} color={PRIMARY} />
                  </View>
                </TouchableOpacity>
              );
            }

            function VideoCard({ video }: { video: Video }) {
              if (video.type === "link") {
                if (!video.embedUrl) return null;
                return (
                  <View style={styles.videoCard}>
                    <WebView
                      source={{ uri: video.embedUrl }}
                      style={styles.videoPlayer}
                      javaScriptEnabled
                      allowsFullscreenVideo
                      originWhitelist={["https://*"]}
                      mediaPlaybackRequiresUserAction
                    />
                    <Text style={styles.videoCaptionTitle}>{decodeWebText(video.title)}</Text>
                    {!!video.credit && <Text style={styles.videoCredit}>{decodeWebText(video.credit)}</Text>}
                  </View>
                );
              }

              if (!video.path) return null;
              return <NativeVideoCard video={video} />;
            }

            function NativeVideoCard({ video }: { video: Video }) {
              const player = useVideoPlayer(video.path ?? "", (currentPlayer) => {
                currentPlayer.loop = false;
              });

              return (
                <View style={styles.videoCard}>
                  <VideoView
                    player={player}
                    style={styles.videoPlayer}
                    nativeControls
                    contentFit="cover"
                    fullscreenOptions={{ enable: true }}
                  />
                  <Text style={styles.videoCaptionTitle}>{decodeWebText(video.title)}</Text>
                  {!!video.credit && <Text style={styles.videoCredit}>{decodeWebText(video.credit)}</Text>}
                </View>
              );
            }

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  page: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },
  scrollContent: {
    paddingBottom: 0,
  },
  homeError: {
    marginHorizontal: 14,
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FFF1F2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  homeErrorText: {
    flex: 1,
    color: "#991B1B",
    fontSize: 12,
    fontWeight: "700",
  },
  retryBtn: {
    marginLeft: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: PRIMARY,
  },
  retryText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  loadState: {
    paddingVertical: 20,
    alignItems: "center",
    gap: 8,
  },
  emptyText: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 14,
    color: MUTED,
    fontSize: 12,
    textAlign: "center",
  },
  galleryModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.94)",
    alignItems: "center",
    justifyContent: "center",
  },
  galleryImage: {
    width: "100%",
    height: "78%",
  },
  galleryClose: {
    position: "absolute",
    top: 48,
    right: 18,
    zIndex: 2,
    padding: 10,
  },
  galleryControls: {
    width: "80%",
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  galleryArrow: {
    padding: 10,
  },
  galleryCount: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  header: {
    height: 64,
    paddingHorizontal: 15,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F6",
  },
  logo: {
    width: 138,
    height: 42,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  languageBtn: {
    height: 29,
    minWidth: 38,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: PRIMARY,
  },
  languageText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F3F6FB",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  notificationDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: RED,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  heroCard: {
    minHeight: 370,
    marginHorizontal: 12,
    marginTop: 5,
    borderRadius: 17,
    overflow: "hidden",
    position: "relative",
    elevation: 6,
    shadowColor: "#001B74",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
  },
  heroTopContent: {
    minHeight: 205,
    paddingHorizontal: 18,
    paddingTop: 18,
    zIndex: 15,
  },
  heroCopy: {
    maxWidth: "88%",
  },
  heroPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    marginBottom: 10,
  },
  heroPillText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.9,
  },
  heroHeading: {
    color: "#FFFFFF",
    fontSize: 25,
    lineHeight: 30,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  heroDescription: {
    marginTop: 5,
    maxWidth: 260,
    color: "rgba(255,255,255,0.82)",
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "500",
  },
  startBtn: {
    marginTop: 12,
    height: 32,
    alignSelf: "flex-start",
    paddingHorizontal: 15,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: RED,
  },
  startBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  scene: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 178,
    overflow: "hidden",
  },
  seaImage: {
    position: "absolute",
    left: -20,
    bottom: -20,
    width: "120%",
    height: 160,
    zIndex: 1,
    top: 22,
  },
  train: {
    position: "absolute",
    top: 40,
    width: 155,
    height: 44,
    zIndex: 2,
  },
  cityImage: {
    position: "absolute",
    left: -8,
    top: 30,
    width: "105%",
    height: 68,
    zIndex: 3,
  },
  roadImage: {
    position: "absolute",
    left: -35,
    top: 82,
    width: "116%",
    height: 29,
    zIndex: 4,
  },
  portImage: {
    position: "absolute",
    left: -35,
    bottom: -8,
    width: 180,
    height: 108,
    zIndex: 8,
  },
  smallShip: {
    position: "absolute",
    top: 97,
    width: 108,
    height: 62,
    zIndex: 6,
  },
  bigShip: {
    position: "absolute",
    top: 110,
    width: 215,
    height: 88,
    zIndex: 7,
  },
  car: {
    position: "absolute",
    top: 86,
    width: 24,
    height: 17,
    zIndex: 20,
  },
  introOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,27,116,0.88)",
  },
  introLogoCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  introTitle: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
  },
  introSubtitle: {
    marginTop: 6,
    color: "rgba(255,255,255,0.78)",
    fontSize: 12,
    fontWeight: "600",
  },
  sectionBlock: {
    marginTop: 20,
  },
  sectionHeader: {
    paddingHorizontal: 17,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  sectionTitleWrap: {
    flex: 1,
    paddingRight: 10,
  },
  sectionTitle: {
    color: TEXT,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.25,
  },
  sectionSubtitle: {
    marginTop: 3,
    color: MUTED,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "500",
  },
  viewAllBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EAF0FF",
  },
  viewAllText: {
    color: PRIMARY,
    fontSize: 11,
    fontWeight: "800",
  },
  quickGrid: {
    paddingHorizontal: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickCard: {
    width: "48.4%",
    minHeight: 116,
    marginBottom: 11,
    padding: 11,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8EDF5",
    elevation: 2,
    shadowColor: "#101828",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  quickIconBox: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  quickTitle: {
    color: TEXT,
    fontSize: 12,
    fontWeight: "900",
  },
  quickSubtitle: {
    marginTop: 4,
    paddingRight: 24,
    color: MUTED,
    fontSize: 9,
    lineHeight: 12,
  },
  quickArrow: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 24,
    height: 24,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF3FF",
  },
  adCard: {
    height: 200,
    marginHorizontal: 12,
    borderRadius: 18,
    overflow: "hidden",
    position: "relative",
    backgroundColor: PRIMARY,
    elevation: 4,
    shadowColor: "#001B74",
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 7 },
  },
  adImage: {
    width: "100%",
    height: "100%",
  },
  adGradient: {
    ...StyleSheet.absoluteFill,
  },
  adArrow: {
    position: "absolute",
    top: "50%",
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  adArrowLeft: {
    left: 10,
  },
  adArrowRight: {
    right: 10,
  },
  adBottomRow: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 14,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  adBadge: {
    color: "#C9D7FF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  adTitle: {
    maxWidth: 245,
    marginTop: 4,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.45)",
  },
  activeDot: {
    width: 12,
    backgroundColor: "#FFFFFF",
  },
  horizontalList: {
    paddingHorizontal: 14,
    paddingBottom: 5,
    gap: 13,
  },
  courseCard: {
    width: SCREEN_WIDTH * 0.64,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6EBF3",
    elevation: 3,
    shadowColor: "#101828",
    shadowOpacity: 0.08,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 5 },
  },
  courseImage: {
    width: "100%",
    height: 118,
  },
  courseImageOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: 118,
    padding: 12,
    alignItems: "flex-end",
  },
  courseNumberBadge: {
    width: 32,
    height: 29,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,27,116,0.88)",
  },
  courseNumberText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  courseBody: {
    padding: 12,
  },
  courseCategory: {
    color: ACCENT,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  courseTitle: {
    minHeight: 34,
    marginTop: 6,
    color: TEXT,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "900",
  },
  courseFooterRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  courseStatus: {
    flex: 1,
    marginRight: 8,
    color: MUTED,
    fontSize: 10,
    fontWeight: "700",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  ratingText: {
    color: "#475467",
    fontSize: 11,
    fontWeight: "800",
  },
  continueBtn: {
    height: 29,
    paddingHorizontal: 10,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: PRIMARY,
  },
  continueText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  newsList: {
    marginHorizontal: 12,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E6EBF3",
    elevation: 2,
    shadowColor: "#101828",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  newsCard: {
    minHeight: 82,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F6",
  },
  newsCardLast: {
    borderBottomWidth: 0,
  },
  newsImage: {
    width: 66,
    height: 60,
    borderRadius: 11,
    backgroundColor: "#E8EEF8",
  },
  newsBody: {
    flex: 1,
    paddingHorizontal: 9,
  },
  newsLabel: {
    color: RED,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.9,
  },
  newsTitle: {
    marginTop: 4,
    color: TEXT,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "800",
  },
  newsSummary: {
    marginTop: 3,
    color: MUTED,
    fontSize: 10,
    lineHeight: 14,
  },
  newsMetaRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  newsDate: {
    color: "#98A2B3",
    fontSize: 9,
    fontWeight: "600",
  },
  newsArrowBox: {
    width: 26,
    height: 26,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF3FF",
  },
  videoCard: {
    width: SCREEN_WIDTH * 0.64,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: "#101828",
    borderWidth: 1,
    borderColor: "#E6EBF3",
    elevation: 3,
  },
  videoPlayer: {
    width: "100%",
    height: 145,
  },
  videoCaptionTitle: {
    paddingHorizontal: 10,
    paddingTop: 8,
    color: TEXT,
    fontSize: 12,
    fontWeight: "800",
  },
  videoCredit: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: "#FFFFFF",
    fontSize: 10,
    backgroundColor: "#101828",
  },
  videoCaption: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  videoPlayIcon: {
    width: 25,
    height: 25,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: RED,
    marginRight: 9,
  },
  videoTitle: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  footer: {
  height: 38,
  marginTop: 18,
  backgroundColor: PRIMARY,
  alignItems: 'center',
  justifyContent: 'center',
  borderTopLeftRadius: 10,
  borderTopRightRadius: 10,
},

footerText: {
  color: '#FFFFFF',
  fontSize: 10,
  fontWeight: '700',
},
  menuOverlay: {
    flex: 1,
    alignItems: "flex-end",
    backgroundColor: "rgba(10,20,40,0.45)",
  },
  menuPanel: {
    width: "82%",
    maxWidth: 350,
    height: "100%",
    paddingTop: 58,
    paddingHorizontal: 16,
    paddingBottom: 20,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderBottomLeftRadius: 28,
    elevation: 16,
  },
  menuHeader: {
    paddingHorizontal: 5,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F6",
  },
  menuEyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  menuTitle: {
    marginTop: 3,
    color: PRIMARY,
    fontSize: 24,
    fontWeight: "900",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F4F9",
  },
  menuItem: {
    minHeight: 59,
    paddingHorizontal: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F5",
  },
  menuItemLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  menuIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEF3FF",
    marginRight: 12,
  },
  menuItemText: {
    flex: 1,
    color: TEXT,
    fontSize: 11,
    fontWeight: "800",
  },
});
