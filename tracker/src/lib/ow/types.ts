/**
 * Types mirroring the Open Wearables "External" API response schemas.
 * Kept deliberately partial — only the fields this app consumes are typed,
 * and everything is optional/nullable because the platform returns nulls for
 * metrics a given provider (here, Apple Health) does not supply.
 */

export interface SourceMetadata {
  provider?: string | null;
  device?: string | null;
}

export interface Pagination {
  total_count?: number | null;
  has_more?: boolean;
  next_cursor?: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
  metadata?: unknown;
}

export interface HeartRateStats {
  avg_bpm?: number | null;
  max_bpm?: number | null;
  min_bpm?: number | null;
}

export interface IntensityMinutes {
  light?: number | null;
  moderate?: number | null;
  vigorous?: number | null;
}

export interface ActivitySummary {
  date: string; // YYYY-MM-DD
  source: SourceMetadata;
  steps?: number | null;
  distance_meters?: number | null;
  floors_climbed?: number | null;
  elevation_meters?: number | null;
  active_calories_kcal?: number | null;
  total_calories_kcal?: number | null;
  active_minutes?: number | null;
  sedentary_minutes?: number | null;
  intensity_minutes?: IntensityMinutes | null;
  heart_rate?: HeartRateStats | null;
}

export interface SleepStagesSummary {
  awake_minutes?: number | null;
  light_minutes?: number | null;
  deep_minutes?: number | null;
  rem_minutes?: number | null;
}

export interface SleepSummary {
  date: string;
  source: SourceMetadata;
  duration_minutes?: number | null;
  total_duration_minutes?: number | null;
  time_in_bed_minutes?: number | null;
  efficiency_percent?: number | null;
  stages?: SleepStagesSummary | null;
  avg_heart_rate_bpm?: number | null;
  avg_hrv_sdnn_ms?: number | null;
  avg_hrv_rmssd_ms?: number | null;
  avg_respiratory_rate?: number | null;
  avg_spo2_percent?: number | null;
}

export interface RecoverySummary {
  date: string;
  source: SourceMetadata;
  sleep_duration_seconds?: number | null;
  sleep_efficiency_percent?: number | null;
  resting_heart_rate_bpm?: number | null;
  avg_hrv_sdnn_ms?: number | null;
  avg_spo2_percent?: number | null;
  recovery_score?: number | null;
}

export interface BodySlowChanging {
  weight_kg?: number | null;
  height_cm?: number | null;
  body_fat_percent?: number | null;
  muscle_mass_kg?: number | null;
  bmi?: number | null;
  age?: number | null;
}

export interface BodyAveraged {
  period_days: number;
  resting_heart_rate_bpm?: number | null;
  avg_hrv_sdnn_ms?: number | null;
  avg_hrv_rmssd_ms?: number | null;
  period_start: string;
  period_end: string;
}

export interface BodySummary {
  source: SourceMetadata;
  slow_changing: BodySlowChanging;
  averaged: BodyAveraged;
  latest: unknown;
}

export interface TimeSeriesSample {
  timestamp: string;
  value: number;
  type?: string;
  unit?: string | null;
}
