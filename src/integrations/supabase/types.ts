export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      ai_model_catalog: {
        Row: {
          catalog: NonNullable<Json>;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          catalog: NonNullable<Json>;
          id: string;
          updated_at?: string;
        };
        Update: {
          catalog?: NonNullable<Json>;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_admins: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      job_activity_events: {
        Row: {
          created_at: string;
          event_type: string;
          id: string;
          job_id: string;
          metadata: NonNullable<Json>;
          summary: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          event_type: string;
          id?: string;
          job_id: string;
          metadata?: NonNullable<Json>;
          summary: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          event_type?: string;
          id?: string;
          job_id?: string;
          metadata?: NonNullable<Json>;
          summary?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_activity_events_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_attachments: {
        Row: {
          category: string;
          created_at: string;
          file_name: string;
          id: string;
          job_id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          file_name: string;
          id?: string;
          job_id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          user_id?: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          file_name?: string;
          id?: string;
          job_id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_attachments_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_contacts: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          job_id: string;
          last_contacted_at: string | null;
          linkedin_url: string;
          name: string;
          notes: string;
          phone: string;
          role: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string;
          id?: string;
          job_id: string;
          last_contacted_at?: string | null;
          linkedin_url?: string;
          name: string;
          notes?: string;
          phone?: string;
          role?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          job_id?: string;
          last_contacted_at?: string | null;
          linkedin_url?: string;
          name?: string;
          notes?: string;
          phone?: string;
          role?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_contacts_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_interview_rounds: {
        Row: {
          created_at: string;
          follow_up_notes: string;
          format_or_link: string;
          id: string;
          interviewer: string;
          job_id: string;
          outcome: string;
          position: number;
          prep_notes: string;
          questions_asked: string;
          round_type: string;
          scheduled_at: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          follow_up_notes?: string;
          format_or_link?: string;
          id?: string;
          interviewer?: string;
          job_id: string;
          outcome?: string;
          position?: number;
          prep_notes?: string;
          questions_asked?: string;
          round_type: string;
          scheduled_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          follow_up_notes?: string;
          format_or_link?: string;
          id?: string;
          interviewer?: string;
          job_id?: string;
          outcome?: string;
          position?: number;
          prep_notes?: string;
          questions_asked?: string;
          round_type?: string;
          scheduled_at?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_interview_rounds_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_offers: {
        Row: {
          created_at: string;
          currency: string;
          expected_salary: number | null;
          id: string;
          job_id: string;
          negotiation_notes: string;
          offered_base: number | null;
          offered_benefits: string;
          offered_bonus: number | null;
          offered_equity: string;
          posted_salary_max: number | null;
          posted_salary_min: number | null;
          response_deadline: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          expected_salary?: number | null;
          id?: string;
          job_id: string;
          negotiation_notes?: string;
          offered_base?: number | null;
          offered_benefits?: string;
          offered_bonus?: number | null;
          offered_equity?: string;
          posted_salary_max?: number | null;
          posted_salary_min?: number | null;
          response_deadline?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          expected_salary?: number | null;
          id?: string;
          job_id?: string;
          negotiation_notes?: string;
          offered_base?: number | null;
          offered_benefits?: string;
          offered_bonus?: number | null;
          offered_equity?: string;
          posted_salary_max?: number | null;
          posted_salary_min?: number | null;
          response_deadline?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_offers_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: true;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_resume_snapshots: {
        Row: {
          captured_at: string;
          id: string;
          job_id: string;
          resume_id: string;
          resume_name: string;
          resume_revision: number;
          snapshot_data: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          captured_at?: string;
          id?: string;
          job_id: string;
          resume_id: string;
          resume_name: string;
          resume_revision?: number;
          snapshot_data: NonNullable<Json>;
          user_id?: string;
        };
        Update: {
          captured_at?: string;
          id?: string;
          job_id?: string;
          resume_id?: string;
          resume_name?: string;
          resume_revision?: number;
          snapshot_data?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "job_resume_snapshots_job_id_fkey";
            columns: ["job_id"];
            isOneToOne: false;
            referencedRelation: "jobs";
            referencedColumns: ["id"];
          },
        ];
      };
      job_stages: {
        Row: {
          color: string;
          created_at: string;
          id: string;
          is_applied_stage: boolean;
          name: string;
          position: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          id?: string;
          is_applied_stage?: boolean;
          name: string;
          position?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          id?: string;
          is_applied_stage?: boolean;
          name?: string;
          position?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      job_url_fetch_logs: {
        Row: {
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      jobs: {
        Row: {
          archived_at: string | null;
          company: string;
          created_at: string;
          date_applied: string | null;
          date_posted: string | null;
          description: string;
          id: string;
          job_type: string;
          location: string;
          next_follow_up_at: string | null;
          notes: string;
          position: number;
          priority: string;
          source_name: string;
          source_url: string;
          stage_id: string;
          title: string;
          updated_at: string;
          user_id: string;
          work_mode: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          company: string;
          created_at?: string;
          date_applied?: string | null;
          date_posted?: string | null;
          description?: string;
          id?: string;
          job_type?: string;
          location?: string;
          next_follow_up_at?: string | null;
          notes?: string;
          position?: number;
          priority?: string;
          source_name?: string;
          source_url?: string;
          stage_id: string;
          title: string;
          updated_at?: string;
          user_id?: string;
          work_mode?: string;
        };
        Update: {
          archived_at?: string | null;
          company?: string;
          created_at?: string;
          date_applied?: string | null;
          date_posted?: string | null;
          description?: string;
          id?: string;
          job_type?: string;
          location?: string;
          next_follow_up_at?: string | null;
          notes?: string;
          position?: number;
          priority?: string;
          source_name?: string;
          source_url?: string;
          stage_id?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
          work_mode?: string;
        };
        Relationships: [
          {
            foreignKeyName: "jobs_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "job_stages";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      resumes: {
        Row: {
          created_at: string;
          data: NonNullable<Json>;
          id: string;
          name: string;
          revision: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          data: NonNullable<Json>;
          id: string;
          name?: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          name?: string;
          revision?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      telemetry_events: {
        Row: {
          active_seconds: number;
          created_at: string;
          device: string;
          event_name: string;
          id: number;
          is_signed_in: boolean;
          props: NonNullable<Json>;
          route: string;
          session_id: string;
          visitor_id: string;
        };
        ComputedFields: never;
        Insert: {
          active_seconds?: number;
          created_at?: string;
          device?: string;
          event_name: string;
          id?: never;
          is_signed_in?: boolean;
          props?: NonNullable<Json>;
          route?: string;
          session_id: string;
          visitor_id: string;
        };
        Update: {
          active_seconds?: number;
          created_at?: string;
          device?: string;
          event_name?: string;
          id?: never;
          is_signed_in?: boolean;
          props?: NonNullable<Json>;
          route?: string;
          session_id?: string;
          visitor_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_telemetry_dashboard: {
        Args: { p_audience?: string; p_days?: number };
        Returns: Json;
      };
      is_telemetry_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      job_attachment_storage_used: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      prune_old_telemetry_events: {
        Args: { p_retain_days?: number };
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
