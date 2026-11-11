import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api } from './core/api';
import type { ProfileImageKind, VaultInfo } from './core/bridge';
import { mediaUrl } from './core/format';
import { Welcome } from './pages/welcome/welcome';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Welcome],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly api = inject(Api);

  protected readonly vault = signal<VaultInfo | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly versionNotice = signal<string | null>(null);
  protected readonly banner = signal<string | null>(null);
  protected readonly avatar = signal<string | null>(null);
  protected readonly profileError = signal<string | null>(null);
  protected readonly bannerUrl = computed(() => mediaUrl(this.banner() ?? undefined));
  protected readonly avatarUrl = computed(() => mediaUrl(this.avatar() ?? undefined));

  constructor() {
    void this.loadVault();
  }

  protected onChosen(vault: VaultInfo): void {
    this.error.set(null);
    this.applyVault(vault);
  }

  protected dismissVersionNotice(): void {
    this.versionNotice.set(null);
  }

  protected async chooseBanner(): Promise<void> {
    await this.chooseProfileImage('banner');
  }

  protected async chooseAvatar(): Promise<void> {
    await this.chooseProfileImage('avatar');
  }

  protected async removeBanner(): Promise<void> {
    await this.removeProfileImage('banner');
  }

  protected async removeAvatar(): Promise<void> {
    await this.removeProfileImage('avatar');
  }

  private async chooseProfileImage(kind: ProfileImageKind): Promise<void> {
    this.profileError.set(null);
    const result = await this.api.importProfileImage(kind);

    if (!result.ok) {
      this.profileError.set(
        result.errors[0]?.message ?? 'Não foi possível importar a imagem de perfil.',
      );
      return;
    }

    if (result.value === null) {
      return;
    }

    this.applyProfileImage(kind, result.value.path);
  }

  private async removeProfileImage(kind: ProfileImageKind): Promise<void> {
    this.profileError.set(null);
    const result = await this.api.removeProfileImage(kind);

    if (!result.ok) {
      this.profileError.set(
        result.errors[0]?.message ?? 'Não foi possível remover a imagem de perfil.',
      );
      return;
    }

    this.applyProfileImage(kind, null);
  }

  private applyProfileImage(kind: ProfileImageKind, path: string | null): void {
    if (kind === 'banner') {
      this.banner.set(path);
      return;
    }

    this.avatar.set(path);
  }

  private async loadProfile(): Promise<void> {
    this.profileError.set(null);
    const result = await this.api.profile();

    if (!result.ok) {
      this.profileError.set(
        result.errors[0]?.message ?? 'Não foi possível carregar as imagens de perfil.',
      );
      return;
    }

    this.banner.set(result.value.banner);
    this.avatar.set(result.value.avatar);
  }

  private applyVault(vault: VaultInfo | null): void {
    this.vault.set(vault);
    this.versionNotice.set(vault === null ? null : this.noticeFor(vault));

    if (vault !== null) {
      void this.loadProfile();
    }
  }

  private noticeFor(vault: VaultInfo): string | null {
    const current = vault.appVersion ?? '';
    const previous = vault.previousAppVersion ?? null;

    if (vault.versionChange === 'upgrade' && previous !== null) {
      return `Este cofre foi aberto pela última vez na versão ${previous}. Você está na versão ${current}. Recomendamos fazer backup antes de continuar.`;
    }

    if (vault.versionChange === 'downgrade' && previous !== null) {
      return `Este cofre foi usado por uma versão mais nova (${previous}). Atualize o aplicativo para evitar incompatibilidades.`;
    }

    return null;
  }

  private async loadVault(): Promise<void> {
    const result = await this.api.currentVault();
    this.loading.set(false);

    if (result.ok) {
      this.applyVault(result.value);
      return;
    }

    this.error.set(result.errors[0]?.message ?? 'Não foi possível ler a pasta do cofre.');
  }
}
