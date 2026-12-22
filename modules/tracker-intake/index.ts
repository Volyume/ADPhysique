import { requireOptionalNativeModule } from 'expo-modules-core';

// One nutrition sample as the health store holds it. A nutrient the store did
// not carry is null, never zero. On iOS a sample carries one nutrient; on
// Android one sample is a whole meal record.
export type TrackerSample = {
  id: string;
  sourceId: string;
  sourceName: string | null;
  startMs: number;
  endMs: number;
  offsetMin: number | null;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null;
  name: string | null;
};

export type TrackerStatus = {
  available: boolean;
  reason: null | 'unsupported' | 'needs_install' | 'needs_update';
  hasAccess: boolean | null;
  backgroundAccess: boolean | null;
};

export type TrackerChanges = {
  cursor: string;
  reset: boolean;
  upserts: TrackerSample[];
  deletedIds: string[];
};

type NativeShape = {
  getStatus(): Promise<TrackerStatus>;
  requestAccess(): Promise<boolean>;
  openHealthSettings(): Promise<boolean>;
  setBackgroundEnabled(on: boolean): Promise<boolean>;
  readChanges(cursor: string | null, sinceMs: number): Promise<TrackerChanges>;
};

export default requireOptionalNativeModule<NativeShape>('TrackerIntake');
