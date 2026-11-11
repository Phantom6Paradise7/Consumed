import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  importVaultImage,
  isProfileImageKind,
  MAX_IMAGE_BYTES,
  removeVaultImage,
  validateImageSource,
  VaultImageError,
} from './vault-images';

// GIF89a com dois quadros de 20×10 (vermelho e azul), gerado localmente.
const ANIMATED_GIF_BASE64 =
  'R0lGODlhFAAKAPAAAP8AAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAAAAAACwAAAAAFAAKAAACDISPqcvtD6OctNrrCgAh+QQAAAAAACwAAAAAFAAKAIAAAP8AAAACDISPqcvtD6OctNrrCgA7';

let tempDir: string;
let vault: string;
let sources: string;

function sourceFile(name: string): string {
  return join(sources, name);
}

function createSource(name: string, contents: string | Buffer = 'imagem'): string {
  const file = sourceFile(name);
  writeFileSync(file, contents);
  return file;
}

async function createImage(
  name: string,
  width: number,
  height: number,
  format: 'png' | 'jpeg' | 'webp' = 'png',
): Promise<string> {
  const file = sourceFile(name);
  const image = sharp({
    create: { width, height, channels: 3, background: { r: 32, g: 64, b: 128 } },
  });

  if (format === 'jpeg') {
    await image.jpeg().toFile(file);
  } else if (format === 'webp') {
    await image.webp().toFile(file);
  } else {
    await image.png().toFile(file);
  }

  return file;
}

async function createOrientedJpeg(
  name: string,
  width: number,
  height: number,
  orientation: number,
): Promise<string> {
  const file = sourceFile(name);

  await sharp({ create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } } })
    .jpeg()
    .withMetadata({ orientation })
    .toFile(file);

  return file;
}

function imagensDir(): string {
  return join(vault, 'imagens');
}

async function metadataOf(relativePath: string): Promise<sharp.Metadata> {
  return sharp(join(vault, relativePath)).metadata();
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'consumed-vault-images-'));
  vault = join(tempDir, 'cofre');
  sources = join(tempDir, 'origem');
  mkdirSync(vault);
  mkdirSync(sources);
});

afterEach(() => {
  try {
    chmodSync(imagensDir(), 0o755);
  } catch {
    // a pasta pode não existir no teste
  }
  rmSync(tempDir, { recursive: true, force: true });
});

describe('isProfileImageKind', () => {
  it('should accept banner and avatar when the kind is known', () => {
    expect(isProfileImageKind('banner')).toBe(true);
    expect(isProfileImageKind('avatar')).toBe(true);
  });

  it('should reject unknown values when the kind is invalid', () => {
    expect(isProfileImageKind('cover')).toBe(false);
    expect(isProfileImageKind(null)).toBe(false);
    expect(isProfileImageKind(undefined)).toBe(false);
  });
});

describe('validateImageSource', () => {
  it('should return the normalized extension when the source is a supported file', () => {
    const source = createSource('FOTO.PNG');

    expect(validateImageSource(source)).toBe('.png');
  });

  it('should accept a file with exactly the maximum size', () => {
    const source = createSource('limite.jpg', '');
    truncateSync(source, MAX_IMAGE_BYTES);

    expect(validateImageSource(source)).toBe('.jpg');
  });

  it('should reject an unsupported extension when the source is a bitmap', () => {
    const source = createSource('capa.bmp');

    expect(() => validateImageSource(source)).toThrow(VaultImageError);
    expect(() => validateImageSource(source)).toThrow(
      'Formato de imagem não suportado. Use PNG, JPG/JPEG, WEBP ou GIF.',
    );
  });

  it('should reject a file above the maximum size when it is too large', () => {
    const source = createSource('grande.webp', '');
    truncateSync(source, MAX_IMAGE_BYTES + 1);

    expect(() => validateImageSource(source)).toThrow(VaultImageError);
    expect(() => validateImageSource(source)).toThrow(/no máximo 10 MB/);
  });

  it('should reject a missing file when it cannot be read', () => {
    expect(() => validateImageSource(sourceFile('ausente.png'))).toThrow(
      'Não foi possível ler a imagem selecionada.',
    );
  });

  it('should reject a directory when the source is not a regular file', () => {
    const directory = join(sources, 'pasta.png');
    mkdirSync(directory);

    expect(() => validateImageSource(directory)).toThrow(
      'Não foi possível ler a imagem selecionada.',
    );
  });
});

describe('importVaultImage', () => {
  it('should store a cover as webp inside the cover box when the source is a large png', async () => {
    const source = await createImage('capa.png', 3000, 2000);

    const relativePath = await importVaultImage(vault, source, 'cover');

    expect(relativePath).toMatch(/^imagens\/[0-9a-f-]{36}\.webp$/);

    const metadata = await metadataOf(relativePath);
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBeLessThanOrEqual(700);
    expect(metadata.height).toBeLessThanOrEqual(1036);
    expect(Math.abs(metadata.width! - 700)).toBeLessThanOrEqual(1);
    expect(Math.abs(metadata.height! - (2000 * 700) / 3000)).toBeLessThanOrEqual(1);

    const header = readFileSync(join(vault, relativePath));
    expect(header.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(header.subarray(8, 12).toString('ascii')).toBe('WEBP');
  });

  it('should fit a banner inside 2280×500 when the source is wider', async () => {
    const source = await createImage('banner.png', 4000, 1000);

    const relativePath = await importVaultImage(vault, source, 'banner');

    const metadata = await metadataOf(relativePath);
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBeLessThanOrEqual(2280);
    expect(metadata.height).toBeLessThanOrEqual(500);
    expect(Math.abs(metadata.width! - 2000)).toBeLessThanOrEqual(1);
    expect(Math.abs(metadata.height! - 500)).toBeLessThanOrEqual(1);
  });

  it('should resize an avatar to 240×240 when the source is square and larger', async () => {
    const source = await createImage('avatar.png', 800, 800);

    const relativePath = await importVaultImage(vault, source, 'avatar');

    const metadata = await metadataOf(relativePath);
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBeLessThanOrEqual(240);
    expect(metadata.height).toBeLessThanOrEqual(240);
    expect(Math.abs(metadata.width! - 240)).toBeLessThanOrEqual(1);
    expect(Math.abs(metadata.height! - 240)).toBeLessThanOrEqual(1);
  });

  it('should keep the original dimensions when the image is smaller than the box', async () => {
    const source = await createImage('pequena.png', 100, 100);

    const relativePath = await importVaultImage(vault, source, 'cover');

    const metadata = await metadataOf(relativePath);
    expect(metadata.width).toBe(100);
    expect(metadata.height).toBe(100);
  });

  it('should keep the square proportion when the cover does not match the box', async () => {
    const source = await createImage('quadrada.png', 1000, 1000);

    const relativePath = await importVaultImage(vault, source, 'cover');

    const metadata = await metadataOf(relativePath);
    expect(metadata.width).toBeLessThanOrEqual(700);
    expect(metadata.height).toBeLessThanOrEqual(1036);
    expect(Math.abs(metadata.width! - 700)).toBeLessThanOrEqual(1);
    expect(Math.abs(metadata.height! - 700)).toBeLessThanOrEqual(1);
  });

  it('should apply the exif orientation and drop metadata when the source is rotated', async () => {
    const source = await createOrientedJpeg('rotacionada.jpg', 400, 200, 6);

    const relativePath = await importVaultImage(vault, source, 'cover');

    const metadata = await metadataOf(relativePath);
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(200);
    expect(metadata.height).toBe(400);
    expect(metadata.exif).toBeUndefined();
  });

  it('should store only the first frame when the source is an animated gif', async () => {
    const source = createSource('animada.gif', Buffer.from(ANIMATED_GIF_BASE64, 'base64'));

    const relativePath = await importVaultImage(vault, source, 'avatar');

    const metadata = await metadataOf(relativePath);
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(20);
    expect(metadata.height).toBe(10);
    expect(metadata.pages ?? 1).toBe(1);
  });

  it('should store nothing when the png bytes are invalid', async () => {
    const source = createSource('corrompida.png', 'isto não é uma imagem');

    await expect(importVaultImage(vault, source, 'cover')).rejects.toThrow(VaultImageError);
    await expect(importVaultImage(vault, source, 'cover')).rejects.toThrow(
      'Não foi possível processar a imagem.',
    );
    expect(existsSync(imagensDir())).toBe(false);
  });

  it('should reject a png extension when the content is a webp image', async () => {
    const source = await createImage('disfarcada.png', 100, 100, 'webp');

    await expect(importVaultImage(vault, source, 'avatar')).rejects.toThrow(VaultImageError);
    await expect(importVaultImage(vault, source, 'avatar')).rejects.toThrow(
      'Formato de imagem não suportado. Use PNG, JPG/JPEG, WEBP ou GIF.',
    );
    expect(existsSync(imagensDir())).toBe(false);
  });

  it.skipIf(process.getuid?.() === 0)(
    'should store nothing when the image folder denies writing',
    async () => {
      const source = await createImage('valida.png', 100, 100);
      mkdirSync(imagensDir());
      chmodSync(imagensDir(), 0o555);

      try {
        await expect(importVaultImage(vault, source, 'cover')).rejects.toThrow(VaultImageError);
        await expect(importVaultImage(vault, source, 'cover')).rejects.toThrow(
          'Não foi possível processar a imagem.',
        );
        expect(readdirSync(imagensDir())).toEqual([]);
      } finally {
        chmodSync(imagensDir(), 0o755);
      }
    },
  );

  it('should write nothing when the format is not supported', async () => {
    const source = createSource('capa.tiff');

    await expect(importVaultImage(vault, source, 'cover')).rejects.toThrow(VaultImageError);
    expect(existsSync(imagensDir())).toBe(false);
  });

  it('should write nothing when the image is above the maximum size', async () => {
    const source = createSource('grande.gif', '');
    truncateSync(source, MAX_IMAGE_BYTES + 1);

    await expect(importVaultImage(vault, source, 'avatar')).rejects.toThrow(/no máximo 10 MB/);
    expect(existsSync(imagensDir())).toBe(false);
  });
});

describe('removeVaultImage', () => {
  it('should delete a file inside imagens when the path is relative to the vault', async () => {
    const stored = await createImage('banner.png', 100, 100);

    const relativePath = await importVaultImage(vault, stored, 'banner');
    removeVaultImage(vault, relativePath);

    expect(existsSync(join(vault, relativePath))).toBe(false);
  });

  it('should keep a file outside imagens when the path escapes the image folder', () => {
    const outside = join(vault, 'fora.png');
    writeFileSync(outside, 'conteudo');

    removeVaultImage(vault, 'fora.png');

    expect(existsSync(outside)).toBe(true);
  });

  it('should ignore null and undefined paths when no image is stored', () => {
    expect(() => removeVaultImage(vault, null)).not.toThrow();
    expect(() => removeVaultImage(vault, undefined)).not.toThrow();
  });

  it('should not throw when the image file is already gone', () => {
    mkdirSync(imagensDir());

    expect(() => removeVaultImage(vault, 'imagens/inexistente.webp')).not.toThrow();
  });

  it('should throw a VaultImageError when the image folder denies deletion', () => {
    const stored = join(imagensDir(), 'banner.webp');

    mkdirSync(imagensDir());
    writeFileSync(stored, 'conteudo');
    chmodSync(imagensDir(), 0o555);

    try {
      expect(() => removeVaultImage(vault, 'imagens/banner.webp')).toThrow(VaultImageError);
      expect(() => removeVaultImage(vault, 'imagens/banner.webp')).toThrow(
        'Não foi possível remover a imagem.',
      );
    } finally {
      chmodSync(imagensDir(), 0o755);
    }

    expect(existsSync(stored)).toBe(true);
  });

  it('should refuse a symlink that points outside imagens without touching the target', () => {
    const outsideDir = join(tempDir, 'fora');
    const target = join(outsideDir, 'alvo.png');
    const link = join(imagensDir(), 'link.png');

    mkdirSync(outsideDir);
    writeFileSync(target, 'conteudo');
    mkdirSync(imagensDir());
    symlinkSync(target, link);

    removeVaultImage(vault, 'imagens/link.png');

    expect(readFileSync(target, 'utf-8')).toBe('conteudo');
    expect(existsSync(link)).toBe(true);
  });
});
