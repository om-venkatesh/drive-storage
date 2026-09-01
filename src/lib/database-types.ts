// Hand-authored Supabase Database types mirroring schema.sql (migrations 001–004).
// Shape matches what @supabase/postgrest-js v2 expects: every table has `Relationships`,
// functions are plain objects ({ Args, Returns }), and there are no views/enums here yet.
// Regenerate with `npx supabase gen types typescript` against the live project when schema grows.

export type Database = {
  public: {
    Tables: {
      app_settings: {
        Row: {
          id: number;
          default_quota_bytes: number;
          trash_retention_days: number;
          auto_delete_enabled: boolean;
          max_file_size_bytes: number | null;
          admin_ids: string[];
          updated_at: string;
        };
        Insert: {
          id?: number;
          default_quota_bytes?: number;
          trash_retention_days?: number;
          auto_delete_enabled?: boolean;
          max_file_size_bytes?: number | null;
          admin_ids?: string[];
          updated_at?: string;
        };
        Update: {
          id?: number;
          default_quota_bytes?: number;
          trash_retention_days?: number;
          auto_delete_enabled?: boolean;
          max_file_size_bytes?: number | null;
          admin_ids?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      file_events: {
        Row: {
          id: string;
          file_id: string | null;
          file_name: string;
          owner_id: string;
          actor_id: string | null;
          action: string;
          detail: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          file_id?: string | null;
          file_name: string;
          owner_id: string;
          actor_id?: string | null;
          action: string;
          detail?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          file_id?: string | null;
          file_name?: string;
          owner_id?: string;
          actor_id?: string | null;
          action?: string;
          detail?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      files: {
        Row: {
          id: string;
          name: string;
          type: string;
          parent_id: string | null;
          owner_id: string;
          storage_path: string | null;
          size: number;
          is_starred: boolean;
          is_trashed: boolean;
          trashed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          type: string;
          parent_id?: string | null;
          owner_id: string;
          storage_path?: string | null;
          size?: number;
          is_starred?: boolean;
          is_trashed?: boolean;
          trashed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          type?: string;
          parent_id?: string | null;
          owner_id?: string;
          storage_path?: string | null;
          size?: number;
          is_starred?: boolean;
          is_trashed?: boolean;
          trashed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notification_reads: {
        Row: {
          notification_id: string;
          user_id: string;
          read_at: string;
        };
        Insert: {
          notification_id: string;
          user_id: string;
          read_at?: string;
        };
        Update: {
          notification_id?: string;
          user_id?: string;
          read_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          title: string;
          body: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      shares: {
        Row: {
          id: string;
          file_id: string;
          shared_with_user_id: string;
          permission: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          file_id: string;
          shared_with_user_id: string;
          permission: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          file_id?: string;
          shared_with_user_id?: string;
          permission?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_storage: {
        Row: {
          user_id: string;
          used_bytes: number;
          quota_bytes: number | null;
        };
        Insert: {
          user_id: string;
          used_bytes?: number;
          quota_bytes?: number | null;
        };
        Update: {
          user_id?: string;
          used_bytes?: number;
          quota_bytes?: number | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_retention_days: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      get_user_id_by_email: {
        Args: { lookup_email: string };
        Returns: string;
      };
      get_user_quota: {
        Args: { target_user_id: string };
        Returns: number;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      list_recent_events: {
        Args: { limit_count?: number };
        Returns: {
          id: string;
          file_name: string;
          action: string;
          detail: string | null;
          actor_email: string | null;
          created_at: string;
        }[];
      };
      list_user_storage: {
        Args: Record<PropertyKey, never>;
        Returns: {
          user_id: string;
          email: string | null;
          used_bytes: number;
          quota_bytes: number | null;
        }[];
      };
      purge_expired_trash: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      set_user_quota: {
        Args: { target_user_id: string; new_quota_bytes: number | null };
        Returns: undefined;
      };
      user_has_file_access: {
        Args: { target_file_id: string; required_permission?: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type FileRow = Database["public"]["Tables"]["files"]["Row"];
export type FileEventRow = Database["public"]["Functions"]["list_recent_events"]["Returns"][number];
