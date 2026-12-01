import './style.css';
import { GameApplication } from '@/app/GameApplication';
import { GameSession } from '@/app/GameSession';
import { formatDataValidationErrors, loadGameData } from '@/core/data';
import { DEFAULT_RAW_GAME_DATA } from '@/data/raw-sources';
import { BrowserLoop } from '@/platform/browser/BrowserLoop';
import { BrowserViewport } from '@/platform/browser/BrowserViewport';

function renderOverlayBanner(
  container: HTMLElement,
  title: string,
  details: string,
  isFatal: boolean,
): void {
  const banner = document.createElement('div');
  banner.style.padding = '16px';
  banner.style.margin = '16px';
  banner.style.borderRadius = '8px';
  banner.style.fontFamily = 'monospace';
  banner.style.fontSize = '12px';
  banner.style.whiteSpace = 'pre-wrap';
  banner.style.maxHeight = 'calc(100% - 32px)';
  banner.style.overflow = 'auto';
  banner.style.background = isFatal ? 'rgba(120, 20, 20, 0.94)' : 'rgba(120, 80, 10, 0.9)';
  banner.style.border = isFatal ? '1px solid #ff6b6b' : '1px solid #ffd166';
  banner.style.color = '#ffffff';
  banner.textContent = `${title}\n\n${details}`;
  container.replaceChildren(banner);
}

function bootstrap(): GameApplication | null {
  const viewport = BrowserViewport.fromDocument(document);

  let dataResult;
  try {
    dataResult = loadGameData({
      sources: DEFAULT_RAW_GAME_DATA,
      isDev: import.meta.env.DEV,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    renderOverlayBanner(
      viewport.overlay.menu,
      'FATAL: Game Data Validation Error',
      message,
      true,
    );
    return null;
  }

  if (dataResult.usedFallback) {
    const formatted = formatDataValidationErrors(dataResult.errors);
    console.error(formatted);
    renderOverlayBanner(
      viewport.overlay.menu,
      'DEV FALLBACK: Invalid Game Data Detected',
      formatted,
      false,
    );
  }

  const app = new GameApplication(() => {
    const loop = new BrowserLoop();

    return new GameSession({
      loop,
      onTick: () => {
        viewport.clearFrame();
      },
    });
  });

  app.startSession();
  return app;
}

const application = bootstrap();

const handleBeforeUnload = (): void => {
  application?.dispose();
};

window.addEventListener('beforeunload', handleBeforeUnload, { once: true });

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('beforeunload', handleBeforeUnload);
    application?.dispose();
  });
}
