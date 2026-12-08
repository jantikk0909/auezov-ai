export type Locale = "kz" | "ru";

export type UserRole = "student" | "teacher" | "admin";

export type FactType = "historical" | "literary_reconstruction";

export type PedagogicalMode = "teacher" | "guide" | "scholar" | "examiner";

export type TaskMechanicType =
  | "quiz"
  | "matching"
  | "drag_drop"
  | "timeline"
  | "fill_blanks"
  | "true_false"
  | "essay"
  | "quest";

export interface LocalizedText {
  kz: string;
  ru: string;
}

export interface GlossaryItem {
  term: string;
  meaning_kz: string;
  meaning_ru: string;
  etymology_kz?: string;
  etymology_ru?: string;
}

export interface ReaderPage {
  pageNumber: number;
  chapterTitle_kz: string;
  chapterTitle_ru: string;
  content_kz: string;
  content_ru: string;
  audioDurationSec: number;
}

export interface WorkEntity {
  id: string;
  slug: string;
  title_kz: string;
  title_ru: string;
  genre_kz: string;
  genre_ru: string;
  year_written: string;
  grade: number;
  is_full_mvp: boolean;
  goso_goals: {
    code: string;
    kz: string[];
    ru: string[];
  };
  history: LocalizedText;
  summary: LocalizedText;
  analysis: {
    theme: LocalizedText;
    idea: LocalizedText;
    composition: LocalizedText;
    devices: { name_kz: string; name_ru: string; example_kz: string; example_ru: string }[];
  };
  chapters: ReaderPage[];
  glossary: GlossaryItem[];
}

export interface CharacterRelation {
  targetId: string;
  type: "kinship" | "friendship" | "conflict" | "mentorship";
  label_kz: string;
  label_ru: string;
}

export interface CharacterEntity {
  id: string;
  work_id: string;
  name_kz: string;
  name_ru: string;
  archetype_kz: string;
  archetype_ru: string;
  bio_kz: string;
  bio_ru: string;
  quotes: { kz: string; ru: string; chapter: string }[];
  relations: CharacterRelation[];
}

export interface LessonStage {
  stageNumber: number;
  code:
    | "intro"
    | "context"
    | "multimedia"
    | "character_graph"
    | "climax"
    | "practice"
    | "final_test"
    | "feedback";
  title_kz: string;
  title_ru: string;
  body_kz: string;
  body_ru: string;
  minutes?: number;
  factType?: FactType;
  mediaNote_kz?: string;
  mediaNote_ru?: string;
}

export interface LessonEntity {
  id: string;
  slug: string;
  work_id: string;
  author_id: string;
  title_kz: string;
  title_ru: string;
  grade: number;
  duration_min: number;
  deadline?: string;
  stages: LessonStage[];
  is_published: boolean;
}

export interface MuseumRoomEntity {
  id: string;
  slug: string;
  title_kz: string;
  title_ru: string;
  subtitle_kz: string;
  subtitle_ru: string;
  scene_url: string;
  has_full_3d: boolean;
  order_index: number;
}

export interface ExhibitEntity {
  id: string;
  room_id: string;
  title_kz: string;
  title_ru: string;
  year_label: string;
  description_kz: string;
  description_ru: string;
  transcript_kz?: string;
  transcript_ru?: string;
  fact_type: FactType;
  coords_3d: [number, number, number];
  artifactShape?: "manuscript" | "dombra" | "book" | "portrait" | "globe" | "medal" | "desk";
}

export interface WorldHotspot {
  id: string;
  title_kz: string;
  title_ru: string;
  category: "yurt" | "artifact" | "craft";
  fact_type: FactType;
  position: [number, number, number];
  ethnography_kz: string;
  ethnography_ru: string;
  quote_kz: string;
  quote_ru: string;
}

export interface WorldNpcDialogueNode {
  id: string;
  speaker_kz: string;
  speaker_ru: string;
  text_kz: string;
  text_ru: string;
  quoteSource_kz?: string;
  quoteSource_ru?: string;
  fact_type: FactType;
  choices: {
    label_kz: string;
    label_ru: string;
    nextNodeId?: string;
    questUnlockStep?: string;
  }[];
}

export interface WorldNpc {
  id: string;
  name_kz: string;
  name_ru: string;
  role_kz: string;
  role_ru: string;
  position: [number, number, number];
  robeColor: string;
  fact_type: FactType;
  nodes: WorldNpcDialogueNode[];
}

export interface MapLocationEntity {
  id: string;
  type: "biographical" | "literary";
  period: string;
  lat: number;
  lng: number;
  title_kz: string;
  title_ru: string;
  description_kz: string;
  description_ru: string;
  quote_kz?: string;
  quote_ru?: string;
  work_id?: string;
  before_after: {
    archiveYear: string;
    archiveCaption_kz: string;
    archiveCaption_ru: string;
    modernYear: string;
    modernCaption_kz: string;
    modernCaption_ru: string;
    videoTitle_kz: string;
    videoTitle_ru: string;
  };
}

export interface MapRouteEntity {
  id: string;
  title_kz: string;
  title_ru: string;
  period: string;
  route_type: "biographical" | "literary";
  work_id?: string;
  coordinates: [number, number][];
  waypoints_kz: string[];
  waypoints_ru: string[];
}

export interface SourceCitation {
  chunkId: string;
  documentTitle: string;
  chapterRef: string;
  pageRef: string;
  targetUrl: string;
  excerpt: string;
}
