import { test, expect, _electron as electron } from '@playwright/test';
import type { ElectronApplication, Locator } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repoRoot = resolve(__dirname, '..');
const rendererDir = join(repoRoot, 'apps/web/dist/web/browser');
const appVersion = (
  JSON.parse(readFileSync(join(repoRoot, 'apps/desktop/package.json'), 'utf-8')) as {
    version: string;
  }
).version;

const apps: ElectronApplication[] = [];
const tempDirs: string[] = [];

const englishWords = ['HOME', 'FILMS', 'BOOKS', 'STATISTICS', 'LAST 5', 'Search'];

async function expectNoEnglishText(locator: Locator): Promise<void> {
  for (const word of englishWords) {
    await expect(locator).not.toContainText(word);
  }
}

async function resize(app: ElectronApplication, width: number, height: number): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, size) => {
      const window = BrowserWindow.getAllWindows()[0];

      if (window !== undefined) {
        window.setContentSize(size.width, size.height);
      }
    },
    { width, height },
  );
  await new Promise((resolve) => setTimeout(resolve, 250));
}

/**
 * O gerenciador de janelas pode "tilear" a janela recém-aberta e ignorar o
 * redimensionamento. Alternar o fullscreen uma vez devolve o controle ao app.
 */
async function normalizeWindow(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];

    if (window !== undefined) {
      window.setFullScreen(true);
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 500));
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];

    if (window !== undefined) {
      window.setFullScreen(false);
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 500));
}

function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function launch(
  options: { vault?: string; storedVault?: string; storedVersion?: string } = {},
): Promise<ElectronApplication> {
  const userData = tempDir('consumed-userdata-');

  if (options.storedVault !== undefined) {
    writeFileSync(
      join(userData, 'vault.json'),
      JSON.stringify({ path: options.storedVault }),
      'utf-8',
    );
  }

  if (options.vault !== undefined && options.storedVersion !== undefined) {
    writeFileSync(
      join(options.vault, '.consumed-meta.json'),
      JSON.stringify({ last_app_version: options.storedVersion }),
      'utf-8',
    );
  }

  const app = await electron.launch({
    args: ['apps/desktop', '--no-sandbox', `--user-data-dir=${userData}`],
    cwd: repoRoot,
    env: {
      ...process.env,
      CONSUMED_RENDERER_DIR: rendererDir,
      CONSUMED_VAULT_DIR: options.vault ?? '',
    },
  });

  apps.push(app);
  return app;
}

test.afterEach(async () => {
  for (const app of apps.splice(0)) {
    await app.close();
  }

  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('primeira execução pede a pasta do cofre', async () => {
  const app = await launch();
  const window = await app.firstWindow();

  await expect(window.getByRole('button', { name: 'Escolher pasta do cofre' })).toBeVisible();
  await expect(window.getByRole('heading', { name: 'Bem-vindo ao Consumed' })).toBeVisible();
  await expectNoEnglishText(window.locator('body'));
});

test('cofre salvo apagado pede uma nova pasta sem recriar a antiga', async () => {
  const deleted = join(tempDir('consumed-gone-'), 'cofre-apagado');
  const app = await launch({ storedVault: deleted });
  const window = await app.firstWindow();

  await expect(window.getByRole('button', { name: 'Escolher pasta do cofre' })).toBeVisible();
  await expect(window.getByRole('alert')).toContainText('não existe mais');
  expect(existsSync(deleted)).toBe(false);
});

test('avisa quando o cofre foi usado por uma versão anterior', async () => {
  const vault = tempDir('consumed-vault-');
  const app = await launch({ vault, storedVersion: '0.0.0' });
  const window = await app.firstWindow();
  const notice = window.locator('.version-notice');

  await expect(notice).toBeVisible();
  await expect(notice).toContainText('0.0.0');
  await expect(notice).toContainText(appVersion);

  await window.getByRole('button', { name: 'Entendi' }).click();
  await expect(notice).toHaveCount(0);
});

test('cadastra um livro com ano a.C. e exibe o sufixo no card e no detalhe', async () => {
  const vault = tempDir('consumed-vault-');
  const app = await launch({ vault });
  const window = await app.firstWindow();

  await window.getByRole('button', { name: '+ Adicionar' }).click();

  const dialog = window.getByRole('dialog');
  await dialog.getByLabel('Tipo').selectOption('livro');
  await dialog.getByLabel('Título').fill('A República');
  await dialog.getByLabel('Ano').fill('-380');

  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await expect(window.locator('app-item-card').filter({ hasText: '380 a.C.' })).toBeVisible();

  await window.locator('app-item-card').filter({ hasText: 'A República' }).click();

  await expect(window.getByText('380 a.C.')).toBeVisible();
});

test('cadastra, abre, edita e exclui um livro pelo aplicativo', async () => {
  const vault = tempDir('consumed-vault-');
  const app = await launch({ vault });
  const window = await app.firstWindow();

  await expect(window.getByText('ÚLTIMOS 5 LIVROS LIDOS')).toBeVisible();
  await expect(window.getByText('Nenhum livro registrado ainda.')).toBeVisible();

  await window.getByRole('button', { name: '+ Adicionar' }).click();

  const dialog = window.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Tipo').selectOption('livro');
  await dialog.getByLabel('Título').fill('A Ilha Misteriosa');
  await dialog.getByLabel('Estado').selectOption('lido');
  await dialog.getByLabel('Início da leitura').fill('2026-04-20');
  await dialog.getByLabel('Fim da leitura').fill('2026-05-01');

  const author = dialog.getByLabel('Autor');
  await author.fill('Júlio Verne');
  await author.press('Enter');

  await dialog.getByLabel('Editora').fill('Principis');
  await dialog.getByLabel('Páginas').fill('303');
  await dialog.getByLabel('Nota').selectOption('9');

  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await expect(window.locator('.shelf').filter({ hasText: 'A Ilha Misteriosa' })).toBeVisible();

  await window.locator('app-item-card').filter({ hasText: 'A Ilha Misteriosa' }).click();

  await expect(window.getByRole('heading', { name: 'A Ilha Misteriosa' })).toBeVisible();
  await expect(window.getByText('Júlio Verne')).toBeVisible();
  await expect(window.getByText('Início da leitura:')).toBeVisible();
  await expect(window.getByText('Fim da leitura:')).toBeVisible();
  await expect(window.getByText('01/05/2026')).toBeVisible();
  await expect(window.getByText('Lido em:')).toHaveCount(0);

  await window.getByRole('button', { name: 'Editar' }).click();
  const editDialog = window.getByRole('dialog');
  await editDialog.getByLabel('Título').fill('A Ilha Misteriosa (edição)');
  await editDialog.getByRole('button', { name: 'Salvar' }).click();

  await expect(window.getByRole('heading', { name: 'A Ilha Misteriosa (edição)' })).toBeVisible();

  await window.getByRole('button', { name: 'Excluir' }).click();
  await window.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();

  await expect(window.getByText('Nenhum item encontrado.')).toBeVisible();
  await expect(window.getByText('A Ilha Misteriosa (edição)')).toHaveCount(0);
});

test('exibe a navegação e as telas em pt-BR', async () => {
  const vault = tempDir('consumed-vault-');
  const app = await launch({ vault });
  const window = await app.firstWindow();

  const navbar = window.locator('nav.navbar');
  await expect(navbar).toContainText('INÍCIO');
  await expect(navbar).toContainText('FILMES');
  await expect(navbar).toContainText('LIVROS');
  await expect(navbar).toContainText('ESTATÍSTICAS');

  await expect(window.getByRole('button', { name: 'Alterar imagem do banner' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Alterar foto de perfil' })).toBeVisible();
  await expectNoEnglishText(window.locator('body'));

  await window.getByRole('button', { name: '+ Adicionar' }).click();
  const createDialog = window.getByRole('dialog');
  await expect(createDialog).toBeVisible();
  await expectNoEnglishText(createDialog);
  await createDialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(createDialog).toBeHidden();

  await window.getByRole('button', { name: '+ Adicionar' }).click();
  const itemDialog = window.getByRole('dialog');
  await itemDialog.getByLabel('Tipo').selectOption('livro');
  await itemDialog.getByLabel('Título').fill('Teste pt-BR');
  await itemDialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(itemDialog).toBeHidden();

  await window.locator('app-item-card').filter({ hasText: 'Teste pt-BR' }).click();
  await expect(window.getByRole('heading', { name: 'Teste pt-BR' })).toBeVisible();
  await expectNoEnglishText(window.locator('body'));
  await expect(window.getByRole('button', { name: 'Voltar' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Editar' })).toBeVisible();
  await expect(window.getByRole('button', { name: 'Excluir' })).toBeVisible();

  await window.getByRole('button', { name: 'Excluir' }).click();
  const confirmDialog = window.getByRole('dialog');
  await expect(confirmDialog).toBeVisible();
  await expectNoEnglishText(confirmDialog);
  await confirmDialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(confirmDialog).toBeHidden();

  async function checkScreen(linkName: string, heading: string): Promise<void> {
    await window.getByRole('link', { name: linkName }).click();
    await expect(window.getByRole('heading', { name: heading })).toBeVisible();
    await expectNoEnglishText(window.locator('body'));
  }

  await checkScreen('FILMES', 'FILMES');
  await checkScreen('LIVROS', 'LIVROS');
  await checkScreen('ESTATÍSTICAS', 'ESTATÍSTICAS');
});

test('posiciona o cabeçalho e a foto de perfil sem sobrepor a navegação', async () => {
  const vault = tempDir('consumed-vault-');
  const app = await launch({ vault });
  const window = await app.firstWindow();

  await expect(window.locator('nav.navbar')).toBeVisible();
  await normalizeWindow(app);
  await resize(app, 1440, 900);

  const topbar = await window.locator('.topbar').boundingBox();
  const banner = await window.locator('.profile-banner').boundingBox();
  const navbar = await window.locator('nav.navbar').boundingBox();
  const avatar = await window.locator('.avatar-slot').boundingBox();
  const links = window.locator('nav.navbar a');
  const firstLink = await links.nth(0).boundingBox();
  const secondLink = await links.nth(1).boundingBox();
  const thirdLink = await links.nth(2).boundingBox();
  const fourthLink = await links.nth(3).boundingBox();

  if (
    topbar === null ||
    banner === null ||
    navbar === null ||
    avatar === null ||
    firstLink === null ||
    secondLink === null ||
    thirdLink === null ||
    fourthLink === null
  ) {
    throw new Error('Elementos do cabeçalho não encontrados.');
  }

  expect(topbar.height).toBeCloseTo(72, 0);
  expect(banner.height).toBeCloseTo(250, 0);
  expect(navbar.height).toBeCloseTo(64, 0);
  expect(banner.y + banner.height).toBeCloseTo(navbar.y, 0);
  expect(avatar.width).toBeCloseTo(150, 0);
  expect(avatar.height).toBeCloseTo(150, 0);
  expect(avatar.x).toBeCloseTo(banner.x + 72, 0);
  expect(avatar.y + avatar.height).toBeCloseTo(navbar.y + navbar.height - 8, 0);
  expect(firstLink.x).toBeCloseTo(avatar.x + avatar.width + 32, 0);
  expect(secondLink.x - (firstLink.x + firstLink.width)).toBeCloseTo(64, 0);
  expect(thirdLink.x - (secondLink.x + secondLink.width)).toBeCloseTo(64, 0);
  expect(fourthLink.x - (thirdLink.x + thirdLink.width)).toBeCloseTo(64, 0);

  for (const link of await links.all()) {
    await expect(link).toBeVisible();
  }

  const hitTargets = await window.evaluate(() => {
    const centerOf = (selector: string): Element | null => {
      const element = document.querySelector(selector);

      if (element === null) {
        return null;
      }

      const box = element.getBoundingClientRect();

      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    };

    const avatarHit = centerOf('.avatar-slot');
    const linkHit = centerOf('nav.navbar a');

    return {
      avatarOnTop: avatarHit !== null && avatarHit.closest('.avatar-slot') !== null,
      firstLinkOnTop: linkHit !== null && linkHit.closest('nav.navbar a') !== null,
    };
  });

  expect(hitTargets.avatarOnTop).toBe(true);
  expect(hitTargets.firstLinkOnTop).toBe(true);

  await resize(app, 1024, 900);

  const smallAvatar = await window.locator('.avatar-slot').boundingBox();
  const smallFirst = await links.nth(0).boundingBox();
  const smallSecond = await links.nth(1).boundingBox();
  const font = await links.nth(0).evaluate((element) => getComputedStyle(element).fontSize);
  const overflow = await window.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(smallAvatar?.width).toBeCloseTo(120, 0);
  expect(smallAvatar?.height).toBeCloseTo(120, 0);

  if (smallFirst === null || smallSecond === null) {
    throw new Error('Links do cabeçalho não encontrados em 1024px.');
  }

  expect(smallSecond.x - (smallFirst.x + smallFirst.width)).toBeCloseTo(24, 0);
  expect(font).toBe('20px');
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

  await resize(app, 768, 900);

  const overflowSmall = await window.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(overflowSmall.scrollWidth).toBeLessThanOrEqual(overflowSmall.clientWidth);

  await window.getByRole('link', { name: 'FILMES' }).click();
  await expect(window.getByRole('heading', { name: 'FILMES' })).toBeVisible();
  await window.getByRole('link', { name: 'LIVROS' }).click();
  await expect(window.getByRole('heading', { name: 'LIVROS' })).toBeVisible();
});
