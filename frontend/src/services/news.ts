import { api } from './api';
import { decodeWebText } from '../utils/decodeWebText';

export interface NewsItem {
  id: string;
  title: string;
  detail: string;
  content: string;
  date: string;
  createDate?: string | null;
  category: string;
  image: string | null;
  thumbnail: string | null;
  typeDisplay?: 'content' | 'url';
  externalLink?: string | null;
}

interface NewsListResponse {
  success: boolean;
  data?: unknown[];
}

interface NewsDetailResponse {
  success: boolean;
  data?: unknown;
}

/**
 * Decode multi-encoded HTML entities iteratively until stable (up to `maxPasses`).
 */
export function decodeMultiPass(
  value: string | null | undefined,
  maxPasses = 5,
): string {
  if (typeof value !== 'string' || value.length === 0) return '';

  let current = value;
  for (let pass = 0; pass < maxPasses; pass += 1) {
    // Stop once real markup exists so literal "&lt;script&gt;" text stays inert.
    if (/<[a-z!/]/i.test(current)) break;

    const next = decodeWebText(current, 1);
    if (next === current) break;
    current = next;
  }

  return current;
}

/**
 * Normalize `cms_detail` HTML so multi-encoded markup unwraps cleanly and
 * `/uploads/` or `http://` media/attachment URLs resolve over HTTPS.
 */
export function normalizeNewsHtml(value: string | null | undefined): string {
  const decoded = decodeMultiPass(value);
  if (!decoded) return '';

  return decoded
    .replace(
      /(src|href)\s*=\s*(["'])\/uploads\//gi,
      '$1=$2https://thorconn.com/uploads/',
    )
    .replace(/(src|href)\s*=\s*(["'])http:\/\//gi, '$1=$2https://')
    .trim();
}

function normalizePlainText(value: string | null | undefined): string {
  const decoded = decodeMultiPass(value);
  if (!decoded) return '';

  return decoded
    .replace(/\r\n/g, '\n')
    .replace(/<\/p>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/uploads/')) {
    return `https://thorconn.com${trimmed}`;
  }
  return trimmed.replace(/^http:\/\//i, 'https://');
}

function deriveThumbnailUrl(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  if (imageUrl.includes('/original/')) {
    return imageUrl.replace('/original/', '/thumb/');
  }
  return imageUrl;
}

/**
 * Format an ISO timestamp as dd/mm/yyyy using UTC getters. The API serializes
 * the DB's DATETIME wall-clock as UTC, so this matches what the web shows
 * regardless of the device timezone.
 */
function formatNewsDateUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

function normalizeNewsItem(raw: any): NewsItem {
  const createDate =
    typeof raw?.createDate === 'string' && raw.createDate.trim()
      ? raw.createDate.trim()
      : null;

  const formattedDate =
    (createDate ? formatNewsDateUtc(createDate) : '') ||
    (typeof raw?.date === 'string' ? raw.date.trim() : '');

  const image = normalizeUrl(raw?.image);
  const thumbnail =
    normalizeUrl(raw?.thumbnail) ?? deriveThumbnailUrl(image);

  return {
    id: String(raw?.id ?? ''),
    title: normalizePlainText(raw?.title),
    detail: normalizePlainText(raw?.detail),
    content: normalizeNewsHtml(raw?.content),
    date: formattedDate === '-' ? '' : formattedDate,
    createDate,
    category:
      typeof raw?.category === 'string' && raw.category.trim()
        ? raw.category.trim()
        : 'ข่าวสาร',
    image,
    thumbnail,
    typeDisplay: raw?.typeDisplay === 'url' ? 'url' : 'content',
    externalLink: normalizeUrl(raw?.externalLink),
  };
}

/**
 * Fetch active news records (`active = 'y'`) from `/v1/news`.
 */
export async function getNewsList(): Promise<NewsItem[]> {
  const res = await api.get<NewsListResponse>('/news');

  if (!res.data?.success || !Array.isArray(res.data.data)) {
    throw new Error('Unable to load news data');
  }

  return res.data.data
    .map(normalizeNewsItem)
    .filter((item) => item.id.length > 0);
}

/**
 * Fetch a single active news record (`active = 'y'`) from `/v1/news/:id`.
 */
export async function getNewsDetail(id: string): Promise<NewsItem> {
  const res = await api.get<NewsDetailResponse>(
    `/news/${encodeURIComponent(id)}`,
  );

  if (!res.data?.success || !res.data.data) {
    throw new Error('News not found');
  }

  return normalizeNewsItem(res.data.data);
}
