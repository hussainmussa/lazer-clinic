/**
 * Database types for the laser-clinic Supabase schema.
 *
 * These mirror the LIVE schema in the shared Supabase project (introspected via
 * the PostgREST OpenAPI definition). The WhatsApp bot project writes into the
 * same tables (clients, conversations, messages, handoffs) and owns columns like
 * twilio_message_sid / language_detected / cal_com_booking_id.
 *
 * Regenerate after schema changes with:
 *   npx supabase gen types typescript --project-id <ref> --schema public > types/database.ts
 *
 * The enum-like columns (role, status, priority, …) are plain `text` in the DB;
 * the unions below are application-level narrowing, not DB constraints.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Role = "secretary" | "clinician" | "admin";
export type Locale = "en" | "he" | "ar";

export type ClientStatus = "new" | "active" | "booked" | "completed";
export type ConversationStatus =
  | "bot_active"
  | "handoff_pending"
  | "human_active"
  | "closed";
export type MessageRole = "client" | "bot" | "staff";
export type HandoffStatus = "pending" | "taken" | "resolved" | "expired";
export type Priority = "low" | "normal" | "high" | "urgent";
export type AppointmentStatus =
  | "booked"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";
export type PipelineStage =
  | "lead"
  | "consult"
  | "active"
  | "maintenance"
  | "dormant";
export type CourseStatus = "active" | "completed" | "paused" | "cancelled";
export type SaleStatus = "draft" | "completed" | "void";
export type PaymentMethod =
  | "cash"
  | "bank_transfer"
  | "check"
  | "card"
  | "bit";
export type SaleItemKind = "product" | "service";

export interface Database {
  public: {
    Tables: {
      staff: {
        Row: {
          id: string;
          full_name: string;
          role: Role;
          preferred_language: Locale;
          active: boolean;
          created_at: string;
          /** Hashed kiosk PIN ("salt:hash"); null = no PIN set. */
          pin_hash: string | null;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: Role;
          preferred_language?: Locale;
          active?: boolean;
          created_at?: string;
          pin_hash?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff"]["Insert"]>;
        Relationships: [];
      };
      time_entries: {
        Row: {
          id: string;
          staff_id: string;
          clock_in_at: string;
          clock_out_at: string | null;
          source: string;
          note: string | null;
          edited_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          staff_id: string;
          clock_in_at?: string;
          clock_out_at?: string | null;
          source?: string;
          note?: string | null;
          edited_by?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["time_entries"]["Insert"]
        >;
        Relationships: [];
      };
      time_clock_config: {
        Row: {
          id: boolean;
          manager_pw_hash: string | null;
          updated_at: string;
        };
        Insert: {
          id?: boolean;
          manager_pw_hash?: string | null;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["time_clock_config"]["Insert"]
        >;
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          phone: string;
          name: string | null;
          preferred_language: Locale | null;
          /** Fitzpatrick skin-type classification, e.g. "I"–"VI". */
          fitzpatrick_type: string | null;
          notes: string | null;
          status: ClientStatus;
          created_at: string;
          last_contact_at: string | null;
          /** Staff member who owns/handles this client (Phase 2). */
          assigned_to: string | null;
          /** Lifecycle stage in the client pipeline (Phase 2). */
          pipeline_stage: PipelineStage;
          /** Structured intake/screening answers captured by the bot (Phase 2). */
          intake: Json | null;
          consent_signed_at: string | null;
          /** Gender for segregated-hours booking; null = unknown. */
          gender: "male" | "female" | null;
        };
        Insert: {
          id?: string;
          phone: string;
          name?: string | null;
          preferred_language?: Locale | null;
          fitzpatrick_type?: string | null;
          notes?: string | null;
          status?: ClientStatus;
          created_at?: string;
          last_contact_at?: string | null;
          assigned_to?: string | null;
          pipeline_stage?: PipelineStage;
          intake?: Json | null;
          consent_signed_at?: string | null;
          gender?: "male" | "female" | null;
        };
        Update: Partial<Database["public"]["Tables"]["clients"]["Insert"]>;
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          client_id: string;
          channel: string;
          status: ConversationStatus;
          handoff_taken_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          channel?: string;
          status?: ConversationStatus;
          handoff_taken_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["conversations"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "conversations_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: MessageRole;
          staff_id: string | null;
          content: string;
          /** Public URL of an inbound image/media, shown in the dashboard chat. */
          media_url: string | null;
          language_detected: string | null;
          twilio_message_sid: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: MessageRole;
          staff_id?: string | null;
          content: string;
          media_url?: string | null;
          language_detected?: string | null;
          twilio_message_sid?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey";
            columns: ["conversation_id"];
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      handoffs: {
        Row: {
          id: string;
          conversation_id: string;
          reason: string;
          summary: string;
          priority: Priority;
          status: HandoffStatus;
          assigned_to: string | null;
          created_at: string;
          taken_at: string | null;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          reason: string;
          summary: string;
          priority?: Priority;
          status?: HandoffStatus;
          assigned_to?: string | null;
          created_at?: string;
          taken_at?: string | null;
          resolved_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["handoffs"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "handoffs_conversation_id_fkey";
            columns: ["conversation_id"];
            referencedRelation: "conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      treatments: {
        Row: {
          id: string;
          slug: string;
          name_en: string;
          name_he: string;
          name_ar: string;
          description: string;
          duration_min: number;
          price_range: string | null;
          ideal_for: string;
          contraindications: string;
          prep_instructions: string | null;
          /** Per-language overrides (phase 5). Empty → fall back to the base
           * (English) column above. See lib/treatments.ts `treatmentField`. */
          description_he: string | null;
          description_ar: string | null;
          ideal_for_he: string | null;
          ideal_for_ar: string | null;
          contraindications_he: string | null;
          contraindications_ar: string | null;
          prep_instructions_he: string | null;
          prep_instructions_ar: string | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_en: string;
          name_he: string;
          name_ar: string;
          description: string;
          duration_min: number;
          price_range?: string | null;
          ideal_for: string;
          contraindications: string;
          prep_instructions?: string | null;
          description_he?: string | null;
          description_ar?: string | null;
          ideal_for_he?: string | null;
          ideal_for_ar?: string | null;
          contraindications_he?: string | null;
          contraindications_ar?: string | null;
          prep_instructions_he?: string | null;
          prep_instructions_ar?: string | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["treatments"]["Insert"]>;
        Relationships: [];
      };
      appointments: {
        Row: {
          id: string;
          client_id: string;
          treatment_id: string;
          scheduled_at: string;
          duration_min: number;
          status: AppointmentStatus;
          cal_com_booking_id: string | null;
          notes: string | null;
          created_at: string;
          /** Optional link to a multi-session treatment course (Phase 2). */
          course_id: string | null;
          /** Notification send-timestamps — dedupe reminders/post-care (Phase 4). */
          reminder_48h_at: string | null;
          reminder_24h_at: string | null;
          reminder_2h_at: string | null;
          postcare_at: string | null;
          /** Post-treatment wellbeing check-up send-timestamp (~2 days after). */
          wellbeing_at: string | null;
          /** Who cancelled: a staff full_name, or 'client' (WhatsApp bot). */
          cancelled_by: string | null;
          cancelled_at: string | null;
        };
        Insert: {
          id?: string;
          client_id: string;
          treatment_id: string;
          scheduled_at: string;
          duration_min: number;
          status?: AppointmentStatus;
          cal_com_booking_id?: string | null;
          notes?: string | null;
          created_at?: string;
          course_id?: string | null;
          reminder_48h_at?: string | null;
          reminder_24h_at?: string | null;
          reminder_2h_at?: string | null;
          postcare_at?: string | null;
          wellbeing_at?: string | null;
          cancelled_by?: string | null;
          cancelled_at?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["appointments"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_treatment_id_fkey";
            columns: ["treatment_id"];
            referencedRelation: "treatments";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          appointment_id: string | null;
          client_id: string | null;
          type: string;
          channel: string;
          status: string;
          error: string | null;
          /** The conversation/message this notification was mirrored into, for deep-linking. */
          message_id: string | null;
          conversation_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          appointment_id?: string | null;
          client_id?: string | null;
          type: string;
          channel?: string;
          status: string;
          error?: string | null;
          message_id?: string | null;
          conversation_id?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["notifications"]["Insert"]
        >;
        Relationships: [];
      };
      clinic_hours: {
        Row: {
          weekday: number; // 0 = Sunday … 6 = Saturday
          is_open: boolean;
          open_time: string; // "HH:MM"
          close_time: string; // "HH:MM"
        };
        Insert: {
          weekday: number;
          is_open?: boolean;
          open_time?: string;
          close_time?: string;
        };
        Update: Partial<Database["public"]["Tables"]["clinic_hours"]["Insert"]>;
        Relationships: [];
      };
      clinic_closures: {
        Row: {
          id: string;
          start_date: string; // "YYYY-MM-DD"
          end_date: string;
          /** null = fully closed; set = custom hours for the range. */
          open_time: string | null;
          close_time: string | null;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          start_date: string;
          end_date: string;
          open_time?: string | null;
          close_time?: string | null;
          reason?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["clinic_closures"]["Insert"]
        >;
        Relationships: [];
      };
      clinic_gender_windows: {
        Row: {
          id: string;
          weekday: number;
          start_time: string; // "HH:MM"
          end_time: string;
          gender: "male" | "female";
          created_at: string;
        };
        Insert: {
          id?: string;
          weekday: number;
          start_time: string;
          end_time: string;
          gender: "male" | "female";
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["clinic_gender_windows"]["Insert"]
        >;
        Relationships: [];
      };
      treatment_courses: {
        Row: {
          id: string;
          client_id: string;
          treatment_id: string;
          total_sessions: number;
          completed_sessions: number;
          status: CourseStatus;
          interval_weeks: number | null;
          notes: string | null;
          started_at: string | null;
          created_at: string;
          updated_at: string;
          /** When the check-ups cron last nudged this course (Phase 3). */
          last_nudge_at: string | null;
        };
        Insert: {
          id?: string;
          client_id: string;
          treatment_id: string;
          total_sessions?: number;
          completed_sessions?: number;
          status?: CourseStatus;
          interval_weeks?: number | null;
          notes?: string | null;
          started_at?: string | null;
          created_at?: string;
          updated_at?: string;
          last_nudge_at?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["treatment_courses"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "treatment_courses_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "treatment_courses_treatment_id_fkey";
            columns: ["treatment_id"];
            referencedRelation: "treatments";
            referencedColumns: ["id"];
          },
        ];
      };
      follow_ups: {
        Row: {
          id: string;
          client_id: string;
          assigned_to: string | null;
          title: string;
          due_date: string | null;
          done: boolean;
          created_by: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          client_id: string;
          assigned_to?: string | null;
          title: string;
          due_date?: string | null;
          done?: boolean;
          created_by?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["follow_ups"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "follow_ups_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      session_notes: {
        Row: {
          id: string;
          client_id: string;
          /** The appointment/session this note documents (null for walk-ins). */
          appointment_id: string | null;
          treatment_id: string | null;
          session_date: string;
          /** Free-text: what was done / clinician remarks. */
          note: string | null;
          area_treated: string | null;
          /** Device / energy / fluence / spot size used. */
          device_settings: string | null;
          /** Client reaction / skin response observed. */
          skin_reaction: string | null;
          /** Products applied / aftercare given. */
          aftercare: string | null;
          /** Guidance for the next session. */
          next_guidance: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          client_id: string;
          appointment_id?: string | null;
          treatment_id?: string | null;
          session_date?: string;
          note?: string | null;
          area_treated?: string | null;
          device_settings?: string | null;
          skin_reaction?: string | null;
          aftercare?: string | null;
          next_guidance?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["session_notes"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "session_notes_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_notes_appointment_id_fkey";
            columns: ["appointment_id"];
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "session_notes_treatment_id_fkey";
            columns: ["treatment_id"];
            referencedRelation: "treatments";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          sku: string | null;
          name_en: string;
          name_he: string;
          name_ar: string;
          description: string | null;
          /** Price in integer agorot (1 ₪ = 100 agorot). */
          price_agorot: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku?: string | null;
          name_en: string;
          name_he: string;
          name_ar: string;
          description?: string | null;
          price_agorot: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      sales: {
        Row: {
          id: string;
          /** null while draft; assigned (sequential) on completion. */
          receipt_number: number | null;
          client_id: string;
          appointment_id: string | null;
          staff_id: string | null;
          status: SaleStatus;
          subtotal_agorot: number;
          discount_agorot: number;
          total_agorot: number;
          currency: string;
          note: string | null;
          created_at: string;
          completed_at: string | null;
          voided_at: string | null;
          void_reason: string | null;
        };
        Insert: {
          id?: string;
          receipt_number?: number | null;
          client_id: string;
          appointment_id?: string | null;
          staff_id?: string | null;
          status?: SaleStatus;
          subtotal_agorot?: number;
          discount_agorot?: number;
          total_agorot?: number;
          currency?: string;
          note?: string | null;
          created_at?: string;
          completed_at?: string | null;
          voided_at?: string | null;
          void_reason?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["sales"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "sales_client_id_fkey";
            columns: ["client_id"];
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_appointment_id_fkey";
            columns: ["appointment_id"];
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_staff_id_fkey";
            columns: ["staff_id"];
            referencedRelation: "staff";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_items: {
        Row: {
          id: string;
          sale_id: string;
          kind: SaleItemKind;
          product_id: string | null;
          treatment_id: string | null;
          /** EN name captured at sale time (receipts read this, not live catalog). */
          name_snapshot: string;
          quantity: number;
          unit_price_agorot: number;
          line_discount_agorot: number;
          /** quantity * unit_price_agorot - line_discount_agorot. */
          line_total_agorot: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          sale_id: string;
          kind: SaleItemKind;
          product_id?: string | null;
          treatment_id?: string | null;
          name_snapshot: string;
          quantity?: number;
          unit_price_agorot: number;
          line_discount_agorot?: number;
          line_total_agorot: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sale_items"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "sale_items_sale_id_fkey";
            columns: ["sale_id"];
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_product_id_fkey";
            columns: ["product_id"];
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_treatment_id_fkey";
            columns: ["treatment_id"];
            referencedRelation: "treatments";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          sale_id: string;
          method: PaymentMethod;
          amount_agorot: number;
          reference: string | null;
          card_last4: string | null;
          check_number: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          sale_id: string;
          method: PaymentMethod;
          amount_agorot: number;
          reference?: string | null;
          card_last4?: string | null;
          check_number?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "payments_sale_id_fkey";
            columns: ["sale_id"];
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      current_staff_role: {
        Args: Record<string, never>;
        Returns: string;
      };
      is_active_staff: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      next_receipt_number: {
        Args: Record<string, never>;
        Returns: number;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}

/* Convenience row aliases used throughout the app. */
export type Staff = Database["public"]["Tables"]["staff"]["Row"];
export type Client = Database["public"]["Tables"]["clients"]["Row"];
export type Conversation = Database["public"]["Tables"]["conversations"]["Row"];
export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type Handoff = Database["public"]["Tables"]["handoffs"]["Row"];
export type Treatment = Database["public"]["Tables"]["treatments"]["Row"];
export type Appointment = Database["public"]["Tables"]["appointments"]["Row"];
export type TreatmentCourse =
  Database["public"]["Tables"]["treatment_courses"]["Row"];
export type FollowUp = Database["public"]["Tables"]["follow_ups"]["Row"];
export type SessionNote =
  Database["public"]["Tables"]["session_notes"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type Sale = Database["public"]["Tables"]["sales"]["Row"];
export type SaleItem = Database["public"]["Tables"]["sale_items"]["Row"];
export type Payment = Database["public"]["Tables"]["payments"]["Row"];
