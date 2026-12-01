import './style.css';
import { GameApplication } from '@/app/GameApplication';
import { GameSession } from '@/app/GameSession';
import { formatDataValidationErrors, loadGameData } from '@/core/data';
import { CORE_ASSET_MANIFEST } from '@/data/asset-manifest';
import { DEFAULT_RAW_GAME_DATA } from '@/data/raw-sources';
import { AssetLoader, formatAssetLoadReport } from '@/engine/AssetLoader';
import { AssetRegistry } from '@/engine/AssetRegistry';
import { CanvasRenderer } from '@/engine/CanvasRenderer';
import { GameLoop } from '@/engine/GameLoop';
import { InputManager } from '@/engine/InputManager';
import { createDevViewportGridPass } from '@/engine/debug/DevViewportGridPass';
import { M2TestScene } from '@/engine/debug/M2TestScene';
import { createBrowserAssetAdapters } from '@/platform/browser/BrowserAssetLoaders';
import { BrowserInput } from '@/platform/browser/BrowserInput';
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

let disposedBeforeBoot = false;

async function bootstrap(): Promise<GameApplication | null> {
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

  const assetRegistry = new AssetRegistry();
  const assetLoader = new AssetLoader(createBrowserAssetAdapters());
  const assetReport = await assetLoader.loadManifest(CORE_ASSET_MANIFEST, {
    registry: assetRegistry,
    isDev: import.meta.env.DEV,
  });

  if (disposedBeforeBoot) {
    return null;
  }

  if (assetReport.failed.length > 0) {
    const formattedReport = formatAssetLoadReport(assetReport);
    console.warn(formattedReport);

    if (!assetReport.requiredReady) {
      renderOverlayBanner(
        viewport.overlay.menu,
        'FATAL: Required Assets Failed to Load',
        formattedReport,
        true,
      );
      return null;
    }
  }

  const renderer = new CanvasRenderer(viewport.ctx, {
    width: viewport.logicalWidth,
    height: viewport.logicalHeight,
    debugEnabled: import.meta.env.DEV,
  });

  if (import.meta.env.DEV) {
    renderer.registerPass(
      'debug',
      'dev-viewport-grid',
      createDevViewportGridPass(() => viewport.getLayout()),
    );
  }

  const app = new GameApplication(() => {
    const inputManager = new InputManager();
    const browserInput = new BrowserInput(inputManager, viewport);
    const testScene = new M2TestScene({
      assetRegistry,
      inputManager,
    });

    const unregisterWorldPass = renderer.registerPass('world', 'm2-test-scene', (renderCtx) => {
      testScene.renderWorld(renderCtx);
    });

    let isDevModalOpen = false;
    const syncDevModal = (open: boolean): void => {
      isDevModalOpen = open;
      if (open) {
        inputManager.setContext('modal');
        gameLoop.pause();
        renderOverlayBanner(
          viewport.overlay.modal,
          'DEV MODAL (M2 Acceptance Check)',
          'Gameplay input is locked while this modal is open.\nPress I, B, X, or Esc to close.',
          false,
        );
      } else {
        viewport.overlay.modal.replaceChildren();
        inputManager.setContext('gameplay');
        gameLoop.resume();
      }
    };

    const gameLoop = new GameLoop({
      callbacks: {
        onUnscaledUpdate: () => {
          if (
            inputManager.consumeAction('inventory') ||
            inputManager.consumeAction('pause') ||
            inputManager.consumeAction('back')
          ) {
            syncDevModal(!isDevModalOpen);
          }

          if (gameLoop.isPaused()) {
            inputManager.endFrame();
          }
        },
        onFixedUpdate: ({ unscaledDt }) => {
          testScene.update(unscaledDt);
          inputManager.endFrame();
        },
        onRender: () => {
          renderer.renderFrame();
        },
      },
    });

    const loop = new BrowserLoop({
      onVisibilityResume: () => {
        gameLoop.resetAccumulator();
        inputManager.releaseAll();
      },
    });

    return new GameSession({
      loop,
      listeners: [
        viewport.createResizeListener(() => {
          renderer.ensurePixelArtState();
        }),
        browserInput.createListenerRegistrar(),
      ],
      onTick: (deltaSeconds) => {
        gameLoop.tick(deltaSeconds);
      },
      onStop: () => {
        gameLoop.resetAccumulator();
        inputManager.releaseAll();
      },
      onDispose: () => {
        viewport.overlay.modal.replaceChildren();
        unregisterWorldPass();
      },
    });
  });

  app.startSession();
  return app;
}

let application: GameApplication | null = null;
void bootstrap().then((app) => {
  if (disposedBeforeBoot) {
    app?.dispose();
    return;
  }
  application = app;
});

const handleBeforeUnload = (): void => {
  disposedBeforeBoot = true;
  application?.dispose();
};

window.addEventListener('beforeunload', handleBeforeUnload, { once: true });

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposedBeforeBoot = true;
    window.removeEventListener('beforeunload', handleBeforeUnload);
    application?.dispose();
  });
}
