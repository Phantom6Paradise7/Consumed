import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ComponentFixture } from '@angular/core/testing';
import { vi } from 'vitest';
import type { Item, ProfileImageKind, Result } from './core/bridge';
import { CONSUMED_BRIDGE, type ConsumedBridge } from './core/bridge';
import { App } from './app';

function failure<T>(message: string): Promise<Result<T>> {
  return Promise.resolve({
    ok: false,
    errors: [{ field: 'ipc', message }],
  });
}

function createBridge(
  overrides: Partial<ConsumedBridge['vault']> = {},
  profile: Partial<ConsumedBridge['profile']> = {},
): ConsumedBridge {
  return {
    vault: {
      current: async () => ({ ok: true, value: null }),
      choose: async () => ({ ok: true, value: null }),
      ...overrides,
    },
    items: {
      list: async () => ({ ok: true, value: [] }),
      get: async () => ({ ok: true, value: null }),
      create: async () => failure<Item>('não usado'),
      update: async () => failure<Item>('não usado'),
      delete: async () => failure<{ id: string }>('não usado'),
      importImage: async () => ({ ok: true, value: null }),
      suggestions: async () => ({
        ok: true,
        value: {
          authors: [],
          publishers: [],
          directors: [],
          screenplayBy: [],
          producedBy: [],
          distributedBy: [],
          languages: [],
        },
      }),
    },
    profile: {
      get: async () => ({ ok: true, value: { banner: null, avatar: null } }),
      importImage: async () => ({ ok: true, value: null }),
      remove: async (kind: ProfileImageKind) => ({ ok: true, value: { kind } }),
      ...profile,
    },
  };
}

async function drainMicrotasks(): Promise<void> {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
}

async function settle(fixture: ComponentFixture<App>): Promise<void> {
  await fixture.whenStable();
  await drainMicrotasks();
  await fixture.whenStable();
}

async function setup(bridge: ConsumedBridge): Promise<ComponentFixture<App>> {
  await TestBed.configureTestingModule({
    imports: [App],
    providers: [provideRouter([]), { provide: CONSUMED_BRIDGE, useValue: bridge }],
  }).compileComponents();

  const fixture = TestBed.createComponent(App);
  await settle(fixture);

  return fixture;
}

function host(fixture: ComponentFixture<App>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

function navigationLabels(fixture: ComponentFixture<App>): string[] {
  const links = Array.from(host(fixture).querySelectorAll<HTMLAnchorElement>('nav.navbar a'));

  return links.map((link) => link.textContent?.trim() ?? '');
}

describe('App', () => {
  it('should render the welcome screen when no vault is configured', async () => {
    const fixture = await setup(createBridge());

    expect(host(fixture).querySelector('app-welcome')).not.toBeNull();
    expect(host(fixture).querySelector('nav.navbar')).toBeNull();
  });

  it('should render the navigation when a vault path is returned', async () => {
    const fixture = await setup(
      createBridge({
        current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }),
      }),
    );

    expect(navigationLabels(fixture)).toEqual(['INÍCIO', 'FILMES', 'LIVROS', 'ESTATÍSTICAS']);
    expect(host(fixture).querySelector('app-welcome')).toBeNull();
  });

  it('should render the avatar outside the banner so it can overlap banner and navbar', async () => {
    const fixture = await setup(
      createBridge({
        current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }),
      }),
    );
    const profile = host(fixture).querySelector('.profile');
    const banner = host(fixture).querySelector('.profile-banner');
    const avatar = host(fixture).querySelector('.avatar-slot');

    expect(profile).not.toBeNull();
    expect(avatar).not.toBeNull();
    expect(avatar?.parentElement).toBe(profile);
    expect(banner?.querySelector('.avatar-slot')).toBeNull();
  });

  it('should show and dismiss an upgrade notice for the vault version', async () => {
    const fixture = await setup(
      createBridge({
        current: async () => ({
          ok: true,
          value: {
            path: '/tmp/cofre',
            appVersion: '0.1.0',
            previousAppVersion: '0.0.9',
            versionChange: 'upgrade',
          },
        }),
      }),
    );
    const notice = host(fixture).querySelector('.version-notice');

    expect(notice?.textContent).toContain('0.0.9');
    expect(notice?.textContent).toContain('0.1.0');

    notice?.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    expect(host(fixture).querySelector('.version-notice')).toBeNull();
  });

  it('should warn when the vault was used by a newer version', async () => {
    const fixture = await setup(
      createBridge({
        current: async () => ({
          ok: true,
          value: {
            path: '/tmp/cofre',
            appVersion: '0.1.0',
            previousAppVersion: '0.2.0',
            versionChange: 'downgrade',
          },
        }),
      }),
    );
    const notice = host(fixture).querySelector('.version-notice');

    expect(notice?.textContent).toContain('versão mais nova');
    expect(notice?.textContent).toContain('0.2.0');
  });

  it('should not show a version notice when the version did not change', async () => {
    const fixture = await setup(
      createBridge({
        current: async () => ({
          ok: true,
          value: {
            path: '/tmp/cofre',
            appVersion: '0.1.0',
            previousAppVersion: '0.1.0',
            versionChange: null,
          },
        }),
      }),
    );

    expect(host(fixture).querySelector('.version-notice')).toBeNull();
  });

  it('should switch to the navigation when choosing a vault succeeds', async () => {
    const fixture = await setup(
      createBridge({
        choose: async () => ({ ok: true, value: { path: '/tmp/cofre' } }),
      }),
    );

    const button = host(fixture).querySelector<HTMLButtonElement>('button');

    expect(button).not.toBeNull();
    button?.click();
    await fixture.whenStable();

    expect(navigationLabels(fixture)).toEqual(['INÍCIO', 'FILMES', 'LIVROS', 'ESTATÍSTICAS']);
    expect(host(fixture).querySelector('app-welcome')).toBeNull();
  });

  it('should show the error and stay on welcome when choosing a vault fails', async () => {
    const fixture = await setup(
      createBridge({
        choose: () => failure('Não foi possível abrir a pasta.'),
      }),
    );

    const button = host(fixture).querySelector<HTMLButtonElement>('button');

    expect(button).not.toBeNull();
    button?.click();
    await fixture.whenStable();

    expect(host(fixture).querySelector('app-welcome')).not.toBeNull();
    expect(host(fixture).textContent).toContain('Não foi possível abrir a pasta.');
  });

  it('should load the banner and avatar as media urls', async () => {
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        {
          get: async () => ({
            ok: true,
            value: { banner: 'imagens/banner.png', avatar: 'imagens/avatar.png' },
          }),
        },
      ),
    );

    expect(host(fixture).querySelector('button.banner-target img')?.getAttribute('src')).toBe(
      'media://vault/banner.png',
    );
    expect(host(fixture).querySelector('button.avatar-target img')?.getAttribute('src')).toBe(
      'media://vault/avatar.png',
    );
  });

  it('should not render remove buttons without images', async () => {
    const fixture = await setup(
      createBridge({ current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) }),
    );

    expect(host(fixture).querySelector('.remove-banner')).toBeNull();
    expect(host(fixture).querySelector('.remove-avatar')).toBeNull();
  });

  it('should import a new banner when the banner is clicked', async () => {
    const importImage = vi.fn(async (_kind: ProfileImageKind) => ({
      ok: true as const,
      value: { path: 'imagens/novo-banner.png' },
    }));
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        { importImage },
      ),
    );

    host(fixture).querySelector<HTMLButtonElement>('button.banner-target')?.click();
    await settle(fixture);

    expect(importImage).toHaveBeenCalledWith('banner');
    expect(host(fixture).querySelector('button.banner-target img')?.getAttribute('src')).toBe(
      'media://vault/novo-banner.png',
    );
  });

  it('should import a new avatar when the avatar is clicked', async () => {
    const importImage = vi.fn(async (_kind: ProfileImageKind) => ({
      ok: true as const,
      value: { path: 'imagens/nova-foto.png' },
    }));
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        { importImage },
      ),
    );

    host(fixture).querySelector<HTMLButtonElement>('button.avatar-target')?.click();
    await settle(fixture);

    expect(importImage).toHaveBeenCalledWith('avatar');
    expect(host(fixture).querySelector('button.avatar-target img')?.getAttribute('src')).toBe(
      'media://vault/nova-foto.png',
    );
  });

  it('should remove the banner and clear it', async () => {
    const remove = vi.fn(async (kind: ProfileImageKind) => ({
      ok: true as const,
      value: { kind },
    }));
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        {
          get: async () => ({
            ok: true,
            value: { banner: 'imagens/banner.png', avatar: null },
          }),
          remove,
        },
      ),
    );

    const button = host(fixture).querySelector<HTMLButtonElement>('button.remove-banner');

    expect(button).not.toBeNull();
    button?.click();
    await settle(fixture);

    expect(remove).toHaveBeenCalledWith('banner');
    expect(host(fixture).querySelector('button.banner-target img')).toBeNull();
    expect(host(fixture).querySelector('button.remove-banner')).toBeNull();
  });

  it('should remove the avatar and clear it', async () => {
    const remove = vi.fn(async (kind: ProfileImageKind) => ({
      ok: true as const,
      value: { kind },
    }));
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        {
          get: async () => ({
            ok: true,
            value: { banner: null, avatar: 'imagens/avatar.png' },
          }),
          remove,
        },
      ),
    );

    const button = host(fixture).querySelector<HTMLButtonElement>('button.remove-avatar');

    expect(button).not.toBeNull();
    button?.click();
    await settle(fixture);

    expect(remove).toHaveBeenCalledWith('avatar');
    expect(host(fixture).querySelector('button.avatar-target img')).toBeNull();
    expect(host(fixture).querySelector('button.remove-avatar')).toBeNull();
  });

  it('should show the import error in Portuguese', async () => {
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        { importImage: () => failure('Formato de imagem não suportado.') },
      ),
    );

    host(fixture).querySelector<HTMLButtonElement>('button.banner-target')?.click();
    await settle(fixture);

    expect(host(fixture).querySelector('.profile-error')?.textContent).toContain(
      'Formato de imagem não suportado.',
    );
  });

  it('should show a profile error without breaking the navigation', async () => {
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        { get: () => failure('Falha ao carregar o perfil.') },
      ),
    );

    expect(navigationLabels(fixture)).toEqual(['INÍCIO', 'FILMES', 'LIVROS', 'ESTATÍSTICAS']);
    expect(host(fixture).querySelector('.profile-error')?.textContent).toContain(
      'Falha ao carregar o perfil.',
    );
  });

  it('should keep the current banner when the import is cancelled', async () => {
    const importImage = vi.fn(async () => ({ ok: true as const, value: null }));
    const fixture = await setup(
      createBridge(
        { current: async () => ({ ok: true, value: { path: '/tmp/cofre' } }) },
        {
          get: async () => ({
            ok: true,
            value: { banner: 'imagens/banner.png', avatar: null },
          }),
          importImage,
        },
      ),
    );

    host(fixture).querySelector<HTMLButtonElement>('button.banner-target')?.click();
    await settle(fixture);

    expect(importImage).toHaveBeenCalledWith('banner');
    expect(host(fixture).querySelector('button.banner-target img')?.getAttribute('src')).toBe(
      'media://vault/banner.png',
    );
  });
});
