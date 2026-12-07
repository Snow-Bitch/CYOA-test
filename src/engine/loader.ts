import storyConfigJson from '../stories/story.config.json';
import { mediaRegistry } from '../stories/mediaRegistry';
import type { Scene, StoryConfig, StoryDiagnostic } from './types';

interface LoadedStory {
  config: StoryConfig;
  scenes: Record<string, Scene>;
  diagnostics: StoryDiagnostic[];
}

const sceneModules = import.meta.glob<{ default: Scene }>('/src/stories/scenes/*.json', {
  eager: true,
});

export function resolveMediaSrc(src: string): string {
  if (!src) return '';
  if (src in mediaRegistry) {
    return mediaRegistry[src];
  }
  if (src.startsWith('/stories/')) {
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    return `${base}${src}`;
  }
  return src;
}

export function loadStory(): LoadedStory {
  const config = storyConfigJson as unknown as StoryConfig;
  const scenes: Record<string, Scene> = {};
  const diagnostics: StoryDiagnostic[] = [];

  for (const [filePath, mod] of Object.entries(sceneModules)) {
    const scene = mod.default ?? (mod as unknown as Scene);
    if (!scene || !scene.id) {
      diagnostics.push({
        sceneId: filePath,
        severity: 'error',
        message: `Scene file "${filePath}" is missing a required "id" field.`,
      });
      continue;
    }
    if (scenes[scene.id]) {
      diagnostics.push({
        sceneId: scene.id,
        severity: 'error',
        message: `Duplicate scene id "${scene.id}" found in "${filePath}".`,
      });
    }
    scenes[scene.id] = scene;
  }

  if (!scenes[config.startSceneId]) {
    diagnostics.push({
      sceneId: config.startSceneId,
      severity: 'error',
      message: `Start scene "${config.startSceneId}" defined in story.config.json was not found in src/stories/scenes/.`,
    });
  }

  for (const scene of Object.values(scenes)) {
    for (const choice of scene.choices ?? []) {
      if (!scenes[choice.target]) {
        diagnostics.push({
          sceneId: scene.id,
          severity: 'warning',
          message: `Choice "${choice.label}" points to missing scene "${choice.target}".`,
        });
      }
    }
    for (const block of scene.blocks ?? []) {
      if (block.type === 'input' && block.target && !scenes[block.target]) {
        diagnostics.push({
          sceneId: scene.id,
          severity: 'warning',
          message: `Input "${block.label}" points to missing scene "${block.target}".`,
        });
      }
    }
  }

  return { config, scenes, diagnostics };
}
