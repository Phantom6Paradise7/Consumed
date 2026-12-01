import { randomUUID } from 'node:crypto';
import { mkdirSync, realpathSync, statSync, unlinkSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import sharp from 'sharp';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'] as const;

export type ImageKind = 'cover' | 'banner' | 'avatar';

export const IMAGE_BOXES: Record<ImageKind, { width: number; height: number }> = {
  cover: { width: 700, height: 1036 },
  banner: { width: 2280, height: 500 },
  avatar: { width: 240, height: 240 },
};

const FORMAT_BY_EXTENSION: Record<string, string> = {
  '.png': 'png',
  '.jpg': 'jpeg',
  '.jpeg': 'jpeg',
  '.webp': 'webp',
  '.gif': 'gif',
};

const MAX_INPUT_PIXELS = 40_000_000;

export type ProfileImageKind = 'banner' | 'avatar';

export function isProfileImageKind(value: unknown): value is ProfileImageKind {
  return value === 'banner' || value === 'avatar';
}

export class VaultImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultImageError';
  }
}

export function validateImageSource(source: string): string {
  let stats: Stats;

  try {
    stats = statSync(source);
  } catch {
    throw new VaultImageError('Não foi possível ler a imagem selecionada.');
  }

  if (!stats.isFile()) {
    throw new VaultImageError('Não foi possível ler a imagem selecionada.');
  }

  const extension = extname(source).toLowerCase();
  const allowed = (IMAGE_EXTENSIONS as readonly string[]).includes(extension);

  if (!allowed) {
    throw new VaultImageError('Formato de imagem não suportado. Use PNG, JPG/JPEG, WEBP ou GIF.');
  }

  if (stats.size > MAX_IMAGE_BYTES) {
    throw new VaultImageError('A imagem deve ter no máximo 10 MB.');
  }

  return extension;
}

function discardPartialFile(target: string): void {
  try {
    unlinkSync(target);
  } catch {
    // melhor esforço: o arquivo pode nem ter sido criado
  }
}

export async function importVaultImage(
  vault: string,
  source: string,
  kind: ImageKind,
): Promise<string> {
  const extension = validateImageSource(source);
  const box = IMAGE_BOXES[kind];
  const image = sharp(source, { limitInputPixels: MAX_INPUT_PIXELS });

  let format: string | undefined;

  try {
    ({ format } = await image.metadata());
  } catch {
    throw new VaultImageError('Não foi possível processar a imagem.');
  }

  // O conteúdo precisa ser um dos formatos aceitos e coincidir com a extensão:
  // um .png que na verdade é SVG/AVIF/WebP não pode entrar no cofre.
  if (format !== FORMAT_BY_EXTENSION[extension]) {
    throw new VaultImageError('Formato de imagem não suportado. Use PNG, JPG/JPEG, WEBP ou GIF.');
  }

  const imagensDir = join(vault, 'imagens');
  const fileName = `${randomUUID()}.webp`;
  const target = join(imagensDir, fileName);

  mkdirSync(imagensDir, { recursive: true });

  try {
    await image
      .rotate()
      .resize({ width: box.width, height: box.height, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(target);
  } catch {
    discardPartialFile(target);
    throw new VaultImageError('Não foi possível processar a imagem.');
  }

  return `imagens/${fileName}`;
}

function isNotFoundError(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}

export function removeVaultImage(vault: string, relativePath: string | null | undefined): void {
  if (relativePath === null || relativePath === undefined) {
    return;
  }

  const imagensDir = resolve(vault, 'imagens');
  const target = resolve(vault, relativePath);

  if (!target.startsWith(imagensDir + sep)) {
    return;
  }

  try {
    const realDir = realpathSync(imagensDir);
    const realTarget = realpathSync(target);

    if (!realTarget.startsWith(realDir + sep)) {
      return;
    }

    unlinkSync(target);
  } catch (error) {
    if (isNotFoundError(error)) {
      return;
    }

    throw new VaultImageError('Não foi possível remover a imagem.');
  }
}
