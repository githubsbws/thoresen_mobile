import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { decodeMultiPass } from '../services/news';

const PRIMARY = '#001B74';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = decodeMultiPass(raw).trim();
  if (!trimmed) return null;

  let resolved = trimmed;
  if (resolved.startsWith('/uploads/')) {
    resolved = `https://thorconn.com${resolved}`;
  } else if (resolved.startsWith('//')) {
    resolved = `https:${resolved}`;
  } else {
    resolved = resolved.replace(/^http:\/\//i, 'https://');
  }

  return resolved.replace(/ /g, '%20');
}

/**
 * Normalize and clean TinyMCE HTML for mobile rendering:
 * - Expects HTML already decoded/normalized by `normalizeNewsHtml`
 * - Canonicalizes `www.thorconn.com/uploads/` -> `thorconn.com/uploads/` and encodes spaces
 * - Strips empty spacer `<p>&nbsp;</p>` paragraphs left by desktop float layouts
 */
function prepareArticleHtml(rawHtml: string): string {
  // `html` is already normalized by the news service; don't decode it again.
  const normalized = rawHtml.trim();
  if (!normalized) return '';

  let cleaned = normalized
    .replace(
      /(src|href)\s*=\s*(["'])([^"']+)\2/gi,
      (_match, attr: string, quote: string, val: string) => {
        const canonical = val
          .replace(
            /^https:\/\/www\.thorconn\.com\/uploads\//i,
            'https://thorconn.com/uploads/',
          )
          .replace(/ /g, '%20');
        return `${attr}=${quote}${canonical}${quote}`;
      },
    )
    .replace(
      /<p[^>]*>(?:\s|&nbsp;|\u00A0|<br\s*\/?>|<(?:span|strong|em)[^>]*>(?:\s|&nbsp;|\u00A0|<br\s*\/?>)*<\/(?:span|strong|em)>)*<\/p>/gi,
      '',
    )
    .trim();

  if (!cleaned) return '';

  if (!/<[a-z][\s\S]*?>/i.test(cleaned)) {
    const paragraphs = cleaned
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br />')}</p>`)
      .join('');
    return paragraphs;
  }

  return cleaned;
}

function buildWebViewDocument(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: auto !important;
      background-color: #FFFFFF;
      color: #2C3548;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 15px;
      line-height: 1.65;
      overflow-x: hidden;
      -webkit-text-size-adjust: 100%;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    #news-root {
      width: 100%;
      overflow: hidden;
    }
    p, div {
      margin: 0 0 12px 0;
    }
    p:last-child, div:last-child {
      margin-bottom: 0;
    }
    img {
      float: none !important;
      display: block !important;
      max-width: 100% !important;
      height: auto !important;
      border-radius: 12px;
      margin: 10px auto !important;
      border: 1px solid #E5EAF3;
      background-color: #F8FAFC;
    }
    a {
      color: #0B63CE;
      text-decoration: underline;
      font-weight: 600;
      word-break: break-all;
    }
    table {
      max-width: 100% !important;
      border-collapse: collapse;
    }
  </style>
</head>
<body>
  <div id="news-root">${bodyHtml}</div>
  <script>
    (function () {
      var root = document.getElementById('news-root');
      var lastHeight = 0;

      function post(payload) {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }

      function measureHeight() {
        if (!root) return;
        var rect = root.getBoundingClientRect();
        var next = Math.ceil(rect.height || root.scrollHeight || 0);
        if (next > 0 && Math.abs(next - lastHeight) >= 1) {
          lastHeight = next;
          post({ type: 'height', height: next });
        }
      }

      function setupImages() {
        var imgs = document.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) {
          (function (img) {
            img.addEventListener('load', measureHeight);
            img.addEventListener('error', function () {
              if (!img.dataset.retried) {
                img.dataset.retried = '1';
                var baseSrc = img.getAttribute('src') || '';
                if (baseSrc) {
                  var sep = baseSrc.indexOf('?') === -1 ? '?' : '&';
                  setTimeout(function () {
                    img.setAttribute('src', baseSrc + sep + '_retry=1');
                  }, 600);
                }
              }
              measureHeight();
            });
          })(imgs[i]);
        }
      }

      document.addEventListener('click', function (e) {
        var target = e.target;
        if (!target) return;

        if (target.tagName === 'IMG') {
          var src = target.currentSrc || target.getAttribute('src') || target.src;
          if (src) {
            e.preventDefault();
            post({ type: 'image', src: src });
            return;
          }
        }

        var anchor = target.closest ? target.closest('a') : null;
        if (anchor && anchor.href) {
          e.preventDefault();
          var rawHref = anchor.getAttribute('href') || '';
          if (rawHref.charAt(0) !== '#') {
            post({ type: 'link', href: anchor.href });
          }
        }
      });

      if (typeof ResizeObserver !== 'undefined' && root) {
        var ro = new ResizeObserver(function () {
          measureHeight();
        });
        ro.observe(root);
      }

      document.addEventListener('DOMContentLoaded', function () {
        setupImages();
        measureHeight();
      });

      window.addEventListener('load', measureHeight);
      setupImages();
      setTimeout(measureHeight, 50);
    })();
  </script>
</body>
</html>`;
}

function buildPreviewDocument(imageUrl: string): string {
  const safeSrc = escapeHtml(imageUrl);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: transparent;
    }
    .wrap {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    img {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <img src="${safeSrc}" alt="" />
  </div>
</body>
</html>`;
}

async function openExternalUrl(rawUrl: string) {
  const safeUrl = sanitizeUrl(rawUrl);
  if (!safeUrl) return;

  try {
    const parsed = new URL(safeUrl);
    if (
      parsed.protocol !== 'https:' &&
      parsed.protocol !== 'http:' &&
      parsed.protocol !== 'mailto:' &&
      parsed.protocol !== 'tel:'
    ) {
      throw new Error('Unsupported URL protocol');
    }
    await Linking.openURL(parsed.toString());
  } catch {
    Alert.alert('เปิดลิงก์ไม่ได้', 'ไม่สามารถเปิดลิงก์นี้ได้ในขณะนี้');
  }
}

type WebFallbackBlock =
  | { kind: 'image'; src: string }
  | { kind: 'text'; text: string };

function parseWebFallbackBlocks(articleHtml: string): WebFallbackBlock[] {
  const blocks: WebFallbackBlock[] = [];
  const parts = articleHtml.split(/(<img\b[^>]*>)/gi);

  for (const part of parts) {
    if (!part) continue;
    if (/^<img\b/i.test(part)) {
      const srcMatch = part.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const src = sanitizeUrl(srcMatch?.[1] ?? srcMatch?.[2]);
      if (src) {
        blocks.push({ kind: 'image', src });
      }
      continue;
    }

    const plain = decodeMultiPass(
      part
        .replace(/<\/p>|<\/div>|<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ''),
    )
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (plain) {
      blocks.push({ kind: 'text', text: plain });
    }
  }

  return blocks;
}

export default function NewsHtmlContent({ html }: { html: string }) {
  const preparedHtml = useMemo(() => prepareArticleHtml(html), [html]);
  const documentHtml = useMemo(
    () => (preparedHtml ? buildWebViewDocument(preparedHtml) : ''),
    [preparedHtml],
  );
  const webBlocks = useMemo(
    () =>
      Platform.OS === 'web' && preparedHtml
        ? parseWebFallbackBlocks(preparedHtml)
        : [],
    [preparedHtml],
  );

  const [webHeight, setWebHeight] = useState(120);
  const [isReady, setIsReady] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const openPreview = (uri: string) => {
    setPreviewLoading(true);
    setPreviewUri(uri);
  };

  const closePreview = () => {
    setPreviewUri(null);
    setPreviewLoading(false);
  };

  useEffect(() => {
    setWebHeight(120);
    setIsReady(false);
  }, [preparedHtml]);

  if (!preparedHtml) {
    return null;
  }

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (
        payload?.type === 'height' &&
        typeof payload.height === 'number' &&
        Number.isFinite(payload.height) &&
        payload.height > 0
      ) {
        const nextHeight = Math.ceil(payload.height);
        setWebHeight((prev) =>
          Math.abs(prev - nextHeight) >= 2 ? nextHeight : prev,
        );
        setIsReady(true);
      } else if (
        payload?.type === 'image' &&
        typeof payload.src === 'string' &&
        payload.src
      ) {
        openPreview(payload.src);
      } else if (
        payload?.type === 'link' &&
        typeof payload.href === 'string' &&
        payload.href
      ) {
        void openExternalUrl(payload.href);
      }
    } catch {
      // Ignore malformed messages
    }
  };

  const handleShouldStartLoad = (request: ShouldStartLoadRequest): boolean => {
    // Let embedded iframes (e.g. YouTube) load inline instead of launching
    // an external app on iOS. Android only reports top-frame loads.
    if (request.isTopFrame === false) return true;

    const url = request.url || '';
    if (
      url === 'about:blank' ||
      url.startsWith('about:') ||
      url.startsWith('data:') ||
      url === 'https://thorconn.com/' ||
      url === 'https://thorconn.com'
    ) {
      return true;
    }

    void openExternalUrl(url);
    return false;
  };

  return (
    <View>
      {Platform.OS === 'web' ? (
        <View style={styles.webFallbackContainer}>
          {webBlocks.map((block, index) =>
            block.kind === 'image' ? (
              <TouchableOpacity
                key={`web-img-${index}`}
                style={styles.webFallbackImgWrap}
                activeOpacity={0.9}
                onPress={() => openPreview(block.src)}
              >
                <Image
                  source={{ uri: block.src }}
                  style={styles.webFallbackImage}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            ) : (
              <Text key={`web-txt-${index}`} style={styles.webFallbackText}>
                {block.text}
              </Text>
            ),
          )}
        </View>
      ) : (
        <View style={styles.webContainer}>
          <WebView
            originWhitelist={['*']}
            source={{ html: documentHtml, baseUrl: 'https://thorconn.com/' }}
            style={[styles.webView, { height: Math.max(webHeight, 40) }]}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            cacheEnabled={true}
            setSupportMultipleWindows={false}
            onMessage={handleMessage}
            onShouldStartLoadWithRequest={handleShouldStartLoad}
          />

          {!isReady && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="small" color={PRIMARY} />
            </View>
          )}
        </View>
      )}

      <Modal
        visible={previewUri !== null}
        transparent
        animationType="fade"
        onRequestClose={closePreview}
      >
        <View style={styles.previewOverlay}>
          <TouchableOpacity
            style={styles.previewCloseBtn}
            onPress={closePreview}
            activeOpacity={0.8}
          >
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </TouchableOpacity>

          {previewUri && (
            <View style={styles.previewContentBox}>
              {Platform.OS === 'web' ? (
                <Image
                  source={{ uri: previewUri }}
                  style={styles.previewImage}
                  resizeMode="contain"
                  onLoadEnd={() => setPreviewLoading(false)}
                />
              ) : (
                <WebView
                  originWhitelist={['*']}
                  source={{
                    html: buildPreviewDocument(previewUri),
                    baseUrl: 'https://thorconn.com/',
                  }}
                  containerStyle={styles.previewWebViewContainer}
                  style={styles.previewWebView}
                  scalesPageToFit={true}
                  setBuiltInZoomControls={true}
                  setDisplayZoomControls={false}
                  bounces={false}
                  cacheEnabled={true}
                  domStorageEnabled={true}
                  javaScriptEnabled={true}
                  onLoadStart={() => setPreviewLoading(true)}
                  onLoadEnd={() => setPreviewLoading(false)}
                  onError={() => setPreviewLoading(false)}
                />
              )}

              {previewLoading && (
                <View style={styles.previewLoadingOverlay} pointerEvents="none">
                  <ActivityIndicator size="large" color="#FFFFFF" />
                </View>
              )}
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  webContainer: {
    width: '100%',
    position: 'relative',
  },
  webView: {
    width: '100%',
    backgroundColor: 'transparent',
    opacity: 0.99,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
  },
  webFallbackContainer: {
    gap: 12,
  },
  webFallbackImgWrap: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E5EAF3',
  },
  webFallbackImage: {
    width: '100%',
    height: 240,
  },
  webFallbackText: {
    color: '#2C3548',
    fontSize: 15,
    lineHeight: 24,
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingTop: 96,
    paddingBottom: 32,
  },
  previewContentBox: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  previewCloseBtn: {
    position: 'absolute',
    top: 44,
    right: 18,
    zIndex: 20,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewWebViewContainer: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
  },
  previewWebView: {
    flex: 1,
    width: '100%',
    backgroundColor: 'transparent',
    opacity: 0.99,
  },
  previewLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
});
