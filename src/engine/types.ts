export type ThemeMode = 'light' | 'sepia' | 'dark';

export interface QuestEntry {
  id: string;
  title: string;
  summary: string;
  hint?: string;
  status?: 'active' | 'completed';
  [key: string]: VariableValue | undefined;
}

export interface VariableMap {
  [key: string]: VariableValue | undefined;
}

export type VariableValue = string | number | boolean | VariableValue[] | VariableMap;

export type VariableStore = Record<string, VariableValue>;

export type VariableOpType =
  | 'set'
  | 'add'
  | 'sub'
  | 'mul'
  | 'toggle'
  | 'push'
  | 'remove'
  | 'unset'
  | 'questAdd'
  | 'questUpdate'
  | 'questComplete'
  | 'questRemove';

export interface StructuredVariableOperation {
  var?: string;
  op: VariableOpType;
  value?: VariableValue;
  id?: string;
  title?: string;
  summary?: string;
  hint?: string;
  condition?: ConditionRule;
}

export type VariableOperation = StructuredVariableOperation | string;

export interface StructuredCondition {
  var: string;
  op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'includes' | 'excludes' | 'truthy' | 'falsy';
  value?: VariableValue;
}

export type ConditionRule = string | StructuredCondition | Array<string | StructuredCondition>;

export type ImageLayout = 'full' | 'center' | 'float-left' | 'float-right';
export type ImageAspect = '16:9' | '4:3' | '1:1' | 'auto';

export interface SceneImageAsset {
  src: string;
  alt: string;
  caption?: string;
  aspect?: ImageAspect;
}

export interface TextBlockStyle {
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  font?: 'sans' | 'serif' | 'mono';
}

export type SceneBlock =
  | {
      type: 'text';
      content: string;
      style?: TextBlockStyle;
      condition?: ConditionRule;
    }
  | {
      type: 'speech';
      /** Character id from src/stories/characters.ts (e.g. "ryan", "player", "voss") */
      speaker: string;
      content: string;
      /** Optional override for the displayed name */
      name?: string;
      condition?: ConditionRule;
    }
  | {
      type: 'image';
      src: string;
      alt: string;
      caption?: string;
      layout?: ImageLayout;
      aspect?: ImageAspect;
      condition?: ConditionRule;
    }
  | {
      type: 'note';
      title?: string;
      content: string;
      style?: TextBlockStyle;
      condition?: ConditionRule;
    }
  | {
      type: 'divider';
      label?: string;
      condition?: ConditionRule;
    }
  | {
      type: 'input';
      var: string;
      label: string;
      placeholder?: string;
      defaultValue?: string;
      helpText?: string;
      multiline?: boolean;
      maxLength?: number;
      required?: boolean;
      submitLabel?: string;
      target?: string;
      effects?: VariableOperation[];
      capitalize?: boolean | 'words';
      condition?: ConditionRule;
    };

export interface SceneChoice {
  id?: string;
  label: string;
  target: string;
  sublabel?: string;
  condition?: ConditionRule;
  whenFailed?: 'hide' | 'disable';
  lockedReason?: string;
  effects?: VariableOperation[];
}

export interface Scene {
  id: string;
  title: string;
  chapter?: string;
  heroImage?: SceneImageAsset;
  onEnter?: VariableOperation[];
  onFirstVisit?: VariableOperation[];
  blocks: SceneBlock[];
  choices: SceneChoice[];
  isEnding?: boolean;
  endingTitle?: string;
}

export interface TrackedStatConfig {
  key: string;
  label: string;
  format?: 'number' | 'text' | 'boolean' | 'list' | 'meter' | 'currency';
  max?: number;
}

export interface StoryConfig {
  title: string;
  subtitle?: string;
  author?: string;
  startSceneId: string;
  initialVariables: VariableStore;
  trackedStats: TrackedStatConfig[];
}

export interface HistoryFrame {
  sceneId: string;
  variables: VariableStore;
  visits: Record<string, number>;
  step: number;
  seed?: number;
}

export interface SaveSlot {
  id: string;
  label: string;
  timestamp: number;
  sceneId: string;
  sceneTitle: string;
  frame: HistoryFrame;
}

export interface StoryDiagnostic {
  sceneId: string;
  severity: 'warning' | 'error';
  message: string;
}
