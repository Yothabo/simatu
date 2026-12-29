import { describe, expect, it, vi } from 'vitest';
vi.mock('pg', () => ({ Pool: vi.fn() }));
import {
  getJpegDimensions,
  isJxl,
  validateDimensions,
  isMarketplaceMediaUploadWithinLimit,
  isMarketplaceMediaRequestWithinLimit,
} from '../../server/functions/admin-marketplace-media.mjs';
import { isOptimizedMarketplaceImagePairWithinLimit } from '../../src/systems/media/marketplaceImageOptimizer';

function makeJpeg({ width = 32, height = 16, endMarker = true } = {}) {
  const frame = Buffer.from([
    0xff, 0xd8,             // SOI
    0xff, 0xc0, 0x00, 0x0b, // SOF0 marker + segment length
    0x08,                  // precision
    (height >> 8) & 0xff, height & 0xff,
    (width >> 8) & 0xff, width & 0xff,
    0x01, 0x01, 0x11, 0x00, // one component
  ]);
  return endMarker ? Buffer.concat([frame, Buffer.from([0xff, 0xd9])]) : frame;
}

describe('marketplace media validators', () => {
  describe('JPEG frame parsing', () => {
    it('extracts frame dimensions from JPEG SOF marker', () => {
      expect(getJpegDimensions(makeJpeg({ width: 640, height: 480 }))).toEqual({
        width: 640,
        height: 480,
      });
    });

    it('rejects files without a JPEG signature', () => {
      expect(getJpegDimensions(Buffer.from('not-a-jpeg'))).toBeNull();
    });

    it('rejects JPEGs missing the EOI marker', () => {
      expect(getJpegDimensions(makeJpeg({ endMarker: false }))).toBeNull();
    });

    it('rejects malformed or truncated SOF segments', () => {
      const malformed = Buffer.from([
        0xff, 0xd8, 0xff, 0xc0, 0x00, 0x01, 0x08, 0xff, 0xd9,
      ]);
      expect(getJpegDimensions(malformed)).toBeNull();
    });

    it('rejects SOF segments missing component descriptor bytes', () => {
      const incomplete = Buffer.from([
        0xff, 0xd8, 0xff, 0xc0, 0x00, 0x08,
        0x08, 0x00, 0x10, 0x00, 0x20, 0x01,
        0xff, 0xd9,
      ]);
      expect(getJpegDimensions(incomplete)).toBeNull();
    });

    it('rejects zero frame dimensions', () => {
      expect(getJpegDimensions(makeJpeg({ width: 0, height: 16 }))).toBeNull();
      expect(getJpegDimensions(makeJpeg({ width: 32, height: 0 }))).toBeNull();
    });
  });

  describe('JPEG XL signature validation', () => {
    it('accepts the raw codestream signature', () => {
      expect(isJxl(Buffer.from([0xff, 0x0a, 0x01]))).toBe(true);
    });

    it('accepts the JXL container signature', () => {
      expect(isJxl(Buffer.from([
        0x00, 0x00, 0x00, 0x0c, 0x4a, 0x58, 0x4c, 0x20,
        0x00, 0x00, 0x00, 0x00,
      ]))).toBe(true);
    });

    it('rejects unrelated and truncated data', () => {
      expect(isJxl(Buffer.from('image/jxl'))).toBe(false);
      expect(isJxl(Buffer.from([0xff]))).toBe(false);
    });
  });

  describe('dimension validation', () => {
    const frame = { width: 640, height: 480 };

    it('accepts exact valid frame dimensions', () => {
      expect(validateDimensions(640, 480, frame)).toBe(true);
    });

    it('rejects client dimensions that differ from the JPEG frame', () => {
      expect(validateDimensions(641, 480, frame)).toBe(false);
      expect(validateDimensions(640, 479, frame)).toBe(false);
    });

    it('rejects non-integers, zero, negative and oversized dimensions', () => {
      for (const [width, height] of [
        [0, 480], [-1, 480], [640, 0], [640, -1],
        [6001, 480], [640, 6001], [640.5, 480], [640, NaN],
      ]) {
        expect(validateDimensions(width, height, frame)).toBe(false);
      }
    });

    it('rejects missing parsed frame dimensions', () => {
      expect(validateDimensions(640, 480, null)).toBe(false);
    });
  });
});


describe('Vercel marketplace media ingress limits', () => {
  const MiB = 1024 * 1024;

  it('allows a JPEG/JXL pair up to the exact 4 MiB combined payload limit', () => {
    expect(isMarketplaceMediaUploadWithinLimit(2 * MiB, 2 * MiB)).toBe(true);
    expect(isMarketplaceMediaUploadWithinLimit(3 * MiB, 1 * MiB)).toBe(true);
    expect(isOptimizedMarketplaceImagePairWithinLimit(3 * MiB, 1 * MiB)).toBe(true);
  });

  it('rejects a JPEG/JXL pair one byte above the combined limit', () => {
    expect(isMarketplaceMediaUploadWithinLimit(2 * MiB, (2 * MiB) + 1)).toBe(false);
    expect(isOptimizedMarketplaceImagePairWithinLimit(2 * MiB, (2 * MiB) + 1)).toBe(false);
  });

  it('rejects empty, invalid and individually oversized image variants', () => {
    for (const pair of [[0, 1], [1, 0], [-1, 1], [1.5, 1], [5 * MiB + 1, 1]]) {
      expect(isMarketplaceMediaUploadWithinLimit(pair[0], pair[1])).toBe(false);
      expect(isOptimizedMarketplaceImagePairWithinLimit(pair[0], pair[1])).toBe(false);
    }
  });

  it('caps the complete multipart request below Vercel’s 4.5 MB ingress ceiling', () => {
    const safeRequestBytes = (4 * MiB) + (256 * 1024);
    expect(isMarketplaceMediaRequestWithinLimit(safeRequestBytes)).toBe(true);
    expect(isMarketplaceMediaRequestWithinLimit(safeRequestBytes + 1)).toBe(false);
    expect(isMarketplaceMediaRequestWithinLimit(-1)).toBe(false);
  });
});
