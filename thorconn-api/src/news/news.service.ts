import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_MEDIA_URL = 'https://thorconn.com/uploads';

/**
 * Decode multi-encoded HTML entities iteratively (up to `maxPasses`),
 * replacing `&amp;` last in each pass so double-encoded tags like `&amp;lt;`
 * unwrap cleanly to `<`.
 */
function decodeHtmlEntities(
  input: string | null | undefined,
  maxPasses = 5,
): string {
  if (!input) return '';

  let current = input;
  for (let pass = 0; pass < maxPasses; pass += 1) {
    // Stop once real markup exists so literal "&lt;script&gt;" text stays inert.
    if (/<[a-z!/]/i.test(current)) break;

    const next = current
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&apos;/gi, "'")
      .replace(/&nbsp;/gi, ' ')
      .replace(/&lsquo;/gi, "'")
      .replace(/&rsquo;/gi, "'")
      .replace(/&ldquo;/gi, '“')
      .replace(/&rdquo;/gi, '”')
      .replace(/&ndash;/gi, '–')
      .replace(/&mdash;/gi, '—')
      .replace(/&hellip;/gi, '…')
      .replace(/&#(\d+);/g, (match, dec) => {
        const code = Number(dec);
        return code >= 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      })
      .replace(/&#x([0-9a-f]+);/gi, (match, hex) => {
        const code = Number.parseInt(hex, 16);
        return code >= 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      })
      .replace(/&amp;/gi, '&');

    if (next === current) break;
    current = next;
  }

  return current;
}

/**
 * Convert HTML-encoded title or summary fields into clean plain text.
 */
function toPlainText(input: string | null | undefined): string {
  const decoded = decodeHtmlEntities(input);
  if (!decoded) return '';

  return decoded
    .replace(/\r\n/g, '\n')
    .replace(/<\/p>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Decode HTML entities in `cms_detail` while preserving HTML tags (such as
 * `<img>` and `<a>`) and normalizing media/attachment URLs to HTTPS.
 */
function prepareDetailHtml(
  input: string | null | undefined,
  mediaBaseUrl: string,
): string {
  const decoded = decodeHtmlEntities(input);
  if (!decoded) return '';

  let siteOrigin = 'https://thorconn.com';
  try {
    siteOrigin = new URL(mediaBaseUrl).origin;
  } catch {
    siteOrigin = 'https://thorconn.com';
  }

  return decoded
    .replace(
      /(src|href)\s*=\s*(["'])\/uploads\//gi,
      `$1=$2${siteOrigin}/uploads/`,
    )
    .replace(/(src|href)\s*=\s*(["'])http:\/\//gi, '$1=$2https://')
    .trim();
}

/**
 * Extract the target URL when `cms_type_display === 'url'`.
 */
function parseExternalLink(
  typeDisplay: string | null,
  cmsLink: string | null,
): string | null {
  if (typeDisplay !== 'url' || !cmsLink?.trim()) {
    return null;
  }

  const trimmed = cmsLink.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      const first = typeof parsed[0] === 'string' ? parsed[0].trim() : '';
      return first || null;
    }
  } catch {
    // Plain URL string rather than JSON array
  }

  return trimmed;
}

/**
 * Format date deterministically as `dd/mm/yyyy` (CE) independent of host locale.
 */
function formatNewsDate(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) {
    return '';
  }

  // Prisma returns the DATETIME wall-clock as if it were UTC, so UTC getters
  // reproduce the stored value regardless of the server's timezone.
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();

  return `${day}/${month}/${year}`;
}

@Injectable()
export class NewsService {
  constructor(private readonly prisma: PrismaService) {}

  private get mediaBaseUrl(): string {
    return (
      process.env.MEDIA_URL?.trim().replace(/\/+$/, '') || DEFAULT_MEDIA_URL
    );
  }

  private getMediaUrl(path: string | null): string | null {
    if (!path) {
      return null;
    }

    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path.replace(/^http:\/\//i, 'https://');
    }

    return `${this.mediaBaseUrl}/${path.replace(/^\//, '')}`;
  }

  /**
   * Fetch all active news records (`active = 'y'`) ordered newest first.
   */
  async findAll() {
    const rows = await this.prisma.tbl_news.findMany({
      where: {
        active: 'y',
      },
      orderBy: {
        create_date: 'desc',
      },
    });

    return rows.map((row) => this.mapNewsRow(row));
  }

  /**
   * Fetch a single active news record (`active = 'y'`) by `cms_id`.
   */
  async findOne(id: string) {
    const cmsId = /^\d+$/.test(id) ? Number(id) : NaN;

    if (!Number.isInteger(cmsId) || cmsId <= 0) {
      throw new NotFoundException(`Invalid news ID: ${id}`);
    }

    const row = await this.prisma.tbl_news.findFirst({
      where: {
        cms_id: cmsId,
        active: 'y',
      },
    });

    if (!row) {
      throw new NotFoundException(`News with ID ${id} not found`);
    }

    return this.mapNewsRow(row);
  }

  private mapNewsRow(row: {
    cms_id: number;
    cms_title: string | null;
    cms_short_title: string | null;
    cms_detail: string | null;
    cms_picture: string | null;
    cms_type_display: string | null;
    cms_link: string | null;
    create_date: Date | null;
  }) {
    const picture = row.cms_picture?.trim();

    return {
      id: String(row.cms_id),
      title: toPlainText(row.cms_title),
      category: 'ข่าวสาร',
      date: formatNewsDate(row.create_date),
      createDate: row.create_date ? row.create_date.toISOString() : null,
      detail: toPlainText(row.cms_short_title),
      content: prepareDetailHtml(row.cms_detail, this.mediaBaseUrl),
      image: picture
        ? this.getMediaUrl(`news/${row.cms_id}/original/${picture}`)
        : null,
      typeDisplay: row.cms_type_display ?? 'content',
      externalLink: parseExternalLink(row.cms_type_display, row.cms_link),
    };
  }
}
