import type { Lesson } from "@/lib/schemas/lesson";
import type { Story } from "@/lib/schemas/story";
import type { CefrLevel } from "@/lib/types";

export interface Database {
  public: {
    Tables: {
      modules: {
        Row: {
          id: string;
          cefr_level: CefrLevel;
          order_index: number;
          title: string;
          grammar_focus: string;
          lexical_focus: string;
          created_at: string | null;
        };
        Insert: {
          id: string;
          cefr_level: CefrLevel;
          order_index: number;
          title: string;
          grammar_focus: string;
          lexical_focus: string;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          cefr_level?: CefrLevel;
          order_index?: number;
          title?: string;
          grammar_focus?: string;
          lexical_focus?: string;
          created_at?: string | null;
        };
        Relationships: [];
      };
      lessons: {
        Row: {
          id: string;
          module_id: string;
          cefr_level: CefrLevel;
          order_index: number;
          title: string;
          objective: string;
          estimated_minutes: number;
          grammar_tags: string[];
          content: Lesson;
          created_at: string | null;
        };
        Insert: {
          id: string;
          module_id: string;
          cefr_level: CefrLevel;
          order_index: number;
          title: string;
          objective: string;
          estimated_minutes?: number;
          grammar_tags?: string[];
          content: Lesson;
          created_at?: string | null;
        };
        Update: {
          id?: string;
          module_id?: string;
          cefr_level?: CefrLevel;
          order_index?: number;
          title?: string;
          objective?: string;
          estimated_minutes?: number;
          grammar_tags?: string[];
          content?: Lesson;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["id"];
          },
        ];
      };
      stories: {
        Row: {
          id: string;
          user_id: string | null;
          cefr_level: CefrLevel;
          title: string;
          topic_tag: string;
          register: "informal" | "neutral" | "formal";
          word_count: number;
          source_type: "classic" | "imported";
          cover_image: string | null;
          content: Story;
          created_at: string | null;
        };
        Insert: {
          id: string;
          user_id?: string | null;
          cefr_level: CefrLevel;
          title: string;
          topic_tag: string;
          register: "informal" | "neutral" | "formal";
          word_count?: number;
          source_type?: "classic" | "imported";
          cover_image?: string | null;
          content: Story;
          created_at?: string | null;
        };
        Update: {
          user_id?: string | null;
          cefr_level?: CefrLevel;
          title?: string;
          topic_tag?: string;
          register?: "informal" | "neutral" | "formal";
          word_count?: number;
          source_type?: "classic" | "imported";
          cover_image?: string | null;
          content?: Story;
        };
        Relationships: [];
      };
      audio_cache: {
        Row: {
          text_hash: string;
          storage_path: string;
          voice_id: string;
          created_at: string | null;
        };
        Insert: {
          text_hash: string;
          storage_path: string;
          voice_id: string;
          created_at?: string | null;
        };
        Update: {
          storage_path?: string;
          voice_id?: string;
        };
        Relationships: [];
      };
      reference_cache: {
        Row: {
          query_key: string;
          entry_type: "verb" | "grammar";
          payload: Record<string, unknown>;
          created_at: string | null;
        };
        Insert: {
          query_key: string;
          entry_type: "verb" | "grammar";
          payload: Record<string, unknown>;
          created_at?: string | null;
        };
        Update: {
          entry_type?: "verb" | "grammar";
          payload?: Record<string, unknown>;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          user_id: string;
          settings: Record<string, unknown>;
          updated_at: string | null;
        };
        Insert: {
          user_id?: string;
          settings: Record<string, unknown>;
          updated_at?: string | null;
        };
        Update: {
          user_id?: string;
          settings?: Record<string, unknown>;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      known_words: {
        Row: {
          user_id: string;
          lemma: string;
          marked_at: string | null;
        };
        Insert: {
          user_id?: string;
          lemma: string;
          marked_at?: string | null;
        };
        Update: {
          user_id?: string;
          lemma?: string;
          marked_at?: string | null;
        };
        Relationships: [];
      };
      story_progress: {
        Row: {
          user_id: string;
          story_id: string;
          status: "in_progress" | "completed";
          last_sentence_index: number;
          quiz_score: number | null;
          completed_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          user_id?: string;
          story_id: string;
          status?: "in_progress" | "completed";
          last_sentence_index?: number;
          quiz_score?: number | null;
          completed_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          user_id?: string;
          status?: "in_progress" | "completed";
          last_sentence_index?: number;
          quiz_score?: number | null;
          completed_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "story_progress_story_id_fkey";
            columns: ["story_id"];
            isOneToOne: true;
            referencedRelation: "stories";
            referencedColumns: ["id"];
          },
        ];
      };
      srs_cards: {
        Row: {
          id: string;
          user_id: string;
          card_type: "vocabulary" | "cloze" | "mistake_repair";
          lemma: string | null;
          front_italian: string;
          back_english: string;
          back_translations: Record<string, string>;
          context_sentence: string | null;
          grammar_tag: string | null;
          due: string;
          stability: number;
          difficulty: number;
          elapsed_days: number;
          scheduled_days: number;
          reps: number;
          lapses: number;
          state: number;
          last_review: string | null;
          created_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          card_type: "vocabulary" | "cloze" | "mistake_repair";
          lemma?: string | null;
          front_italian: string;
          back_english: string;
          back_translations?: Record<string, string>;
          context_sentence?: string | null;
          grammar_tag?: string | null;
          due?: string;
          stability?: number;
          difficulty?: number;
          elapsed_days?: number;
          scheduled_days?: number;
          reps?: number;
          lapses?: number;
          state?: number;
          last_review?: string | null;
          created_at?: string | null;
        };
        Update: {
          card_type?: "vocabulary" | "cloze" | "mistake_repair";
          lemma?: string | null;
          front_italian?: string;
          back_english?: string;
          back_translations?: Record<string, string>;
          context_sentence?: string | null;
          grammar_tag?: string | null;
          due?: string;
          stability?: number;
          difficulty?: number;
          elapsed_days?: number;
          scheduled_days?: number;
          reps?: number;
          lapses?: number;
          state?: number;
          last_review?: string | null;
        };
        Relationships: [];
      };
      lesson_progress: {
        Row: {
          user_id: string;
          lesson_id: string;
          status: "not_started" | "in_progress" | "completed";
          current_step: number;
          last_score: number | null;
          completed_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          user_id?: string;
          lesson_id: string;
          status?: "not_started" | "in_progress" | "completed";
          current_step?: number;
          last_score?: number | null;
          completed_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          user_id?: string;
          status?: "not_started" | "in_progress" | "completed";
          current_step?: number;
          last_score?: number | null;
          completed_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };
      daily_activity: {
        Row: {
          user_id: string;
          activity_date: string;
          minutes_studied: number;
          lessons_completed: number;
          reviews_completed: number;
          words_read: number;
        };
        Insert: {
          user_id?: string;
          activity_date?: string;
          minutes_studied?: number;
          lessons_completed?: number;
          reviews_completed?: number;
          words_read?: number;
        };
        Update: {
          user_id?: string;
          minutes_studied?: number;
          lessons_completed?: number;
          reviews_completed?: number;
          words_read?: number;
        };
        Relationships: [];
      };
      content_localizations: {
        Row: {
          entity_type: "module" | "lesson" | "story";
          entity_id: string;
          lang: "en" | "hr";
          content: Record<string, unknown>;
          created_at: string | null;
        };
        Insert: {
          entity_type: "module" | "lesson" | "story";
          entity_id: string;
          lang: "en" | "hr";
          content: Record<string, unknown>;
          created_at?: string | null;
        };
        Update: {
          content?: Record<string, unknown>;
          created_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export function readSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = readSupabaseEnv();
  return Boolean(url && anonKey);
}
