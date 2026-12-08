export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          complement: string | null
          country: string
          created_at: string
          id: string
          is_default: boolean
          label: string
          latitude: number | null
          longitude: number | null
          neighborhood: string
          number: string
          postal_code: string
          restaurant_id: string | null
          state: string
          street: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city: string
          complement?: string | null
          country: string
          created_at: string
          id?: string
          is_default: boolean
          label: string
          latitude?: number | null
          longitude?: number | null
          neighborhood: string
          number: string
          postal_code: string
          restaurant_id?: string | null
          state: string
          street: string
          updated_at: string
          user_id: string
        }
        Update: {
          city?: string
          complement?: string | null
          country?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          latitude?: number | null
          longitude?: number | null
          neighborhood?: string
          number?: string
          postal_code?: string
          restaurant_id?: string | null
          state?: string
          street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      approvals: {
        Row: {
          amount_cents: number | null
          created_at: string
          gateway_transaction_id: string | null
          id: string
          item_name: string
          order_id: string | null
          order_item_id: string | null
          reason: string
          requester_id: string
          resolution_note: string | null
          resolved_at: string | null
          resolver_id: string | null
          restaurant_id: string
          status: string
          table_id: string | null
          table_session_id: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at?: string
          gateway_transaction_id?: string | null
          id?: string
          item_name: string
          order_id?: string | null
          order_item_id?: string | null
          reason: string
          requester_id: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          restaurant_id: string
          status?: string
          table_id?: string | null
          table_session_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          gateway_transaction_id?: string | null
          id?: string
          item_name?: string
          order_id?: string | null
          order_item_id?: string | null
          reason?: string
          requester_id?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          restaurant_id?: string
          status?: string
          table_id?: string | null
          table_session_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approvals_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approvals_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      attendances: {
        Row: {
          check_in: string | null
          check_out: string | null
          created_at: string
          date: string
          hours_worked: number
          id: string
          notes: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          check_in?: string | null
          check_out?: string | null
          created_at: string
          date: string
          hours_worked: number
          id?: string
          notes?: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Update: {
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          date?: string
          hours_worked?: number
          id?: string
          notes?: string | null
          restaurant_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          after: Json | null
          before: Json | null
          created_at: string
          email: string | null
          entity_id: string | null
          entity_type: string | null
          failure_reason: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          reason: string | null
          restaurant_id: string | null
          success: boolean
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after?: Json | null
          before?: Json | null
          created_at: string
          email?: string | null
          entity_id?: string | null
          entity_type?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason?: string | null
          restaurant_id?: string | null
          success: boolean
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          after?: Json | null
          before?: Json | null
          created_at?: string
          email?: string | null
          entity_id?: string | null
          entity_type?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason?: string | null
          restaurant_id?: string | null
          success?: boolean
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_item_claims: {
        Row: {
          created_at: string
          order_item_id: string
          participant_id: string
          table_session_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          order_item_id: string
          participant_id: string
          table_session_id: string
        }
        Update: {
          created_at?: string
          order_item_id?: string
          participant_id?: string
          table_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_item_claims_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_item_claims_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "table_session_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_item_claims_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_share_lines: {
        Row: {
          base_cents: number
          bill_share_id: string
          order_item_id: string
        }
        ComputedFields: never
        Insert: {
          base_cents: number
          bill_share_id: string
          order_item_id: string
        }
        Update: {
          base_cents?: number
          bill_share_id?: string
          order_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_share_lines_bill_share_id_fkey"
            columns: ["bill_share_id"]
            isOneToOne: false
            referencedRelation: "bill_shares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_share_lines_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_shares: {
        Row: {
          amount_cents: number
          base_cents: number
          committed_by: string | null
          coupon_discount_cents: number
          coupon_id: string | null
          created_at: string
          fee_waived_at: string | null
          fee_waived_by: string | null
          fee_waived_reason: string | null
          id: string
          idempotency_key: string | null
          mode: Database["public"]["Enums"]["noowe_split_mode"]
          paid_at: string | null
          participant_id: string | null
          payer_user_id: string | null
          payment_id: string | null
          restaurant_id: string
          round_no: number
          service_fee_cents: number
          status: Database["public"]["Enums"]["noowe_bill_share_status"]
          table_session_id: string
          tip_cents: number
          tip_recipient_kind:
            | Database["public"]["Enums"]["noowe_tip_allocation"]
            | null
          tip_recipient_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          base_cents: number
          committed_by?: string | null
          coupon_discount_cents?: number
          coupon_id?: string | null
          created_at?: string
          fee_waived_at?: string | null
          fee_waived_by?: string | null
          fee_waived_reason?: string | null
          id?: string
          idempotency_key?: string | null
          mode: Database["public"]["Enums"]["noowe_split_mode"]
          paid_at?: string | null
          participant_id?: string | null
          payer_user_id?: string | null
          payment_id?: string | null
          restaurant_id: string
          round_no?: number
          service_fee_cents: number
          status?: Database["public"]["Enums"]["noowe_bill_share_status"]
          table_session_id: string
          tip_cents?: number
          tip_recipient_kind?:
            | Database["public"]["Enums"]["noowe_tip_allocation"]
            | null
          tip_recipient_user_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          base_cents?: number
          committed_by?: string | null
          coupon_discount_cents?: number
          coupon_id?: string | null
          created_at?: string
          fee_waived_at?: string | null
          fee_waived_by?: string | null
          fee_waived_reason?: string | null
          id?: string
          idempotency_key?: string | null
          mode?: Database["public"]["Enums"]["noowe_split_mode"]
          paid_at?: string | null
          participant_id?: string | null
          payer_user_id?: string | null
          payment_id?: string | null
          restaurant_id?: string
          round_no?: number
          service_fee_cents?: number
          status?: Database["public"]["Enums"]["noowe_bill_share_status"]
          table_session_id?: string
          tip_cents?: number
          tip_recipient_kind?:
            | Database["public"]["Enums"]["noowe_tip_allocation"]
            | null
          tip_recipient_user_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_shares_committed_by_fkey"
            columns: ["committed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_fee_waived_by_fkey"
            columns: ["fee_waived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "table_session_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_payer_user_id_fkey"
            columns: ["payer_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_shares_tip_recipient_user_id_fkey"
            columns: ["tip_recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_split_plans: {
        Row: {
          base_cents: number
          created_at: string
          created_by: string
          fee_cents: number
          id: string
          idempotency_key: string
          item_ids: string[] | null
          restaurant_id: string
          split_mode: Database["public"]["Enums"]["noowe_split_mode"]
          status: string
          table_session_id: string
          tip_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_cents: number
          created_at?: string
          created_by: string
          fee_cents: number
          id?: string
          idempotency_key: string
          item_ids?: string[] | null
          restaurant_id: string
          split_mode: Database["public"]["Enums"]["noowe_split_mode"]
          status?: string
          table_session_id: string
          tip_cents: number
          updated_at?: string
        }
        Update: {
          base_cents?: number
          created_at?: string
          created_by?: string
          fee_cents?: number
          id?: string
          idempotency_key?: string
          item_ids?: string[] | null
          restaurant_id?: string
          split_mode?: Database["public"]["Enums"]["noowe_split_mode"]
          status?: string
          table_session_id?: string
          tip_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bill_split_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_split_plans_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_split_plans_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          amount_cents: number | null
          category: string
          created_at: string
          description: string
          due_date: string
          id: string
          is_recurring: boolean
          paid_date: string | null
          recurrence: string | null
          restaurant_id: string
          status: string
          supplier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          category: string
          created_at: string
          description: string
          due_date: string
          id?: string
          is_recurring: boolean
          paid_date?: string | null
          recurrence?: string | null
          restaurant_id: string
          status: string
          supplier?: string | null
          updated_at: string
        }
        Update: {
          amount_cents?: number | null
          category?: string
          created_at?: string
          description?: string
          due_date?: string
          id?: string
          is_recurring?: boolean
          paid_date?: string | null
          recurrence?: string | null
          restaurant_id?: string
          status?: string
          supplier?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      biometric_tokens: {
        Row: {
          biometric_type: string
          created_at: string
          device_id: string
          expires_at: string
          id: string
          ip_address: string | null
          is_revoked: boolean
          last_used_at: string | null
          platform: string | null
          public_key: string | null
          revoke_reason: string | null
          revoked_at: string | null
          token_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          biometric_type: string
          created_at: string
          device_id: string
          expires_at: string
          id?: string
          ip_address?: string | null
          is_revoked: boolean
          last_used_at?: string | null
          platform?: string | null
          public_key?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          token_hash: string
          updated_at: string
          user_id: string
        }
        Update: {
          biometric_type?: string
          created_at?: string
          device_id?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          is_revoked?: boolean
          last_used_at?: string | null
          platform?: string | null
          public_key?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          token_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capacity_requests: {
        Row: {
          capacity_at_request: number
          consumed_at: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          decision_reason:
            | Database["public"]["Enums"]["noowe_capacity_decision_reason"]
            | null
          expires_at: string
          id: string
          occupied_seats_at_request: number
          payload: NonNullable<Json>
          request_kind: string
          requested_user_id: string
          restaurant_id: string
          seat_count: number
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          source: string
          source_invite_id: string | null
          status: Database["public"]["Enums"]["noowe_capacity_request_status"]
          table_id: string
          table_session_id: string | null
          trigger_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity_at_request: number
          consumed_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?:
            | Database["public"]["Enums"]["noowe_capacity_decision_reason"]
            | null
          expires_at: string
          id?: string
          occupied_seats_at_request: number
          payload?: NonNullable<Json>
          request_kind?: string
          requested_user_id: string
          restaurant_id: string
          seat_count?: number
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          source: string
          source_invite_id?: string | null
          status?: Database["public"]["Enums"]["noowe_capacity_request_status"]
          table_id: string
          table_session_id?: string | null
          trigger_reason?: string | null
          updated_at?: string
        }
        Update: {
          capacity_at_request?: number
          consumed_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?:
            | Database["public"]["Enums"]["noowe_capacity_decision_reason"]
            | null
          expires_at?: string
          id?: string
          occupied_seats_at_request?: number
          payload?: NonNullable<Json>
          request_kind?: string
          requested_user_id?: string
          restaurant_id?: string
          seat_count?: number
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          source?: string
          source_invite_id?: string | null
          status?: Database["public"]["Enums"]["noowe_capacity_request_status"]
          table_id?: string
          table_session_id?: string | null
          trigger_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "capacity_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_requests_requested_user_id_fkey"
            columns: ["requested_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_requests_source_invite_fk"
            columns: ["source_invite_id"]
            isOneToOne: false
            referencedRelation: "table_session_user_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_requests_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_requests_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_register_movements: {
        Row: {
          actor_id: string | null
          amount_cents: number
          before_opening: boolean
          created_at: string
          created_by: string
          description: string | null
          due_cents: number | null
          gateway_transaction_id: string | null
          id: string
          is_cash: boolean
          order_id: string | null
          session_id: string
          staff_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          amount_cents: number
          before_opening?: boolean
          created_at: string
          created_by: string
          description?: string | null
          due_cents?: number | null
          gateway_transaction_id?: string | null
          id?: string
          is_cash: boolean
          order_id?: string | null
          session_id: string
          staff_id?: string | null
          type: string
        }
        Update: {
          actor_id?: string | null
          amount_cents?: number
          before_opening?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          due_cents?: number | null
          gateway_transaction_id?: string | null
          id?: string
          is_cash?: boolean
          order_id?: string | null
          session_id?: string
          staff_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_register_movements_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_movements_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_movements_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_register_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closed_by_id: string | null
          closing_notes: string | null
          counted_cents: number | null
          difference_cents: number | null
          expected_cents: number
          id: string
          needs_owner_review: boolean
          opened_at: string
          opened_by: string
          opened_by_id: string | null
          opening_cents: number
          operational_day_id: string | null
          restaurant_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closed_by_id?: string | null
          closing_notes?: string | null
          counted_cents?: number | null
          difference_cents?: number | null
          expected_cents: number
          id?: string
          needs_owner_review?: boolean
          opened_at: string
          opened_by: string
          opened_by_id?: string | null
          opening_cents: number
          operational_day_id?: string | null
          restaurant_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closed_by_id?: string | null
          closing_notes?: string | null
          counted_cents?: number | null
          difference_cents?: number | null
          expected_cents?: number
          id?: string
          needs_owner_review?: boolean
          opened_at?: string
          opened_by?: string
          opened_by_id?: string | null
          opening_cents?: number
          operational_day_id?: string | null
          restaurant_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_register_sessions_closed_by_id_fkey"
            columns: ["closed_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_sessions_opened_by_id_fkey"
            columns: ["opened_by_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_sessions_operational_day_id_fkey"
            columns: ["operational_day_id"]
            isOneToOne: false
            referencedRelation: "operational_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_register_sessions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      casual_dining_family_loyalty: {
        Row: {
          created_at: string
          id: string
          restaurant_id: string
          tier: string
          updated_at: string
          user_id: string
          visit_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          restaurant_id: string
          tier?: string
          updated_at?: string
          user_id: string
          visit_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          restaurant_id?: string
          tier?: string
          updated_at?: string
          user_id?: string
          visit_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "casual_dining_family_loyalty_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "casual_dining_family_loyalty_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      casual_dining_receipts: {
        Row: {
          cashback_cents: number | null
          created_at: string
          customer_id: string | null
          discount_cents: number | null
          discount_reason: string | null
          family_tier: string | null
          family_visit_count: number | null
          gateway_transaction_id: string
          id: string
          items: NonNullable<Json>
          number: number
          order_id: string | null
          payment_method: string
          points_awarded: number
          restaurant_id: string
          service_fee_cents: number | null
          service_fee_percent: number
          subtotal_cents: number | null
          table_session_id: string | null
          tip_cents: number | null
          total_cents: number | null
        }
        ComputedFields: never
        Insert: {
          cashback_cents?: number | null
          created_at?: string
          customer_id?: string | null
          discount_cents?: number | null
          discount_reason?: string | null
          family_tier?: string | null
          family_visit_count?: number | null
          gateway_transaction_id: string
          id?: string
          items?: NonNullable<Json>
          number?: number
          order_id?: string | null
          payment_method: string
          points_awarded?: number
          restaurant_id: string
          service_fee_cents?: number | null
          service_fee_percent?: number
          subtotal_cents?: number | null
          table_session_id?: string | null
          tip_cents?: number | null
          total_cents?: number | null
        }
        Update: {
          cashback_cents?: number | null
          created_at?: string
          customer_id?: string | null
          discount_cents?: number | null
          discount_reason?: string | null
          family_tier?: string | null
          family_visit_count?: number | null
          gateway_transaction_id?: string
          id?: string
          items?: NonNullable<Json>
          number?: number
          order_id?: string | null
          payment_method?: string
          points_awarded?: number
          restaurant_id?: string
          service_fee_cents?: number | null
          service_fee_percent?: number
          subtotal_cents?: number | null
          table_session_id?: string | null
          tip_cents?: number | null
          total_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "casual_dining_receipts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "casual_dining_receipts_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "casual_dining_receipts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "casual_dining_receipts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "casual_dining_receipts_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      club_birthday_entries: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          birth_date: string
          companions_allowed: number
          companions_registered: number
          created_at: string
          credit_amount: number
          discount_percentage: number | null
          document_number: string
          document_photo_url: string | null
          document_type: string
          event_date: string
          free_entry: boolean
          id: string
          name: string | null
          qr_code: string
          rejection_reason: string | null
          restaurant_id: string
          status: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          birth_date: string
          companions_allowed: number
          companions_registered: number
          created_at: string
          credit_amount: number
          discount_percentage?: number | null
          document_number: string
          document_photo_url?: string | null
          document_type: string
          event_date: string
          free_entry: boolean
          id?: string
          name?: string | null
          qr_code: string
          rejection_reason?: string | null
          restaurant_id: string
          status: string
          updated_at: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          birth_date?: string
          companions_allowed?: number
          companions_registered?: number
          created_at?: string
          credit_amount?: number
          discount_percentage?: number | null
          document_number?: string
          document_photo_url?: string | null
          document_type?: string
          event_date?: string
          free_entry?: boolean
          id?: string
          name?: string | null
          qr_code?: string
          rejection_reason?: string | null
          restaurant_id?: string
          status?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      club_check_in_outs: {
        Row: {
          check_in_at: string
          check_out_at: string | null
          created_at: string
          entry_id: string | null
          id: string
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          check_in_at: string
          check_out_at?: string | null
          created_at: string
          entry_id?: string | null
          id?: string
          restaurant_id: string
          user_id: string
        }
        Update: {
          check_in_at?: string
          check_out_at?: string | null
          created_at?: string
          entry_id?: string | null
          id?: string
          restaurant_id?: string
          user_id?: string
        }
        Relationships: []
      }
      club_entries: {
        Row: {
          created_at: string
          credit_amount: number
          event_date: string
          id: string
          metadata: Json | null
          purchase_type: string
          qr_code: string
          quantity: number
          restaurant_id: string
          status: string
          total_price: number
          transaction_id: string | null
          unit_price: number
          updated_at: string
          used_at: string | null
          user_id: string
          variation_id: string
          variation_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at: string
          credit_amount: number
          event_date: string
          id?: string
          metadata?: Json | null
          purchase_type: string
          qr_code: string
          quantity: number
          restaurant_id: string
          status: string
          total_price: number
          transaction_id?: string | null
          unit_price: number
          updated_at: string
          used_at?: string | null
          user_id: string
          variation_id: string
          variation_name?: string | null
        }
        Update: {
          created_at?: string
          credit_amount?: number
          event_date?: string
          id?: string
          metadata?: Json | null
          purchase_type?: string
          qr_code?: string
          quantity?: number
          restaurant_id?: string
          status?: string
          total_price?: number
          transaction_id?: string | null
          unit_price?: number
          updated_at?: string
          used_at?: string | null
          user_id?: string
          variation_id?: string
          variation_name?: string | null
        }
        Relationships: []
      }
      cook_stations: {
        Row: {
          created_at: string
          description: string | null
          display_color: string | null
          display_name: string | null
          display_order: number
          emoji: string | null
          id: string
          is_active: boolean
          kds_label: string | null
          late_threshold_minutes: number
          name: string
          printer_ip: string | null
          restaurant_id: string
          station_type: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_color?: string | null
          display_name?: string | null
          display_order?: number
          emoji?: string | null
          id?: string
          is_active?: boolean
          kds_label?: string | null
          late_threshold_minutes?: number
          name: string
          printer_ip?: string | null
          restaurant_id: string
          station_type?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_color?: string | null
          display_name?: string | null
          display_order?: number
          emoji?: string | null
          id?: string
          is_active?: boolean
          kds_label?: string | null
          late_threshold_minutes?: number
          name?: string
          printer_ip?: string | null
          restaurant_id?: string
          station_type?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      counter_qr_codes: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          label: string
          qr_code_data: string
          restaurant_id: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          qr_code_data: string
          restaurant_id: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          qr_code_data?: string
          restaurant_id?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "counter_qr_codes_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_feedback: {
        Row: {
          collected_at: string
          collected_by: string
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          note: string | null
          rating: number | null
          restaurant_id: string
          sentiment: string
          service_stage: string
          table_id: string | null
          table_session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collected_at?: string
          collected_by: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          note?: string | null
          rating?: number | null
          restaurant_id: string
          sentiment: string
          service_stage?: string
          table_id?: string | null
          table_session_id?: string | null
          updated_at?: string
        }
        Update: {
          collected_at?: string
          collected_by?: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          note?: string | null
          rating?: number | null
          restaurant_id?: string
          sentiment?: string
          service_stage?: string
          table_id?: string | null
          table_session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_feedback_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: true
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_profiles: {
        Row: {
          avg_ticket_cents: number | null
          birthday: string | null
          created_at: string
          dietary_preferences: string
          favorite_items: string
          id: string
          last_visit_at: string | null
          notes: string | null
          restaurant_id: string
          segment: string
          total_spent_cents: number | null
          total_visits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_ticket_cents?: number | null
          birthday?: string | null
          created_at: string
          dietary_preferences: string
          favorite_items: string
          id?: string
          last_visit_at?: string | null
          notes?: string | null
          restaurant_id: string
          segment: string
          total_spent_cents?: number | null
          total_visits: number
          updated_at: string
          user_id: string
        }
        Update: {
          avg_ticket_cents?: number | null
          birthday?: string | null
          created_at?: string
          dietary_preferences?: string
          favorite_items?: string
          id?: string
          last_visit_at?: string | null
          notes?: string | null
          restaurant_id?: string
          segment?: string
          total_spent_cents?: number | null
          total_visits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      delivery_settlements: {
        Row: {
          actual_received: number | null
          commission_amount: number
          created_at: string
          difference: number | null
          expected_net: number
          gross_amount: number
          id: string
          order_count: number
          platform: string
          restaurant_id: string
          settlement_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actual_received?: number | null
          commission_amount: number
          created_at: string
          difference?: number | null
          expected_net: number
          gross_amount: number
          id?: string
          order_count: number
          platform: string
          restaurant_id: string
          settlement_date: string
          status: string
        }
        Update: {
          actual_received?: number | null
          commission_amount?: number
          created_at?: string
          difference?: number | null
          expected_net?: number
          gross_amount?: number
          id?: string
          order_count?: number
          platform?: string
          restaurant_id?: string
          settlement_date?: string
          status?: string
        }
        Relationships: []
      }
      demo_feedback: {
        Row: {
          active_role: string | null
          created_at: string
          demo_step: string | null
          description: string | null
          email: string | null
          feedback_type: string
          id: string
          journey_step: string | null
          page_route: string | null
          rating: number | null
          recent_actions: Json | null
          viewport_mode: string | null
        }
        ComputedFields: never
        Insert: {
          active_role?: string | null
          created_at?: string
          demo_step?: string | null
          description?: string | null
          email?: string | null
          feedback_type?: string
          id?: string
          journey_step?: string | null
          page_route?: string | null
          rating?: number | null
          recent_actions?: Json | null
          viewport_mode?: string | null
        }
        Update: {
          active_role?: string | null
          created_at?: string
          demo_step?: string | null
          description?: string | null
          email?: string | null
          feedback_type?: string
          id?: string
          journey_step?: string | null
          page_route?: string | null
          rating?: number | null
          recent_actions?: Json | null
          viewport_mode?: string | null
        }
        Relationships: []
      }
      demo_leads: {
        Row: {
          access_code: string
          created_at: string
          email: string
          id: string
          name: string
          phone: string | null
          restaurant: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          access_code: string
          created_at?: string
          email: string
          id?: string
          name: string
          phone?: string | null
          restaurant: string
          verified?: boolean
        }
        Update: {
          access_code?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string | null
          restaurant?: string
          verified?: boolean
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          created_at: string
          device_info: NonNullable<Json>
          id: string
          is_active: boolean
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_info?: NonNullable<Json>
          id?: string
          is_active?: boolean
          last_seen_at?: string
          platform: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: NonNullable<Json>
          id?: string
          is_active?: boolean
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      domain_events: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          idempotency_key: string
          payload: NonNullable<Json>
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          idempotency_key: string
          payload?: NonNullable<Json>
          restaurant_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string
          payload?: NonNullable<Json>
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      drink_recipes: {
        Row: {
          base_spirit: string | null
          category: string
          created_at: string
          description: string | null
          difficulty: string
          estimated_cost: number | null
          garnish: string | null
          glass_type: string
          id: string
          image_url: string | null
          ingredients: string
          is_active: boolean
          margin_percentage: number | null
          name: string
          preparation_time_minutes: number
          price: number
          restaurant_id: string | null
          serving_temp: string
          steps: string
          tags: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_spirit?: string | null
          category: string
          created_at: string
          description?: string | null
          difficulty: string
          estimated_cost?: number | null
          garnish?: string | null
          glass_type: string
          id?: string
          image_url?: string | null
          ingredients: string
          is_active: boolean
          margin_percentage?: number | null
          name: string
          preparation_time_minutes: number
          price: number
          restaurant_id?: string | null
          serving_temp: string
          steps: string
          tags?: string | null
          updated_at: string
        }
        Update: {
          base_spirit?: string | null
          category?: string
          created_at?: string
          description?: string | null
          difficulty?: string
          estimated_cost?: number | null
          garnish?: string | null
          glass_type?: string
          id?: string
          image_url?: string | null
          ingredients?: string
          is_active?: boolean
          margin_percentage?: number | null
          name?: string
          preparation_time_minutes?: number
          price?: number
          restaurant_id?: string | null
          serving_temp?: string
          steps?: string
          tags?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      edge_rate_limits: {
        Row: {
          key: string
          request_count: number
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          key: string
          request_count?: number
          updated_at?: string
          window_start?: string
        }
        Update: {
          key?: string
          request_count?: number
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      external_menu_mappings: {
        Row: {
          created_at: string
          external_item_id: string
          external_item_name: string
          id: string
          internal_menu_item_id: string
          is_active: boolean
          platform: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          external_item_id: string
          external_item_name: string
          id?: string
          internal_menu_item_id: string
          is_active: boolean
          platform: string
          restaurant_id: string
          updated_at: string
        }
        Update: {
          created_at?: string
          external_item_id?: string
          external_item_name?: string
          id?: string
          internal_menu_item_id?: string
          is_active?: boolean
          platform?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          restaurant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          restaurant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          restaurant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          amount_cents: number | null
          category: string
          description: string | null
          id: string
          metadata: Json | null
          reference_id: string | null
          reference_type: string | null
          restaurant_id: string
          transaction_date: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          category: string
          description?: string | null
          id?: string
          metadata?: Json | null
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id: string
          transaction_date: string
          type: string
          updated_at: string
        }
        Update: {
          amount_cents?: number | null
          category?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id?: string
          transaction_date?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      fire_schedules: {
        Row: {
          actual_ready_at: string | null
          course: string | null
          created_at: string
          expected_ready_at: string | null
          fire_at: string | null
          fire_mode: string
          fired: boolean
          id: string
          order_id: string
          order_item_id: string
          station_id: string
        }
        ComputedFields: never
        Insert: {
          actual_ready_at?: string | null
          course?: string | null
          created_at: string
          expected_ready_at?: string | null
          fire_at?: string | null
          fire_mode: string
          fired: boolean
          id?: string
          order_id: string
          order_item_id: string
          station_id: string
        }
        Update: {
          actual_ready_at?: string | null
          course?: string | null
          created_at?: string
          expected_ready_at?: string | null
          fire_at?: string | null
          fire_mode?: string
          fired?: boolean
          id?: string
          order_id?: string
          order_item_id?: string
          station_id?: string
        }
        Relationships: []
      }
      fiscal_configs: {
        Row: {
          cnpj: string
          created_at: string
          endereco: NonNullable<Json>
          environment: string
          fiscal_provider: string
          focus_token_secret_id: string | null
          id: string
          ie: string | null
          is_active: boolean
          nome_fantasia: string | null
          razao_social: string
          regime_tributario: string
          restaurant_id: string
          service_fee_in_document: boolean
          state_code: string
          tax_defaults: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cnpj: string
          created_at?: string
          endereco?: NonNullable<Json>
          environment?: string
          fiscal_provider?: string
          focus_token_secret_id?: string | null
          id?: string
          ie?: string | null
          is_active?: boolean
          nome_fantasia?: string | null
          razao_social: string
          regime_tributario: string
          restaurant_id: string
          service_fee_in_document?: boolean
          state_code: string
          tax_defaults?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          cnpj?: string
          created_at?: string
          endereco?: NonNullable<Json>
          environment?: string
          fiscal_provider?: string
          focus_token_secret_id?: string | null
          id?: string
          ie?: string | null
          is_active?: boolean
          nome_fantasia?: string | null
          razao_social?: string
          regime_tributario?: string
          restaurant_id?: string
          service_fee_in_document?: boolean
          state_code?: string
          tax_defaults?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_configs_restaurant_fk"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_documents: {
        Row: {
          access_key: string | null
          attempts: number
          authorized_at: string | null
          cancel_attempts: number
          cancel_claimed_at: string | null
          cancel_error: string | null
          cancel_next_attempt_at: string | null
          cancel_reason: string | null
          cancel_status: string | null
          cancelled_at: string | null
          claimed_at: string | null
          consult_url: string | null
          contingency: boolean
          created_at: string
          danfe_url: string | null
          environment: string | null
          error_code: string | null
          error_message: string | null
          external_ref: string
          id: string
          next_attempt_at: string
          number: number | null
          order_id: string | null
          protocol: string | null
          provider: string
          provider_ref: string | null
          qr_code_url: string | null
          refund_review_at: string | null
          refund_review_cents: number
          refund_review_reason: string | null
          restaurant_id: string
          series: number | null
          snapshot: NonNullable<Json>
          status: string
          table_session_id: string | null
          total_cents: number
          type: string
          updated_at: string
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          access_key?: string | null
          attempts?: number
          authorized_at?: string | null
          cancel_attempts?: number
          cancel_claimed_at?: string | null
          cancel_error?: string | null
          cancel_next_attempt_at?: string | null
          cancel_reason?: string | null
          cancel_status?: string | null
          cancelled_at?: string | null
          claimed_at?: string | null
          consult_url?: string | null
          contingency?: boolean
          created_at?: string
          danfe_url?: string | null
          environment?: string | null
          error_code?: string | null
          error_message?: string | null
          external_ref: string
          id?: string
          next_attempt_at?: string
          number?: number | null
          order_id?: string | null
          protocol?: string | null
          provider?: string
          provider_ref?: string | null
          qr_code_url?: string | null
          refund_review_at?: string | null
          refund_review_cents?: number
          refund_review_reason?: string | null
          restaurant_id: string
          series?: number | null
          snapshot?: NonNullable<Json>
          status?: string
          table_session_id?: string | null
          total_cents?: number
          type?: string
          updated_at?: string
          xml_url?: string | null
        }
        Update: {
          access_key?: string | null
          attempts?: number
          authorized_at?: string | null
          cancel_attempts?: number
          cancel_claimed_at?: string | null
          cancel_error?: string | null
          cancel_next_attempt_at?: string | null
          cancel_reason?: string | null
          cancel_status?: string | null
          cancelled_at?: string | null
          claimed_at?: string | null
          consult_url?: string | null
          contingency?: boolean
          created_at?: string
          danfe_url?: string | null
          environment?: string | null
          error_code?: string | null
          error_message?: string | null
          external_ref?: string
          id?: string
          next_attempt_at?: string
          number?: number | null
          order_id?: string | null
          protocol?: string | null
          provider?: string
          provider_ref?: string | null
          qr_code_url?: string | null
          refund_review_at?: string | null
          refund_review_cents?: number
          refund_review_reason?: string | null
          restaurant_id?: string
          series?: number | null
          snapshot?: NonNullable<Json>
          status?: string
          table_session_id?: string | null
          total_cents?: number
          type?: string
          updated_at?: string
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_documents_order_fk"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_restaurant_fk"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiscal_documents_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_alerts: {
        Row: {
          alert_type: string
          created_at: string
          details: NonNullable<Json>
          id: string
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at: string
          details: NonNullable<Json>
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          status: string
          updated_at: string
          user_id: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gateway_configs: {
        Row: {
          created_at: string
          credentials: Json | null
          gateway_type: string | null
          id: string
          is_active: boolean
          merchant_name: string | null
          pix_key: string | null
          provider: string
          restaurant_id: string
          settings: Json | null
          supported_methods: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          credentials?: Json | null
          gateway_type?: string | null
          id?: string
          is_active: boolean
          merchant_name?: string | null
          pix_key?: string | null
          provider: string
          restaurant_id: string
          settings?: Json | null
          supported_methods?: Json | null
          updated_at: string
        }
        Update: {
          created_at?: string
          credentials?: Json | null
          gateway_type?: string | null
          id?: string
          is_active?: boolean
          merchant_name?: string | null
          pix_key?: string | null
          provider?: string
          restaurant_id?: string
          settings?: Json | null
          supported_methods?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      gateway_transactions: {
        Row: {
          amount_cents: number
          bill_share_id: string | null
          checkout_url: string | null
          confirmed_at: string | null
          convenience_cents: number
          correlation_id: string | null
          created_at: string
          customer_id: string | null
          error_code: string | null
          error_message: string | null
          expires_at: string | null
          external_id: string | null
          id: string
          idempotency_key: string
          last_error: string | null
          metadata: Json | null
          order_id: string | null
          payment_account_id: string | null
          payment_method: string
          pix_payload: string | null
          platform_fee_cents: number | null
          provider: string
          provider_ref: string | null
          purpose: Database["public"]["Enums"]["noowe_payment_purpose"]
          refund_requested_at: string | null
          refunded_amount_cents: number
          restaurant_id: string
          status: string
          table_session_id: string | null
          tip_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          bill_share_id?: string | null
          checkout_url?: string | null
          confirmed_at?: string | null
          convenience_cents?: number
          correlation_id?: string | null
          created_at: string
          customer_id?: string | null
          error_code?: string | null
          error_message?: string | null
          expires_at?: string | null
          external_id?: string | null
          id?: string
          idempotency_key: string
          last_error?: string | null
          metadata?: Json | null
          order_id?: string | null
          payment_account_id?: string | null
          payment_method: string
          pix_payload?: string | null
          platform_fee_cents?: number | null
          provider: string
          provider_ref?: string | null
          purpose?: Database["public"]["Enums"]["noowe_payment_purpose"]
          refund_requested_at?: string | null
          refunded_amount_cents?: number
          restaurant_id: string
          status: string
          table_session_id?: string | null
          tip_cents?: number
          updated_at: string
        }
        Update: {
          amount_cents?: number
          bill_share_id?: string | null
          checkout_url?: string | null
          confirmed_at?: string | null
          convenience_cents?: number
          correlation_id?: string | null
          created_at?: string
          customer_id?: string | null
          error_code?: string | null
          error_message?: string | null
          expires_at?: string | null
          external_id?: string | null
          id?: string
          idempotency_key?: string
          last_error?: string | null
          metadata?: Json | null
          order_id?: string | null
          payment_account_id?: string | null
          payment_method?: string
          pix_payload?: string | null
          platform_fee_cents?: number | null
          provider?: string
          provider_ref?: string | null
          purpose?: Database["public"]["Enums"]["noowe_payment_purpose"]
          refund_requested_at?: string | null
          refunded_amount_cents?: number
          restaurant_id?: string
          status?: string
          table_session_id?: string | null
          tip_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_transactions_bill_share_fk"
            columns: ["bill_share_id"]
            isOneToOne: false
            referencedRelation: "bill_shares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_transactions_payment_account_id_fkey"
            columns: ["payment_account_id"]
            isOneToOne: false
            referencedRelation: "restaurant_payment_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_transactions_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_list_entries: {
        Row: {
          created_at: string
          event_date: string
          id: string
          name: string
          party_size: number
          promoter_id: string | null
          qr_code: string
          restaurant_id: string
          status: string
          updated_at: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          event_date: string
          id?: string
          name: string
          party_size: number
          promoter_id?: string | null
          qr_code: string
          restaurant_id: string
          status: string
          updated_at: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_date?: string
          id?: string
          name?: string
          party_size?: number
          promoter_id?: string | null
          qr_code?: string
          restaurant_id?: string
          status?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      happy_hour_schedules: {
        Row: {
          applies_to: string
          category_ids: string | null
          created_at: string
          days: string
          description: string | null
          discount_type: string
          discount_value: number
          end_time: string
          id: string
          is_active: boolean
          item_ids: string | null
          name: string
          restaurant_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to: string
          category_ids?: string | null
          created_at: string
          days: string
          description?: string | null
          discount_type: string
          discount_value: number
          end_time: string
          id?: string
          is_active: boolean
          item_ids?: string | null
          name: string
          restaurant_id: string
          start_time: string
          updated_at: string
        }
        Update: {
          applies_to?: string
          category_ids?: string | null
          created_at?: string
          days?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          end_time?: string
          id?: string
          is_active?: boolean
          item_ids?: string | null
          name?: string
          restaurant_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      ingredient_prices: {
        Row: {
          created_at: string
          effective_date: string
          id: string
          ingredient_id: string
          price_per_unit: number
          supplier: string | null
        }
        ComputedFields: never
        Insert: {
          created_at: string
          effective_date: string
          id?: string
          ingredient_id: string
          price_per_unit: number
          supplier?: string | null
        }
        Update: {
          created_at?: string
          effective_date?: string
          id?: string
          ingredient_id?: string
          price_per_unit?: number
          supplier?: string | null
        }
        Relationships: []
      }
      ingredient_suppliers: {
        Row: {
          created_at: string
          id: string
          ingredient_id: string
          is_preferred: boolean
          last_price: number | null
          notes: string | null
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          id?: string
          ingredient_id: string
          is_preferred: boolean
          last_price?: number | null
          notes?: string | null
          supplier_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ingredient_id?: string
          is_preferred?: boolean
          last_price?: number | null
          notes?: string | null
          supplier_id?: string
        }
        Relationships: []
      }
      ingredients: {
        Row: {
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          restaurant_id: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at: string
          id?: string
          is_active: boolean
          name: string
          restaurant_id: string
          unit: string
          updated_at: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          restaurant_id?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_count_items: {
        Row: {
          count_id: string
          counted_quantity: number | null
          deviation: number | null
          deviation_value: number | null
          id: string
          ingredient_id: string
          ingredient_name: string
          is_counted: boolean
          stock_item_id: string
          system_quantity: number
          unit: string
        }
        ComputedFields: never
        Insert: {
          count_id: string
          counted_quantity?: number | null
          deviation?: number | null
          deviation_value?: number | null
          id?: string
          ingredient_id: string
          ingredient_name: string
          is_counted: boolean
          stock_item_id: string
          system_quantity: number
          unit: string
        }
        Update: {
          count_id?: string
          counted_quantity?: number | null
          deviation?: number | null
          deviation_value?: number | null
          id?: string
          ingredient_id?: string
          ingredient_name?: string
          is_counted?: boolean
          stock_item_id?: string
          system_quantity?: number
          unit?: string
        }
        Relationships: []
      }
      inventory_counts: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          id: string
          notes: string | null
          restaurant_id: string
          started_at: string
          started_by: string
          status: string
          total_deviation_value: number | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          id?: string
          notes?: string | null
          restaurant_id: string
          started_at: string
          started_by: string
          status?: string
          total_deviation_value?: number | null
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          id?: string
          notes?: string | null
          restaurant_id?: string
          started_at?: string
          started_by?: string
          status?: string
          total_deviation_value?: number | null
        }
        Relationships: []
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          current_level: number
          id: string
          is_active: boolean
          last_restocked_at: string | null
          max_level: number | null
          min_level: number
          name: string
          notes: string | null
          restaurant_id: string
          supplier: string | null
          unit: string
          unit_cost: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at: string
          current_level: number
          id?: string
          is_active: boolean
          last_restocked_at?: string | null
          max_level?: number | null
          min_level: number
          name: string
          notes?: string | null
          restaurant_id: string
          supplier?: string | null
          unit: string
          unit_cost?: number | null
          updated_at: string
        }
        Update: {
          category?: string
          created_at?: string
          current_level?: number
          id?: string
          is_active?: boolean
          last_restocked_at?: string | null
          max_level?: number | null
          min_level?: number
          name?: string
          notes?: string | null
          restaurant_id?: string
          supplier?: string | null
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      kds_brain_configs: {
        Row: {
          auto_accept_delivery: boolean
          auto_routing: boolean | null
          batch_cooking: boolean | null
          course_gap_minutes: number
          course_gap_mode: string
          created_at: string
          default_prep_minutes: number | null
          delivery_buffer_minutes: number
          fire_order_enabled: boolean | null
          id: string
          kds_screens: number | null
          priority_alerts: boolean | null
          restaurant_id: string
          sound_enabled: boolean
          sound_volume: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_accept_delivery?: boolean
          auto_routing?: boolean | null
          batch_cooking?: boolean | null
          course_gap_minutes?: number
          course_gap_mode?: string
          created_at: string
          default_prep_minutes?: number | null
          delivery_buffer_minutes?: number
          fire_order_enabled?: boolean | null
          id?: string
          kds_screens?: number | null
          priority_alerts?: boolean | null
          restaurant_id: string
          sound_enabled?: boolean
          sound_volume?: number
          updated_at: string
        }
        Update: {
          auto_accept_delivery?: boolean
          auto_routing?: boolean | null
          batch_cooking?: boolean | null
          course_gap_minutes?: number
          course_gap_mode?: string
          created_at?: string
          default_prep_minutes?: number | null
          delivery_buffer_minutes?: number
          fire_order_enabled?: boolean | null
          id?: string
          kds_screens?: number | null
          priority_alerts?: boolean | null
          restaurant_id?: string
          sound_enabled?: boolean
          sound_volume?: number
          updated_at?: string
        }
        Relationships: []
      }
      kds_signals: {
        Row: {
          changed_at: string
          order_id: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          order_id: string
          restaurant_id: string
        }
        Update: {
          changed_at?: string
          order_id?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kds_signals_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kds_signals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      kid_activities: {
        Row: {
          activity_key: string
          created_at: string
          display_order: number
          icon: string
          id: string
          status: string
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_key: string
          created_at?: string
          display_order?: number
          icon: string
          id?: string
          status?: string
          subtitle: string
          title: string
          updated_at?: string
        }
        Update: {
          activity_key?: string
          created_at?: string
          display_order?: number
          icon?: string
          id?: string
          status?: string
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      leave_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          end_date: string
          id: string
          leave_type: string
          reason: string | null
          rejection_reason: string | null
          restaurant_id: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at: string
          end_date: string
          id?: string
          leave_type: string
          reason?: string | null
          rejection_reason?: string | null
          restaurant_id: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          end_date?: string
          id?: string
          leave_type?: string
          reason?: string | null
          rejection_reason?: string | null
          restaurant_id?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lineup_slots: {
        Row: {
          artist_name: string
          artist_type: string
          created_at: string
          display_order: number
          end_time: string
          genre: string | null
          id: string
          is_headliner: boolean
          lineup_id: string
          photo_url: string | null
          stage: string | null
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist_name: string
          artist_type: string
          created_at: string
          display_order: number
          end_time: string
          genre?: string | null
          id?: string
          is_headliner: boolean
          lineup_id: string
          photo_url?: string | null
          stage?: string | null
          start_time: string
          updated_at: string
        }
        Update: {
          artist_name?: string
          artist_type?: string
          created_at?: string
          display_order?: number
          end_time?: string
          genre?: string | null
          id?: string
          is_headliner?: boolean
          lineup_id?: string
          photo_url?: string | null
          stage?: string | null
          start_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      lineups: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string | null
          event_date: string
          event_name: string | null
          id: string
          is_active: boolean
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at: string
          description?: string | null
          event_date: string
          event_name?: string | null
          id?: string
          is_active: boolean
          restaurant_id: string
          updated_at: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          event_date?: string
          event_name?: string | null
          id?: string
          is_active?: boolean
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_configs: {
        Row: {
          cashback_enabled: boolean
          cashback_percentage: number
          created_at: string
          id: string
          min_points_for_redemption: number
          points_enabled: boolean
          points_per_real: number
          points_redemption_rate: number
          restaurant_id: string
          tier_gold_min_cents: number
          tier_platinum_min_cents: number
          tier_silver_min_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cashback_enabled: boolean
          cashback_percentage: number
          created_at: string
          id?: string
          min_points_for_redemption: number
          points_enabled: boolean
          points_per_real: number
          points_redemption_rate: number
          restaurant_id: string
          tier_gold_min_cents?: number
          tier_platinum_min_cents?: number
          tier_silver_min_cents?: number
          updated_at: string
        }
        Update: {
          cashback_enabled?: boolean
          cashback_percentage?: number
          created_at?: string
          id?: string
          min_points_for_redemption?: number
          points_enabled?: boolean
          points_per_real?: number
          points_redemption_rate?: number
          restaurant_id?: string
          tier_gold_min_cents?: number
          tier_platinum_min_cents?: number
          tier_silver_min_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_programs: {
        Row: {
          available_rewards: Json | null
          awarded_order_ids: string
          created_at: string
          id: string
          is_active: boolean
          last_visit: string | null
          points: number
          restaurant_id: string
          rewards_claimed: Json | null
          tier: string
          total_spent_cents: number | null
          total_visits: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_rewards?: Json | null
          awarded_order_ids: string
          created_at?: string
          id?: string
          is_active: boolean
          last_visit?: string | null
          points: number
          restaurant_id: string
          rewards_claimed?: Json | null
          tier: string
          total_spent_cents?: number | null
          total_visits: number
          updated_at?: string
          user_id: string
        }
        Update: {
          available_rewards?: Json | null
          awarded_order_ids?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_visit?: string | null
          points?: number
          restaurant_id?: string
          rewards_claimed?: Json | null
          tier?: string
          total_spent_cents?: number | null
          total_visits?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_programs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_programs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          restaurant_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          restaurant_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          restaurant_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_customization_groups: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          max_select: number
          menu_item_id: string
          min_select: number
          name: string
          options: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          id?: string
          is_required: boolean
          max_select: number
          menu_item_id: string
          min_select: number
          name: string
          options: string
          sort_order: number
          updated_at: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          max_select?: number
          menu_item_id?: string
          min_select?: number
          name?: string
          options?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      menu_item_option_groups: {
        Row: {
          created_at: string
          id: string
          max_select: number
          menu_item_id: string
          min_select: number
          name: string
          restaurant_id: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          max_select?: number
          menu_item_id: string
          min_select?: number
          name: string
          restaurant_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          max_select?: number
          menu_item_id?: string
          min_select?: number
          name?: string
          restaurant_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_option_groups_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_option_groups_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_options: {
        Row: {
          created_at: string
          group_id: string
          id: string
          is_available: boolean
          name: string
          price_delta_cents: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          is_available?: boolean
          name: string
          price_delta_cents?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          is_available?: boolean
          name?: string
          price_delta_cents?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_options_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "menu_item_option_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          allergens: Json | null
          calories: number | null
          category_id: string | null
          cfop: string | null
          course: string
          created_at: string
          customizations: Json | null
          description: string | null
          dietary_info: Json | null
          display_order: number
          estimated_prep_minutes: number
          id: string
          image_url: string | null
          is_available: boolean
          is_featured: boolean
          is_kids_friendly: boolean
          is_popular: boolean
          metadata: NonNullable<Json>
          name: string
          ncm: string
          original_price_cents: number | null
          preparation_time: number | null
          price_cents: number
          removable_ingredients: string[]
          restaurant_id: string
          sort_order: number
          station_id: string | null
          updated_at: string
          upsell_item_ids: string[]
        }
        ComputedFields: never
        Insert: {
          allergens?: Json | null
          calories?: number | null
          category_id?: string | null
          cfop?: string | null
          course?: string
          created_at?: string
          customizations?: Json | null
          description?: string | null
          dietary_info?: Json | null
          display_order?: number
          estimated_prep_minutes?: number
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_featured?: boolean
          is_kids_friendly?: boolean
          is_popular?: boolean
          metadata?: NonNullable<Json>
          name: string
          ncm?: string
          original_price_cents?: number | null
          preparation_time?: number | null
          price_cents: number
          removable_ingredients?: string[]
          restaurant_id: string
          sort_order?: number
          station_id?: string | null
          updated_at?: string
          upsell_item_ids?: string[]
        }
        Update: {
          allergens?: Json | null
          calories?: number | null
          category_id?: string | null
          cfop?: string | null
          course?: string
          created_at?: string
          customizations?: Json | null
          description?: string | null
          dietary_info?: Json | null
          display_order?: number
          estimated_prep_minutes?: number
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_featured?: boolean
          is_kids_friendly?: boolean
          is_popular?: boolean
          metadata?: NonNullable<Json>
          name?: string
          ncm?: string
          original_price_cents?: number | null
          preparation_time?: number | null
          price_cents?: number
          removable_ingredients?: string[]
          restaurant_id?: string
          sort_order?: number
          station_id?: string | null
          updated_at?: string
          upsell_item_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          metadata: Json | null
          notification_type: Database["public"]["Enums"]["notifications_notification_type_enum"]
          push_attempts: number
          push_delivery: Json | null
          push_dispatched_at: string | null
          read_at: string | null
          related_id: string | null
          related_type:
            | Database["public"]["Enums"]["notifications_related_type_enum"]
            | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          metadata?: Json | null
          notification_type?: Database["public"]["Enums"]["notifications_notification_type_enum"]
          push_attempts?: number
          push_delivery?: Json | null
          push_dispatched_at?: string | null
          read_at?: string | null
          related_id?: string | null
          related_type?:
            | Database["public"]["Enums"]["notifications_related_type_enum"]
            | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          metadata?: Json | null
          notification_type?: Database["public"]["Enums"]["notifications_notification_type_enum"]
          push_attempts?: number
          push_delivery?: Json | null
          push_dispatched_at?: string | null
          read_at?: string | null
          related_id?: string | null
          related_type?:
            | Database["public"]["Enums"]["notifications_related_type_enum"]
            | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      operational_days: {
        Row: {
          alerted_at: string | null
          business_date: string
          closed_at: string | null
          closed_by: string | null
          created_at: string
          ended_at: string | null
          id: string
          restaurant_id: string
          started_at: string
          status: string
          summary: Json | null
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          business_date: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          restaurant_id: string
          started_at?: string
          status?: string
          summary?: Json | null
        }
        Update: {
          alerted_at?: string | null
          business_date?: string
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          restaurant_id?: string
          started_at?: string
          status?: string
          summary?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "operational_days_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operational_days_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_guests: {
        Row: {
          amount_due_cents: number | null
          amount_paid_cents: number | null
          guest_name: string | null
          guest_user_id: string | null
          id: string
          is_host: boolean
          joined_at: string
          left_at: string | null
          order_id: string
          payment_completed: boolean
          payment_completed_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_due_cents?: number | null
          amount_paid_cents?: number | null
          guest_name?: string | null
          guest_user_id?: string | null
          id?: string
          is_host: boolean
          joined_at: string
          left_at?: string | null
          order_id: string
          payment_completed: boolean
          payment_completed_at?: string | null
          status: string
          updated_at: string
        }
        Update: {
          amount_due_cents?: number | null
          amount_paid_cents?: number | null
          guest_name?: string | null
          guest_user_id?: string | null
          id?: string
          is_host?: boolean
          joined_at?: string
          left_at?: string | null
          order_id?: string
          payment_completed?: boolean
          payment_completed_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          course: string | null
          created_at: string
          customizations: Json | null
          diner_id: string | null
          expected_ready_at: string | null
          fire_at: string | null
          id: string
          menu_item_id: string
          order_id: string
          ordered_by: string | null
          ordered_by_name: string | null
          prepared_at: string | null
          prepared_by: string | null
          quantity: number
          special_instructions: string | null
          station_id: string | null
          status: Database["public"]["Enums"]["order_items_status_enum"]
          total_price_cents: number
          unit_price_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course?: string | null
          created_at?: string
          customizations?: Json | null
          diner_id?: string | null
          expected_ready_at?: string | null
          fire_at?: string | null
          id?: string
          menu_item_id: string
          order_id: string
          ordered_by?: string | null
          ordered_by_name?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          quantity: number
          special_instructions?: string | null
          station_id?: string | null
          status?: Database["public"]["Enums"]["order_items_status_enum"]
          total_price_cents?: number
          unit_price_cents?: number
          updated_at?: string
        }
        Update: {
          course?: string | null
          created_at?: string
          customizations?: Json | null
          diner_id?: string | null
          expected_ready_at?: string | null
          fire_at?: string | null
          id?: string
          menu_item_id?: string
          order_id?: string
          ordered_by?: string | null
          ordered_by_name?: string | null
          prepared_at?: string | null
          prepared_by?: string | null
          quantity?: number
          special_instructions?: string | null
          station_id?: string | null
          status?: Database["public"]["Enums"]["order_items_status_enum"]
          total_price_cents?: number
          unit_price_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_diner_id_fkey"
            columns: ["diner_id"]
            isOneToOne: false
            referencedRelation: "table_session_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_events: {
        Row: {
          actor_id: string | null
          actor_kind: string
          created_at: string
          field: string
          from_value: string | null
          id: string
          order_id: string
          reason: string | null
          restaurant_id: string
          to_value: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_kind: string
          created_at?: string
          field: string
          from_value?: string | null
          id?: string
          order_id: string
          reason?: string | null
          restaurant_id: string
          to_value: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          created_at?: string
          field?: string
          from_value?: string | null
          id?: string
          order_id?: string
          reason?: string | null
          restaurant_id?: string
          to_value?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          actual_ready_at: string | null
          allergy_note: string | null
          attendant_id: string | null
          call_name: string | null
          cancellation_reason: string | null
          cart_fingerprint: string | null
          client_request_id: string | null
          completed_at: string | null
          consumption_mode: string | null
          convenience_fee_cents: number
          coupon_discount_cents: number
          coupon_id: string | null
          created_at: string
          customer_id: string
          delivery_address: Json | null
          delivery_address_text: string | null
          delivery_phone: string | null
          delivery_rider_eta: string | null
          discount_cents: number
          estimated_ready_at: string | null
          estimated_time: number | null
          fulfillment_status: Database["public"]["Enums"]["noowe_fulfillment_status"]
          id: string
          is_shared: boolean
          metadata: Json | null
          order_number: string | null
          order_type: Database["public"]["Enums"]["orders_order_type_enum"]
          origin_type: Database["public"]["Enums"]["noowe_order_origin"] | null
          paid_at: string | null
          party_size: number
          payment_expires_at: string | null
          payment_method: string | null
          payment_split_mode: string | null
          payment_status: Database["public"]["Enums"]["noowe_payment_status"]
          picked_up_at: string | null
          pickup_code: string | null
          pickup_code_day: string | null
          pickup_expires_at: string | null
          pickup_policy_accepted_at: string | null
          pickup_recall_count: number
          pickup_recalled_at: string | null
          pickup_slot_start: string | null
          refunded_cents: number
          restaurant_id: string
          service_fee_cents: number
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          service_model_review_required: boolean
          source: string
          source_order_id: string | null
          special_instructions: string | null
          status: Database["public"]["Enums"]["orders_status_enum"]
          subtotal_cents: number | null
          table_id: string | null
          table_session_id: string | null
          tax_cents: number | null
          tip_cents: number
          total_cents: number | null
          updated_at: string
          user_id: string | null
          waiter_id: string | null
          waitlist_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          actual_ready_at?: string | null
          allergy_note?: string | null
          attendant_id?: string | null
          call_name?: string | null
          cancellation_reason?: string | null
          cart_fingerprint?: string | null
          client_request_id?: string | null
          completed_at?: string | null
          consumption_mode?: string | null
          convenience_fee_cents?: number
          coupon_discount_cents?: number
          coupon_id?: string | null
          created_at?: string
          customer_id: string
          delivery_address?: Json | null
          delivery_address_text?: string | null
          delivery_phone?: string | null
          delivery_rider_eta?: string | null
          discount_cents?: number
          estimated_ready_at?: string | null
          estimated_time?: number | null
          fulfillment_status?: Database["public"]["Enums"]["noowe_fulfillment_status"]
          id?: string
          is_shared?: boolean
          metadata?: Json | null
          order_number?: string | null
          order_type?: Database["public"]["Enums"]["orders_order_type_enum"]
          origin_type?: Database["public"]["Enums"]["noowe_order_origin"] | null
          paid_at?: string | null
          party_size?: number
          payment_expires_at?: string | null
          payment_method?: string | null
          payment_split_mode?: string | null
          payment_status?: Database["public"]["Enums"]["noowe_payment_status"]
          picked_up_at?: string | null
          pickup_code?: string | null
          pickup_code_day?: string | null
          pickup_expires_at?: string | null
          pickup_policy_accepted_at?: string | null
          pickup_recall_count?: number
          pickup_recalled_at?: string | null
          pickup_slot_start?: string | null
          refunded_cents?: number
          restaurant_id: string
          service_fee_cents?: number
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          service_model_review_required?: boolean
          source?: string
          source_order_id?: string | null
          special_instructions?: string | null
          status?: Database["public"]["Enums"]["orders_status_enum"]
          subtotal_cents?: number | null
          table_id?: string | null
          table_session_id?: string | null
          tax_cents?: number | null
          tip_cents?: number
          total_cents?: number | null
          updated_at?: string
          user_id?: never
          waiter_id?: string | null
          waitlist_entry_id?: string | null
        }
        Update: {
          accepted_at?: string | null
          actual_ready_at?: string | null
          allergy_note?: string | null
          attendant_id?: string | null
          call_name?: string | null
          cancellation_reason?: string | null
          cart_fingerprint?: string | null
          client_request_id?: string | null
          completed_at?: string | null
          consumption_mode?: string | null
          convenience_fee_cents?: number
          coupon_discount_cents?: number
          coupon_id?: string | null
          created_at?: string
          customer_id?: string
          delivery_address?: Json | null
          delivery_address_text?: string | null
          delivery_phone?: string | null
          delivery_rider_eta?: string | null
          discount_cents?: number
          estimated_ready_at?: string | null
          estimated_time?: number | null
          fulfillment_status?: Database["public"]["Enums"]["noowe_fulfillment_status"]
          id?: string
          is_shared?: boolean
          metadata?: Json | null
          order_number?: string | null
          order_type?: Database["public"]["Enums"]["orders_order_type_enum"]
          origin_type?: Database["public"]["Enums"]["noowe_order_origin"] | null
          paid_at?: string | null
          party_size?: number
          payment_expires_at?: string | null
          payment_method?: string | null
          payment_split_mode?: string | null
          payment_status?: Database["public"]["Enums"]["noowe_payment_status"]
          picked_up_at?: string | null
          pickup_code?: string | null
          pickup_code_day?: string | null
          pickup_expires_at?: string | null
          pickup_policy_accepted_at?: string | null
          pickup_recall_count?: number
          pickup_recalled_at?: string | null
          pickup_slot_start?: string | null
          refunded_cents?: number
          restaurant_id?: string
          service_fee_cents?: number
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          service_model_review_required?: boolean
          source?: string
          source_order_id?: string | null
          special_instructions?: string | null
          status?: Database["public"]["Enums"]["orders_status_enum"]
          subtotal_cents?: number | null
          table_id?: string | null
          table_session_id?: string | null
          tax_cents?: number | null
          tip_cents?: number
          total_cents?: number | null
          updated_at?: string
          user_id?: never
          waiter_id?: string | null
          waitlist_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_attendant_id_fkey"
            columns: ["attendant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_tokens: {
        Row: {
          attempts: number
          channel: string
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          ip_address: string | null
          is_used: boolean
          phone_number: string
          purpose: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts: number
          channel: string
          code_hash: string
          created_at: string
          expires_at: string
          id?: string
          ip_address?: string | null
          is_used: boolean
          phone_number: string
          purpose: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          channel?: string
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          is_used?: boolean
          phone_number?: string
          purpose?: string
          used_at?: string | null
        }
        Relationships: []
      }
      password_reset_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          ip_address: string | null
          is_used: boolean
          token: string
          used_at: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          expires_at: string
          id?: string
          ip_address?: string | null
          is_used: boolean
          token: string
          used_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          is_used?: boolean
          token?: string
          used_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payment_card_tokens: {
        Row: {
          created_at: string
          payment_account_id: string
          payment_method_id: string
          provider: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payment_account_id: string
          payment_method_id: string
          provider?: string
          token: string
        }
        Update: {
          created_at?: string
          payment_account_id?: string
          payment_method_id?: string
          provider?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_card_tokens_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_customers: {
        Row: {
          created_at: string
          payment_account_id: string
          provider_customer_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payment_account_id: string
          provider_customer_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          payment_account_id?: string
          provider_customer_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_customers_payment_account_id_fkey"
            columns: ["payment_account_id"]
            isOneToOne: false
            referencedRelation: "restaurant_payment_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_customers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          card_exp_month: string | null
          card_exp_year: string | null
          card_last_four: string | null
          created_at: string
          external_payment_method_id: string | null
          id: string
          is_active: boolean
          is_default: boolean
          metadata: Json | null
          method_type: string
          pix_key: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          card_exp_month?: string | null
          card_exp_year?: string | null
          card_last_four?: string | null
          created_at?: string
          external_payment_method_id?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          metadata?: Json | null
          method_type: string
          pix_key?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          card_brand?: string | null
          card_exp_month?: string | null
          card_exp_year?: string | null
          card_last_four?: string | null
          created_at?: string
          external_payment_method_id?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          metadata?: Json | null
          method_type?: string
          pix_key?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_events: {
        Row: {
          error: string | null
          event_type: string | null
          gateway_transaction_id: string | null
          id: string
          outcome: Database["public"]["Enums"]["noowe_payment_status"]
          payload: NonNullable<Json>
          payment_account_id: string | null
          processed_at: string | null
          provider: string
          provider_event_id: string
          received_at: string
          restaurant_id: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          event_type?: string | null
          gateway_transaction_id?: string | null
          id?: string
          outcome: Database["public"]["Enums"]["noowe_payment_status"]
          payload?: NonNullable<Json>
          payment_account_id?: string | null
          processed_at?: string | null
          provider: string
          provider_event_id: string
          received_at?: string
          restaurant_id?: string | null
        }
        Update: {
          error?: string | null
          event_type?: string | null
          gateway_transaction_id?: string | null
          id?: string
          outcome?: Database["public"]["Enums"]["noowe_payment_status"]
          payload?: NonNullable<Json>
          payment_account_id?: string | null
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          received_at?: string
          restaurant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_provider_events_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_provider_events_payment_account_id_fkey"
            columns: ["payment_account_id"]
            isOneToOne: false
            referencedRelation: "restaurant_payment_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_provider_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_refunds: {
        Row: {
          amount_cents: number
          approval_id: string | null
          attempts: number
          balance_alerted_at: string | null
          claimed_at: string | null
          created_at: string
          deferrals: number
          done_at: string | null
          error_message: string | null
          gateway_transaction_id: string
          id: string
          next_attempt_at: string
          order_item_id: string | null
          provider_error: Json | null
          reason: string
          requested_by: string | null
          restaurant_id: string
          sent_at: string | null
          status: string
          stuck_alerted_at: string | null
          updated_at: string
          waiting_since: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          approval_id?: string | null
          attempts?: number
          balance_alerted_at?: string | null
          claimed_at?: string | null
          created_at?: string
          deferrals?: number
          done_at?: string | null
          error_message?: string | null
          gateway_transaction_id: string
          id?: string
          next_attempt_at?: string
          order_item_id?: string | null
          provider_error?: Json | null
          reason: string
          requested_by?: string | null
          restaurant_id: string
          sent_at?: string | null
          status?: string
          stuck_alerted_at?: string | null
          updated_at?: string
          waiting_since?: string | null
        }
        Update: {
          amount_cents?: number
          approval_id?: string | null
          attempts?: number
          balance_alerted_at?: string | null
          claimed_at?: string | null
          created_at?: string
          deferrals?: number
          done_at?: string | null
          error_message?: string | null
          gateway_transaction_id?: string
          id?: string
          next_attempt_at?: string
          order_item_id?: string | null
          provider_error?: Json | null
          reason?: string
          requested_by?: string | null
          restaurant_id?: string
          sent_at?: string | null
          status?: string
          stuck_alerted_at?: string | null
          updated_at?: string
          waiting_since?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_refunds_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approvals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_refunds_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_refunds_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_refunds_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_refunds_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_splits: {
        Row: {
          amount_due_cents: number | null
          amount_paid_cents: number | null
          created_at: string
          custom_amount_cents: number | null
          guest_user_id: string
          id: string
          notes: string | null
          order_id: string
          paid_at: string | null
          payment_id: string | null
          payment_transaction_id: string | null
          selected_items: string | null
          service_charge_cents: number | null
          split_mode: string
          status: string
          tip_amount_cents: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_due_cents?: number | null
          amount_paid_cents?: number | null
          created_at: string
          custom_amount_cents?: number | null
          guest_user_id: string
          id?: string
          notes?: string | null
          order_id: string
          paid_at?: string | null
          payment_id?: string | null
          payment_transaction_id?: string | null
          selected_items?: string | null
          service_charge_cents?: number | null
          split_mode: string
          status: string
          tip_amount_cents?: number | null
          updated_at: string
        }
        Update: {
          amount_due_cents?: number | null
          amount_paid_cents?: number | null
          created_at?: string
          custom_amount_cents?: number | null
          guest_user_id?: string
          id?: string
          notes?: string | null
          order_id?: string
          paid_at?: string | null
          payment_id?: string | null
          payment_transaction_id?: string | null
          selected_items?: string | null
          service_charge_cents?: number | null
          split_mode?: string
          status?: string
          tip_amount_cents?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      pickup_slot_reservations: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          order_id: string
          restaurant_id: string
          slot_start: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          order_id: string
          restaurant_id: string
          slot_start: string
          status?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          order_id?: string
          restaurant_id?: string
          slot_start?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pickup_slot_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_slot_reservations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_connections: {
        Row: {
          auto_accept: boolean
          created_at: string
          credentials: Json | null
          high_load_threshold: number
          id: string
          is_active: boolean
          last_sync_at: string | null
          max_concurrent_orders: number
          platform: string
          restaurant_id: string
          updated_at: string
          webhook_secret: string | null
        }
        ComputedFields: never
        Insert: {
          auto_accept: boolean
          created_at: string
          credentials?: Json | null
          high_load_threshold: number
          id?: string
          is_active: boolean
          last_sync_at?: string | null
          max_concurrent_orders: number
          platform: string
          restaurant_id: string
          updated_at: string
          webhook_secret?: string | null
        }
        Update: {
          auto_accept?: boolean
          created_at?: string
          credentials?: Json | null
          high_load_threshold?: number
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          max_concurrent_orders?: number
          platform?: string
          restaurant_id?: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: []
      }
      prep_analytics: {
        Row: {
          actual_prep_minutes: number | null
          day_of_week: string | null
          expected_prep_minutes: number
          id: string
          menu_item_id: string
          order_item_id: string
          recorded_at: string
          restaurant_id: string
          shift: string | null
          source: string | null
          station_id: string
          was_late: boolean
        }
        ComputedFields: never
        Insert: {
          actual_prep_minutes?: number | null
          day_of_week?: string | null
          expected_prep_minutes: number
          id?: string
          menu_item_id: string
          order_item_id: string
          recorded_at: string
          restaurant_id: string
          shift?: string | null
          source?: string | null
          station_id: string
          was_late: boolean
        }
        Update: {
          actual_prep_minutes?: number | null
          day_of_week?: string | null
          expected_prep_minutes?: number
          id?: string
          menu_item_id?: string
          order_item_id?: string
          recorded_at?: string
          restaurant_id?: string
          shift?: string | null
          source?: string | null
          station_id?: string
          was_late?: boolean
        }
        Relationships: []
      }
      prep_time_suggestions: {
        Row: {
          confidence_score: number
          created_at: string
          current_prep_minutes: number
          decided_at: string | null
          decided_by: string | null
          id: string
          menu_item_id: string
          menu_item_name: string
          restaurant_id: string
          sample_size: number
          station_id: string | null
          status: string
          suggested_prep_minutes: number
        }
        ComputedFields: never
        Insert: {
          confidence_score: number
          created_at: string
          current_prep_minutes: number
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          menu_item_id: string
          menu_item_name: string
          restaurant_id: string
          sample_size: number
          station_id?: string | null
          status: string
          suggested_prep_minutes: number
        }
        Update: {
          confidence_score?: number
          created_at?: string
          current_prep_minutes?: number
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          menu_item_id?: string
          menu_item_name?: string
          restaurant_id?: string
          sample_size?: number
          station_id?: string | null
          status?: string
          suggested_prep_minutes?: number
        }
        Relationships: []
      }
      profile_roles: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: string
          is_active: boolean
          restaurant_id: string | null
          role_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id?: string | null
          role_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          restaurant_id?: string | null
          role_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_roles_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_roles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_roles_role_key_fkey"
            columns: ["role_key"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "profile_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          apple_id: string | null
          avatar_url: string | null
          biometric_enabled: boolean
          birth_date: string | null
          call_name: string | null
          created_at: string
          default_address: string | null
          deleted_at: string | null
          deletion_requested_at: string | null
          deletion_scheduled_for: string | null
          dietary_restrictions: string[] | null
          email: string | null
          favorite_cuisines: string[] | null
          fcm_token: string | null
          full_name: string | null
          google_id: string | null
          id: string
          is_active: boolean
          last_login_at: string | null
          marketing_consent: boolean
          phone: string | null
          phone_verified: boolean
          preferences: Json | null
          provider: string | null
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          apple_id?: string | null
          avatar_url?: string | null
          biometric_enabled?: boolean
          birth_date?: string | null
          call_name?: string | null
          created_at?: string
          default_address?: string | null
          deleted_at?: string | null
          deletion_requested_at?: string | null
          deletion_scheduled_for?: string | null
          dietary_restrictions?: string[] | null
          email?: string | null
          favorite_cuisines?: string[] | null
          fcm_token?: string | null
          full_name?: string | null
          google_id?: string | null
          id: string
          is_active?: boolean
          last_login_at?: string | null
          marketing_consent?: boolean
          phone?: string | null
          phone_verified?: boolean
          preferences?: Json | null
          provider?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          apple_id?: string | null
          avatar_url?: string | null
          biometric_enabled?: boolean
          birth_date?: string | null
          call_name?: string | null
          created_at?: string
          default_address?: string | null
          deleted_at?: string | null
          deletion_requested_at?: string | null
          deletion_scheduled_for?: string | null
          dietary_restrictions?: string[] | null
          email?: string | null
          favorite_cuisines?: string[] | null
          fcm_token?: string | null
          full_name?: string | null
          google_id?: string | null
          id?: string
          is_active?: boolean
          last_login_at?: string | null
          marketing_consent?: boolean
          phone?: string | null
          phone_verified?: boolean
          preferences?: Json | null
          provider?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      Projeto_Ativo: {
        Row: {
          Ativo: string | null
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          Ativo?: string | null
          created_at?: string
          id?: number
        }
        Update: {
          Ativo?: string | null
          created_at?: string
          id?: number
        }
        Relationships: []
      }
      promoter_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          payment_method: string
          payment_proof_url: string | null
          period_end: string
          period_start: string
          processed_at: string | null
          processed_by: string | null
          promoter_id: string
          restaurant_id: string
          sale_ids: NonNullable<Json>
          sales_count: number
          status: string
          transaction_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at: string
          id?: string
          notes?: string | null
          payment_method: string
          payment_proof_url?: string | null
          period_end: string
          period_start: string
          processed_at?: string | null
          processed_by?: string | null
          promoter_id: string
          restaurant_id: string
          sale_ids: NonNullable<Json>
          sales_count: number
          status: string
          transaction_id?: string | null
          updated_at: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          payment_method?: string
          payment_proof_url?: string | null
          period_end?: string
          period_start?: string
          processed_at?: string | null
          processed_by?: string | null
          promoter_id?: string
          restaurant_id?: string
          sale_ids?: NonNullable<Json>
          sales_count?: number
          status?: string
          transaction_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      promoter_sales: {
        Row: {
          commission_amount: number
          commission_status: string
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          event_date: string
          id: string
          notes: string | null
          paid_at: string | null
          payment_reference: string | null
          promoter_id: string
          quantity: number
          reference_id: string
          restaurant_id: string
          sale_amount: number
          sale_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_amount: number
          commission_status: string
          created_at: string
          customer_name?: string | null
          customer_phone?: string | null
          event_date: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          promoter_id: string
          quantity: number
          reference_id: string
          restaurant_id: string
          sale_amount: number
          sale_type: string
          updated_at: string
        }
        Update: {
          commission_amount?: number
          commission_status?: string
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          event_date?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_reference?: string | null
          promoter_id?: string
          quantity?: number
          reference_id?: string
          restaurant_id?: string
          sale_amount?: number
          sale_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      promoters: {
        Row: {
          bank: string | null
          commission_rate: number
          commission_type: string
          created_at: string
          email: string | null
          fixed_commission_amount: number
          id: string
          name: string
          nickname: string | null
          notes: string | null
          pending_commission: number
          phone: string | null
          photo_url: string | null
          pix_key: string | null
          promoter_code: string
          restaurant_id: string
          status: string
          tier: number | null
          total_commission_earned: number
          total_entries_sold: number
          total_revenue_generated: number
          total_tables_sold: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bank?: string | null
          commission_rate: number
          commission_type: string
          created_at: string
          email?: string | null
          fixed_commission_amount: number
          id?: string
          name: string
          nickname?: string | null
          notes?: string | null
          pending_commission: number
          phone?: string | null
          photo_url?: string | null
          pix_key?: string | null
          promoter_code: string
          restaurant_id: string
          status: string
          tier?: number | null
          total_commission_earned: number
          total_entries_sold: number
          total_revenue_generated: number
          total_tables_sold: number
          updated_at: string
          user_id: string
        }
        Update: {
          bank?: string | null
          commission_rate?: number
          commission_type?: string
          created_at?: string
          email?: string | null
          fixed_commission_amount?: number
          id?: string
          name?: string
          nickname?: string | null
          notes?: string | null
          pending_commission?: number
          phone?: string | null
          photo_url?: string | null
          pix_key?: string | null
          promoter_code?: string
          restaurant_id?: string
          status?: string
          tier?: number | null
          total_commission_earned?: number
          total_entries_sold?: number
          total_revenue_generated?: number
          total_tables_sold?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      promotion_redemptions: {
        Row: {
          bill_share_id: string | null
          created_at: string
          discount_cents: number
          id: string
          order_id: string | null
          promotion_id: string
          status: string
          table_session_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bill_share_id?: string | null
          created_at?: string
          discount_cents?: number
          id?: string
          order_id?: string | null
          promotion_id: string
          status?: string
          table_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bill_share_id?: string | null
          created_at?: string
          discount_cents?: number
          id?: string
          order_id?: string | null
          promotion_id?: string
          status?: string
          table_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_redemptions_bill_share_id_fkey"
            columns: ["bill_share_id"]
            isOneToOne: false
            referencedRelation: "bill_shares"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_redemptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_redemptions_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_redemptions_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promotion_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          applicable_categories: string | null
          audience: string
          code: string
          created_at: string
          created_by: string | null
          current_uses: number
          days_of_week: number | null
          description: string | null
          discount_bps: number | null
          discount_cents: number | null
          discount_kind: string | null
          discount_value: number | null
          dow: number[] | null
          first_used_at: string | null
          free_item_id: string | null
          hours_from: string | null
          hours_until: string | null
          id: string
          inactive_days: number | null
          is_auto: boolean
          is_visible: boolean
          max_uses: number | null
          max_uses_per_user: number
          min_order_cents: number | null
          restaurant_id: string
          scope: string
          scope_ids: string[] | null
          services: string[] | null
          stacks_with_promotions: boolean
          status: string
          title: string
          type: string
          updated_at: string
          valid_from: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          applicable_categories?: string | null
          audience?: string
          code: string
          created_at?: string
          created_by?: string | null
          current_uses?: number
          days_of_week?: number | null
          description?: string | null
          discount_bps?: number | null
          discount_cents?: number | null
          discount_kind?: string | null
          discount_value?: number | null
          dow?: number[] | null
          first_used_at?: string | null
          free_item_id?: string | null
          hours_from?: string | null
          hours_until?: string | null
          id?: string
          inactive_days?: number | null
          is_auto?: boolean
          is_visible?: boolean
          max_uses?: number | null
          max_uses_per_user?: number
          min_order_cents?: number | null
          restaurant_id: string
          scope?: string
          scope_ids?: string[] | null
          services?: string[] | null
          stacks_with_promotions?: boolean
          status?: string
          title: string
          type: string
          updated_at?: string
          valid_from: string
          valid_until: string
        }
        Update: {
          applicable_categories?: string | null
          audience?: string
          code?: string
          created_at?: string
          created_by?: string | null
          current_uses?: number
          days_of_week?: number | null
          description?: string | null
          discount_bps?: number | null
          discount_cents?: number | null
          discount_kind?: string | null
          discount_value?: number | null
          dow?: number[] | null
          first_used_at?: string | null
          free_item_id?: string | null
          hours_from?: string | null
          hours_until?: string | null
          id?: string
          inactive_days?: number | null
          is_auto?: boolean
          is_visible?: boolean
          max_uses?: number | null
          max_uses_per_user?: number
          min_order_cents?: number | null
          restaurant_id?: string
          scope?: string
          scope_ids?: string[] | null
          services?: string[] | null
          stacks_with_promotions?: boolean
          status?: string
          title?: string
          type?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_records: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          import_method: string
          invoice_date: string
          invoice_number: string | null
          items: NonNullable<Json>
          restaurant_id: string
          status: string
          supplier_name: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at: string
          created_by?: string | null
          id?: string
          import_method: string
          invoice_date: string
          invoice_number?: string | null
          items: NonNullable<Json>
          restaurant_id: string
          status: string
          supplier_name: string
          total_amount: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          import_method?: string
          invoice_date?: string
          invoice_number?: string | null
          items?: NonNullable<Json>
          restaurant_id?: string
          status?: string
          supplier_name?: string
          total_amount?: number
        }
        Relationships: []
      }
      qr_scan_logs: {
        Row: {
          device_info: Json | null
          id: string
          ip_address: string | null
          qr_code_id: string
          restaurant_id: string
          scan_result: string
          scanned_at: string
          scanned_by: string | null
          session_id: string | null
          table_id: string
        }
        ComputedFields: never
        Insert: {
          device_info?: Json | null
          id?: string
          ip_address?: string | null
          qr_code_id: string
          restaurant_id: string
          scan_result: string
          scanned_at: string
          scanned_by?: string | null
          session_id?: string | null
          table_id: string
        }
        Update: {
          device_info?: Json | null
          id?: string
          ip_address?: string | null
          qr_code_id?: string
          restaurant_id?: string
          scan_result?: string
          scanned_at?: string
          scanned_by?: string | null
          session_id?: string | null
          table_id?: string
        }
        Relationships: []
      }
      queue_entries: {
        Row: {
          called_at: string | null
          created_at: string
          entered_at: string | null
          estimated_wait_minutes: number
          id: string
          left_at: string | null
          party_size: number
          position: number
          priority_level_id: string
          priority_level_name: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          called_at?: string | null
          created_at: string
          entered_at?: string | null
          estimated_wait_minutes: number
          id?: string
          left_at?: string | null
          party_size: number
          position: number
          priority_level_id: string
          priority_level_name?: string | null
          restaurant_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Update: {
          called_at?: string | null
          created_at?: string
          entered_at?: string | null
          estimated_wait_minutes?: number
          id?: string
          left_at?: string | null
          party_size?: number
          position?: number
          priority_level_id?: string
          priority_level_name?: string | null
          restaurant_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quick_quality_checks: {
        Row: {
          checked_by: string
          checklist: NonNullable<Json>
          created_at: string
          id: string
          order_id: string
          reason: string | null
          restaurant_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_by: string
          checklist: NonNullable<Json>
          created_at?: string
          id?: string
          order_id: string
          reason?: string | null
          restaurant_id: string
          status: string
        }
        Update: {
          checked_by?: string
          checklist?: NonNullable<Json>
          created_at?: string
          id?: string
          order_id?: string
          reason?: string | null
          restaurant_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_quality_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_quality_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_quality_checks_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_stamp_events: {
        Row: {
          created_at: string
          customer_id: string
          order_id: string
          restaurant_id: string
          stamp_card_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          order_id: string
          restaurant_id: string
          stamp_card_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          order_id?: string
          restaurant_id?: string
          stamp_card_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quick_stamp_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_stamp_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_stamp_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_stamp_events_stamp_card_id_fkey"
            columns: ["stamp_card_id"]
            isOneToOne: false
            referencedRelation: "stamp_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          created_at: string
          generated_at: string
          id: string
          items_snapshot: string
          order_id: string
          payment_id: string | null
          payment_method: string
          restaurant_id: string
          service_fee_cents: number | null
          subtotal_cents: number | null
          table_id: string | null
          tip_cents: number | null
          total_cents: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          generated_at: string
          id?: string
          items_snapshot: string
          order_id: string
          payment_id?: string | null
          payment_method: string
          restaurant_id: string
          service_fee_cents?: number | null
          subtotal_cents?: number | null
          table_id?: string | null
          tip_cents?: number | null
          total_cents?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          generated_at?: string
          id?: string
          items_snapshot?: string
          order_id?: string
          payment_id?: string | null
          payment_method?: string
          restaurant_id?: string
          service_fee_cents?: number | null
          subtotal_cents?: number | null
          table_id?: string | null
          tip_cents?: number | null
          total_cents?: number | null
          user_id?: string
        }
        Relationships: []
      }
      recipe_ingredients: {
        Row: {
          id: string
          ingredient_id: string
          quantity: number
          recipe_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ingredient_id: string
          quantity: number
          recipe_id: string
        }
        Update: {
          id?: string
          ingredient_id?: string
          quantity?: number
          recipe_id?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          calculated_cost: number | null
          calculated_margin_pct: number | null
          created_at: string
          id: string
          last_calculated_at: string | null
          menu_item_id: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calculated_cost?: number | null
          calculated_margin_pct?: number | null
          created_at: string
          id?: string
          last_calculated_at?: string | null
          menu_item_id: string
          restaurant_id: string
          updated_at: string
        }
        Update: {
          calculated_cost?: number | null
          calculated_margin_pct?: number | null
          created_at?: string
          id?: string
          last_calculated_at?: string | null
          menu_item_id?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      reservation_guests: {
        Row: {
          arrived_at: string | null
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          guest_user_id: string | null
          has_arrived: boolean
          id: string
          invite_method: string | null
          invite_token: string | null
          invited_at: string
          invited_by: string | null
          is_host: boolean
          requires_host_approval: boolean
          reservation_id: string
          responded_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrived_at?: string | null
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          guest_user_id?: string | null
          has_arrived?: boolean
          id?: string
          invite_method?: string | null
          invite_token?: string | null
          invited_at?: string
          invited_by?: string | null
          is_host?: boolean
          requires_host_approval?: boolean
          reservation_id: string
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          arrived_at?: string | null
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          guest_user_id?: string | null
          has_arrived?: boolean
          id?: string
          invite_method?: string | null
          invite_token?: string | null
          invited_at?: string
          invited_by?: string | null
          is_host?: boolean
          requires_host_approval?: boolean
          reservation_id?: string
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_guests_guest_user_id_fkey"
            columns: ["guest_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_guests_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          cancellation_reason: string | null
          checked_in_at: string | null
          confirmation_code: string
          created_at: string
          customer_id: string
          id: string
          metadata: Json | null
          notes: string | null
          party_size: number
          reservation_time: string
          restaurant_id: string
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          special_requests: string | null
          status: Database["public"]["Enums"]["reservations_status_enum"]
          table_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          checked_in_at?: string | null
          confirmation_code?: string
          created_at?: string
          customer_id: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          party_size: number
          reservation_time: string
          restaurant_id: string
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          special_requests?: string | null
          status?: Database["public"]["Enums"]["reservations_status_enum"]
          table_id?: string | null
          updated_at?: string
        }
        Update: {
          cancellation_reason?: string | null
          checked_in_at?: string | null
          confirmation_code?: string
          created_at?: string
          customer_id?: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          party_size?: number
          reservation_time?: string
          restaurant_id?: string
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          special_requests?: string | null
          status?: Database["public"]["Enums"]["reservations_status_enum"]
          table_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_cash_settings: {
        Row: {
          break_limit_cents: number
          day_turnover: string
          opening_float_cents: number
          restaurant_id: string
          sangria_suggest_cents: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          break_limit_cents?: number
          day_turnover?: string
          opening_float_cents?: number
          restaurant_id: string
          sangria_suggest_cents?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          break_limit_cents?: number
          day_turnover?: string
          opening_float_cents?: number
          restaurant_id?: string
          sangria_suggest_cents?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_cash_settings_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_cash_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_configs: {
        Row: {
          created_at: string
          enabled_features: string | null
          experience_flags: string | null
          floor_layout: string | null
          id: string
          kitchen_stations: string | null
          payment_config: string | null
          profile: string | null
          restaurant_id: string
          service_types: string | null
          setup_complete: boolean
          setup_completed_at: string | null
          team_config: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          enabled_features?: string | null
          experience_flags?: string | null
          floor_layout?: string | null
          id?: string
          kitchen_stations?: string | null
          payment_config?: string | null
          profile?: string | null
          restaurant_id: string
          service_types?: string | null
          setup_complete: boolean
          setup_completed_at?: string | null
          team_config?: string | null
          updated_at: string
        }
        Update: {
          created_at?: string
          enabled_features?: string | null
          experience_flags?: string | null
          floor_layout?: string | null
          id?: string
          kitchen_stations?: string | null
          payment_config?: string | null
          profile?: string | null
          restaurant_id?: string
          service_types?: string | null
          setup_complete?: boolean
          setup_completed_at?: string | null
          team_config?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      restaurant_integrations: {
        Row: {
          connected_at: string | null
          created_at: string
          external_store_id: string | null
          id: string
          is_connected: boolean
          provider: string
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string | null
          created_at?: string
          external_store_id?: string | null
          id?: string
          is_connected?: boolean
          provider: string
          restaurant_id: string
          updated_at?: string
        }
        Update: {
          connected_at?: string | null
          created_at?: string
          external_store_id?: string | null
          id?: string
          is_connected?: boolean
          provider?: string
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_integrations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_model_configs: {
        Row: {
          call_eta_min: number
          capacity_override_roles: Database["public"]["Enums"]["user_roles_role_enum"][]
          capacity_request_ttl_min: number
          combo_discount_bps: number
          created_at: string
          enforce_table_capacity: boolean
          engine_item_default_prep_min: number
          engine_item_late_margin_min: number
          engine_low_review_max_rating: number
          engine_notice_ttl_min: number
          engine_reservation_unconfirmed_hours: number
          engine_shift_notice_window_min: number
          engine_task_visible_hours: number
          family_mode_enabled: boolean
          guest_link_enabled: boolean
          guest_link_max_uses: number | null
          guest_link_ttl_min: number
          lap_child_max_age: number
          loyalty_mode: Database["public"]["Enums"]["noowe_loyalty_mode"]
          pickup_capacity_per_slot: number | null
          pickup_expiry_min: number
          pickup_slot_count: number
          pickup_slot_lead_min: number
          pickup_slot_step_min: number
          prepaid_required: boolean
          queue_as_primary_entry: boolean
          queue_call_tolerance_min: number
          queue_enabled: boolean
          queue_max_party: number
          quick_slot_lead_min: number
          require_guest_account: boolean
          reservation_check_in_lead_min: number
          reservation_enabled: boolean
          reservation_max_lead_days: number
          reservation_max_party: number
          reservation_min_lead_min: number
          reservation_min_stay_min: number
          reservation_no_show_min: number
          reservation_policy: NonNullable<Json>
          reservation_slot_block_min: number
          reservation_slot_interval_min: number
          restaurant_id: string
          service_fee_bps: number
          service_models: Database["public"]["Enums"]["noowe_service_model"][]
          session_idle_alert_min: number
          split_modes: Database["public"]["Enums"]["noowe_split_mode"][]
          stamps_per_reward: number
          tip_allocation: Database["public"]["Enums"]["noowe_tip_allocation"]
          tip_presets_bps: number[]
          updated_at: string
          user_invite_enabled: boolean
          user_invite_max_pending_per_session: number
          user_invite_max_per_inviter_hour: number
          user_invite_redecline_cooldown_min: number
          user_invite_ttl_min: number
          user_search_limit: number
          user_search_min_chars: number
        }
        ComputedFields: never
        Insert: {
          call_eta_min?: number
          capacity_override_roles?: Database["public"]["Enums"]["user_roles_role_enum"][]
          capacity_request_ttl_min?: number
          combo_discount_bps?: number
          created_at?: string
          enforce_table_capacity?: boolean
          engine_item_default_prep_min?: number
          engine_item_late_margin_min?: number
          engine_low_review_max_rating?: number
          engine_notice_ttl_min?: number
          engine_reservation_unconfirmed_hours?: number
          engine_shift_notice_window_min?: number
          engine_task_visible_hours?: number
          family_mode_enabled?: boolean
          guest_link_enabled?: boolean
          guest_link_max_uses?: number | null
          guest_link_ttl_min?: number
          lap_child_max_age?: number
          loyalty_mode?: Database["public"]["Enums"]["noowe_loyalty_mode"]
          pickup_capacity_per_slot?: number | null
          pickup_expiry_min?: number
          pickup_slot_count?: number
          pickup_slot_lead_min?: number
          pickup_slot_step_min?: number
          prepaid_required?: boolean
          queue_as_primary_entry?: boolean
          queue_call_tolerance_min?: number
          queue_enabled?: boolean
          queue_max_party?: number
          quick_slot_lead_min?: number
          require_guest_account?: boolean
          reservation_check_in_lead_min?: number
          reservation_enabled?: boolean
          reservation_max_lead_days?: number
          reservation_max_party?: number
          reservation_min_lead_min?: number
          reservation_min_stay_min?: number
          reservation_no_show_min?: number
          reservation_policy?: NonNullable<Json>
          reservation_slot_block_min?: number
          reservation_slot_interval_min?: number
          restaurant_id: string
          service_fee_bps?: number
          service_models: Database["public"]["Enums"]["noowe_service_model"][]
          session_idle_alert_min?: number
          split_modes?: Database["public"]["Enums"]["noowe_split_mode"][]
          stamps_per_reward?: number
          tip_allocation?: Database["public"]["Enums"]["noowe_tip_allocation"]
          tip_presets_bps?: number[]
          updated_at?: string
          user_invite_enabled?: boolean
          user_invite_max_pending_per_session?: number
          user_invite_max_per_inviter_hour?: number
          user_invite_redecline_cooldown_min?: number
          user_invite_ttl_min?: number
          user_search_limit?: number
          user_search_min_chars?: number
        }
        Update: {
          call_eta_min?: number
          capacity_override_roles?: Database["public"]["Enums"]["user_roles_role_enum"][]
          capacity_request_ttl_min?: number
          combo_discount_bps?: number
          created_at?: string
          enforce_table_capacity?: boolean
          engine_item_default_prep_min?: number
          engine_item_late_margin_min?: number
          engine_low_review_max_rating?: number
          engine_notice_ttl_min?: number
          engine_reservation_unconfirmed_hours?: number
          engine_shift_notice_window_min?: number
          engine_task_visible_hours?: number
          family_mode_enabled?: boolean
          guest_link_enabled?: boolean
          guest_link_max_uses?: number | null
          guest_link_ttl_min?: number
          lap_child_max_age?: number
          loyalty_mode?: Database["public"]["Enums"]["noowe_loyalty_mode"]
          pickup_capacity_per_slot?: number | null
          pickup_expiry_min?: number
          pickup_slot_count?: number
          pickup_slot_lead_min?: number
          pickup_slot_step_min?: number
          prepaid_required?: boolean
          queue_as_primary_entry?: boolean
          queue_call_tolerance_min?: number
          queue_enabled?: boolean
          queue_max_party?: number
          quick_slot_lead_min?: number
          require_guest_account?: boolean
          reservation_check_in_lead_min?: number
          reservation_enabled?: boolean
          reservation_max_lead_days?: number
          reservation_max_party?: number
          reservation_min_lead_min?: number
          reservation_min_stay_min?: number
          reservation_no_show_min?: number
          reservation_policy?: NonNullable<Json>
          reservation_slot_block_min?: number
          reservation_slot_interval_min?: number
          restaurant_id?: string
          service_fee_bps?: number
          service_models?: Database["public"]["Enums"]["noowe_service_model"][]
          session_idle_alert_min?: number
          split_modes?: Database["public"]["Enums"]["noowe_split_mode"][]
          stamps_per_reward?: number
          tip_allocation?: Database["public"]["Enums"]["noowe_tip_allocation"]
          tip_presets_bps?: number[]
          updated_at?: string
          user_invite_enabled?: boolean
          user_invite_max_pending_per_session?: number
          user_invite_max_per_inviter_hour?: number
          user_invite_redecline_cooldown_min?: number
          user_invite_ttl_min?: number
          user_search_limit?: number
          user_search_min_chars?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_model_configs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_model_policies: {
        Row: {
          accept_mode: string
          accept_timeout_min: number
          card_hold_min: number
          close_orders_before_min: number
          combo_builder_enabled: boolean
          combo_discount_bps: number
          counter_qr_enabled: boolean
          created_at: string
          default_prep_min: number
          distance_warning_km: number
          expedition_enabled: boolean
          fee_or_tip_mode: string
          guest_link_enabled: boolean
          hold_later_courses: boolean
          loyalty_mode: Database["public"]["Enums"]["noowe_loyalty_mode"]
          no_pickup_policy: string
          order_while_waiting: boolean
          orders_paused: boolean
          pickup_capacity_per_slot: number | null
          pickup_code_enabled: boolean
          pickup_expiry_min: number
          pickup_location: string | null
          pix_expiry_min: number
          prep_minutes_per_queued_order: number
          prepaid_required: boolean
          quality_check_enabled: boolean
          queue_as_primary_entry: boolean
          queue_enabled: boolean
          reservation_enabled: boolean
          reservation_required: boolean
          restaurant_id: string
          service_fee_bps: number
          service_model: Database["public"]["Enums"]["noowe_service_model"]
          split_modes: Database["public"]["Enums"]["noowe_split_mode"][]
          staff_call_types: string[]
          stale_order_hours: number
          stamps_per_reward: number
          table_check_in_enabled: boolean
          table_qr_enabled: boolean
          tip_default_bps: number | null
          tip_presets_bps: number[]
          updated_at: string
          user_invite_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          accept_mode?: string
          accept_timeout_min?: number
          card_hold_min?: number
          close_orders_before_min?: number
          combo_builder_enabled?: boolean
          combo_discount_bps: number
          counter_qr_enabled: boolean
          created_at?: string
          default_prep_min?: number
          distance_warning_km?: number
          expedition_enabled?: boolean
          fee_or_tip_mode?: string
          guest_link_enabled: boolean
          hold_later_courses?: boolean
          loyalty_mode: Database["public"]["Enums"]["noowe_loyalty_mode"]
          no_pickup_policy?: string
          order_while_waiting: boolean
          orders_paused?: boolean
          pickup_capacity_per_slot?: number | null
          pickup_code_enabled?: boolean
          pickup_expiry_min: number
          pickup_location?: string | null
          pix_expiry_min?: number
          prep_minutes_per_queued_order?: number
          prepaid_required: boolean
          quality_check_enabled?: boolean
          queue_as_primary_entry: boolean
          queue_enabled: boolean
          reservation_enabled: boolean
          reservation_required: boolean
          restaurant_id: string
          service_fee_bps: number
          service_model: Database["public"]["Enums"]["noowe_service_model"]
          split_modes: Database["public"]["Enums"]["noowe_split_mode"][]
          staff_call_types: string[]
          stale_order_hours?: number
          stamps_per_reward: number
          table_check_in_enabled: boolean
          table_qr_enabled: boolean
          tip_default_bps?: number | null
          tip_presets_bps: number[]
          updated_at?: string
          user_invite_enabled: boolean
        }
        Update: {
          accept_mode?: string
          accept_timeout_min?: number
          card_hold_min?: number
          close_orders_before_min?: number
          combo_builder_enabled?: boolean
          combo_discount_bps?: number
          counter_qr_enabled?: boolean
          created_at?: string
          default_prep_min?: number
          distance_warning_km?: number
          expedition_enabled?: boolean
          fee_or_tip_mode?: string
          guest_link_enabled?: boolean
          hold_later_courses?: boolean
          loyalty_mode?: Database["public"]["Enums"]["noowe_loyalty_mode"]
          no_pickup_policy?: string
          order_while_waiting?: boolean
          orders_paused?: boolean
          pickup_capacity_per_slot?: number | null
          pickup_code_enabled?: boolean
          pickup_expiry_min?: number
          pickup_location?: string | null
          pix_expiry_min?: number
          prep_minutes_per_queued_order?: number
          prepaid_required?: boolean
          quality_check_enabled?: boolean
          queue_as_primary_entry?: boolean
          queue_enabled?: boolean
          reservation_enabled?: boolean
          reservation_required?: boolean
          restaurant_id?: string
          service_fee_bps?: number
          service_model?: Database["public"]["Enums"]["noowe_service_model"]
          split_modes?: Database["public"]["Enums"]["noowe_split_mode"][]
          staff_call_types?: string[]
          stale_order_hours?: number
          stamps_per_reward?: number
          table_check_in_enabled?: boolean
          table_qr_enabled?: boolean
          tip_default_bps?: number | null
          tip_presets_bps?: number[]
          updated_at?: string
          user_invite_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_model_policies_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_payment_accounts: {
        Row: {
          api_key_secret_id: string | null
          created_at: string
          created_by: string | null
          environment: string
          id: string
          onboarding_url: string | null
          provider: string
          provider_account_id: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["noowe_payment_account_status"]
          updated_at: string
          wallet_id: string | null
          webhook_token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_secret_id?: string | null
          created_at?: string
          created_by?: string | null
          environment?: string
          id?: string
          onboarding_url?: string | null
          provider: string
          provider_account_id?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["noowe_payment_account_status"]
          updated_at?: string
          wallet_id?: string | null
          webhook_token_hash?: string | null
        }
        Update: {
          api_key_secret_id?: string | null
          created_at?: string
          created_by?: string | null
          environment?: string
          id?: string
          onboarding_url?: string | null
          provider?: string
          provider_account_id?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["noowe_payment_account_status"]
          updated_at?: string
          wallet_id?: string | null
          webhook_token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_payment_accounts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_payment_accounts_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_service_configs: {
        Row: {
          average_meal_duration: number | null
          avg_preparation_time: number | null
          build_your_own_enabled: boolean | null
          call_waiter_button: boolean | null
          config_metadata: Json | null
          created_at: string
          current_location: Json | null
          customization_options: Json | null
          dress_code: string | null
          drive_thru_lanes: number | null
          estimated_wait_display: boolean | null
          experience_duration: number | null
          experience_highlights: string | null
          fixed_price_cents: number | null
          geofencing_enabled: boolean | null
          geofencing_radius: number | null
          group_friendly: boolean | null
          group_reservation_required: number | null
          id: string
          is_active: boolean
          license_plate_recognition: boolean | null
          max_group_size: number | null
          noise_level: string | null
          offline_mode_enabled: boolean | null
          order_at_table: boolean | null
          partial_order_enabled: boolean | null
          payment_mode: string | null
          pickup_zones: string | null
          power_outlets_available: boolean | null
          pre_booking_required: boolean | null
          price_per_kg_cents: number | null
          reservation_grace_period: number | null
          reservation_required: boolean | null
          reservations_optional: boolean | null
          restaurant_id: string
          schedule: Json | null
          seats_available: number | null
          service_charge_included: boolean | null
          service_type: string
          skip_the_line_enabled: boolean | null
          smart_scales_enabled: boolean | null
          sommelier_available: boolean | null
          special_instructions: string | null
          split_bill_promoted: boolean | null
          suggested_tip_percentage: number | null
          table_service: boolean | null
          table_turnover_target: number | null
          tasting_menu_only: boolean | null
          updated_at: string
          waitlist_advance_drinks: boolean | null
          waitlist_enabled: boolean | null
          wifi_available: boolean | null
          work_friendly: boolean | null
        }
        ComputedFields: never
        Insert: {
          average_meal_duration?: number | null
          avg_preparation_time?: number | null
          build_your_own_enabled?: boolean | null
          call_waiter_button?: boolean | null
          config_metadata?: Json | null
          created_at: string
          current_location?: Json | null
          customization_options?: Json | null
          dress_code?: string | null
          drive_thru_lanes?: number | null
          estimated_wait_display?: boolean | null
          experience_duration?: number | null
          experience_highlights?: string | null
          fixed_price_cents?: number | null
          geofencing_enabled?: boolean | null
          geofencing_radius?: number | null
          group_friendly?: boolean | null
          group_reservation_required?: number | null
          id?: string
          is_active: boolean
          license_plate_recognition?: boolean | null
          max_group_size?: number | null
          noise_level?: string | null
          offline_mode_enabled?: boolean | null
          order_at_table?: boolean | null
          partial_order_enabled?: boolean | null
          payment_mode?: string | null
          pickup_zones?: string | null
          power_outlets_available?: boolean | null
          pre_booking_required?: boolean | null
          price_per_kg_cents?: number | null
          reservation_grace_period?: number | null
          reservation_required?: boolean | null
          reservations_optional?: boolean | null
          restaurant_id: string
          schedule?: Json | null
          seats_available?: number | null
          service_charge_included?: boolean | null
          service_type: string
          skip_the_line_enabled?: boolean | null
          smart_scales_enabled?: boolean | null
          sommelier_available?: boolean | null
          special_instructions?: string | null
          split_bill_promoted?: boolean | null
          suggested_tip_percentage?: number | null
          table_service?: boolean | null
          table_turnover_target?: number | null
          tasting_menu_only?: boolean | null
          updated_at: string
          waitlist_advance_drinks?: boolean | null
          waitlist_enabled?: boolean | null
          wifi_available?: boolean | null
          work_friendly?: boolean | null
        }
        Update: {
          average_meal_duration?: number | null
          avg_preparation_time?: number | null
          build_your_own_enabled?: boolean | null
          call_waiter_button?: boolean | null
          config_metadata?: Json | null
          created_at?: string
          current_location?: Json | null
          customization_options?: Json | null
          dress_code?: string | null
          drive_thru_lanes?: number | null
          estimated_wait_display?: boolean | null
          experience_duration?: number | null
          experience_highlights?: string | null
          fixed_price_cents?: number | null
          geofencing_enabled?: boolean | null
          geofencing_radius?: number | null
          group_friendly?: boolean | null
          group_reservation_required?: number | null
          id?: string
          is_active?: boolean
          license_plate_recognition?: boolean | null
          max_group_size?: number | null
          noise_level?: string | null
          offline_mode_enabled?: boolean | null
          order_at_table?: boolean | null
          partial_order_enabled?: boolean | null
          payment_mode?: string | null
          pickup_zones?: string | null
          power_outlets_available?: boolean | null
          pre_booking_required?: boolean | null
          price_per_kg_cents?: number | null
          reservation_grace_period?: number | null
          reservation_required?: boolean | null
          reservations_optional?: boolean | null
          restaurant_id?: string
          schedule?: Json | null
          seats_available?: number | null
          service_charge_included?: boolean | null
          service_type?: string
          skip_the_line_enabled?: boolean | null
          smart_scales_enabled?: boolean | null
          sommelier_available?: boolean | null
          special_instructions?: string | null
          split_bill_promoted?: boolean | null
          suggested_tip_percentage?: number | null
          table_service?: boolean | null
          table_turnover_target?: number | null
          tasting_menu_only?: boolean | null
          updated_at?: string
          waitlist_advance_drinks?: boolean | null
          waitlist_enabled?: boolean | null
          wifi_available?: boolean | null
          work_friendly?: boolean | null
        }
        Relationships: []
      }
      restaurant_special_requests: {
        Row: {
          acknowledged_at: string | null
          action_label: string | null
          assigned_to: string | null
          created_at: string
          customer_id: string | null
          description: string
          due_at: string | null
          handled_by: string | null
          handled_note: string | null
          id: string
          metadata: NonNullable<Json>
          priority: number
          request_type: string
          requested_by: string | null
          reservation_id: string | null
          resolved_at: string | null
          restaurant_id: string
          source: string
          status: string
          table_id: string | null
          table_session_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          action_label?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_id?: string | null
          description: string
          due_at?: string | null
          handled_by?: string | null
          handled_note?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: number
          request_type?: string
          requested_by?: string | null
          reservation_id?: string | null
          resolved_at?: string | null
          restaurant_id: string
          source?: string
          status?: string
          table_id?: string | null
          table_session_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          action_label?: string | null
          assigned_to?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string
          due_at?: string | null
          handled_by?: string | null
          handled_note?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: number
          request_type?: string
          requested_by?: string | null
          reservation_id?: string | null
          resolved_at?: string | null
          restaurant_id?: string
          source?: string
          status?: string
          table_id?: string | null
          table_session_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_special_requests_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_special_requests_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_subscriptions: {
        Row: {
          billing_cycle: string
          cancel_reason: string | null
          cancel_requested_at: string | null
          canceled_at: string | null
          chosen_by: string | null
          created_at: string
          current_period_end: string
          current_period_start: string
          last_overage_billed_at: string | null
          next_billing_cycle: string | null
          next_plan_code: string | null
          plan_code: string
          provider_customer_id: string | null
          renewal_billing_cycle: string | null
          renewal_invoiced_for: string | null
          renewal_notified_for: string | null
          renewal_plan_code: string | null
          restaurant_id: string
          status: string
          trial_ends_at: string | null
          trial_notified: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle: string
          cancel_reason?: string | null
          cancel_requested_at?: string | null
          canceled_at?: string | null
          chosen_by?: string | null
          created_at?: string
          current_period_end: string
          current_period_start?: string
          last_overage_billed_at?: string | null
          next_billing_cycle?: string | null
          next_plan_code?: string | null
          plan_code: string
          provider_customer_id?: string | null
          renewal_billing_cycle?: string | null
          renewal_invoiced_for?: string | null
          renewal_notified_for?: string | null
          renewal_plan_code?: string | null
          restaurant_id: string
          status: string
          trial_ends_at?: string | null
          trial_notified?: boolean
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          cancel_reason?: string | null
          cancel_requested_at?: string | null
          canceled_at?: string | null
          chosen_by?: string | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          last_overage_billed_at?: string | null
          next_billing_cycle?: string | null
          next_plan_code?: string | null
          plan_code?: string
          provider_customer_id?: string | null
          renewal_billing_cycle?: string | null
          renewal_invoiced_for?: string | null
          renewal_notified_for?: string | null
          renewal_plan_code?: string | null
          restaurant_id?: string
          status?: string
          trial_ends_at?: string | null
          trial_notified?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_subscriptions_chosen_by_fkey"
            columns: ["chosen_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_tip_rules: {
        Row: {
          changed_by: string | null
          created_at: string
          effective_day: string
          id: string
          mode: string
          restaurant_id: string
          retention_bps: number
          role_points: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          effective_day: string
          id?: string
          mode: string
          restaurant_id: string
          retention_bps?: number
          role_points?: NonNullable<Json>
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          effective_day?: string
          id?: string
          mode?: string
          restaurant_id?: string
          retention_bps?: number
          role_points?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_tip_rules_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_tip_rules_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          accepted_vouchers: string[]
          address: string
          address_complement: string | null
          address_number: string | null
          average_prep_time: number | null
          average_price_cents: number | null
          average_ticket: number | null
          banner_url: string | null
          business_hours: Json | null
          city: string
          convenience_absorbed: boolean
          cover_image_url: string | null
          created_at: string
          creation_request_id: string | null
          cuisine_type: string | null
          cuisine_types: Json | null
          description: string | null
          email: string
          features: Json | null
          geofence_radius: number | null
          id: string
          is_active: boolean
          lat: number | null
          lng: number | null
          location: Json | null
          logo_url: string | null
          max_party_size: number | null
          name: string
          neighborhood: string | null
          noowe_category: string | null
          opening_hours: Json | null
          owner_id: string
          phone: string
          plan_prompted_at: string | null
          price_range: string | null
          rating: number
          service_config: Json | null
          service_models:
            | Database["public"]["Enums"]["noowe_service_model"][]
            | null
          service_type: string
          settings: Json | null
          setup_progress: NonNullable<Json>
          state: string
          tax_regime: string | null
          total_reviews: number
          updated_at: string
          zip_code: string
          billing_hidden: boolean | null
          listed: boolean | null
          search_name: string | null
        }
        ComputedFields: "billing_hidden" | "listed" | "search_name"
        Insert: {
          accepted_vouchers?: string[]
          address: string
          address_complement?: string | null
          address_number?: string | null
          average_prep_time?: number | null
          average_price_cents?: number | null
          average_ticket?: number | null
          banner_url?: string | null
          business_hours?: Json | null
          city: string
          convenience_absorbed?: boolean
          cover_image_url?: string | null
          created_at?: string
          creation_request_id?: string | null
          cuisine_type?: string | null
          cuisine_types?: Json | null
          description?: string | null
          email: string
          features?: Json | null
          geofence_radius?: number | null
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          location?: Json | null
          logo_url?: string | null
          max_party_size?: number | null
          name: string
          neighborhood?: string | null
          noowe_category?: string | null
          opening_hours?: Json | null
          owner_id: string
          phone: string
          plan_prompted_at?: string | null
          price_range?: string | null
          rating?: number
          service_config?: Json | null
          service_models?:
            | Database["public"]["Enums"]["noowe_service_model"][]
            | null
          service_type: string
          settings?: Json | null
          setup_progress?: NonNullable<Json>
          state: string
          tax_regime?: string | null
          total_reviews?: number
          updated_at?: string
          zip_code: string
        }
        Update: {
          accepted_vouchers?: string[]
          address?: string
          address_complement?: string | null
          address_number?: string | null
          average_prep_time?: number | null
          average_price_cents?: number | null
          average_ticket?: number | null
          banner_url?: string | null
          business_hours?: Json | null
          city?: string
          convenience_absorbed?: boolean
          cover_image_url?: string | null
          created_at?: string
          creation_request_id?: string | null
          cuisine_type?: string | null
          cuisine_types?: Json | null
          description?: string | null
          email?: string
          features?: Json | null
          geofence_radius?: number | null
          id?: string
          is_active?: boolean
          lat?: number | null
          lng?: number | null
          location?: Json | null
          logo_url?: string | null
          max_party_size?: number | null
          name?: string
          neighborhood?: string | null
          noowe_category?: string | null
          opening_hours?: Json | null
          owner_id?: string
          phone?: string
          plan_prompted_at?: string | null
          price_range?: string | null
          rating?: number
          service_config?: Json | null
          service_models?:
            | Database["public"]["Enums"]["noowe_service_model"][]
            | null
          service_type?: string
          settings?: Json | null
          setup_progress?: NonNullable<Json>
          state?: string
          tax_regime?: string | null
          total_reviews?: number
          updated_at?: string
          zip_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurants_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      review_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          ambiance_rating: number | null
          comment: string | null
          created_at: string
          deleted_at: string | null
          food_rating: number | null
          helpful_count: number
          id: string
          images: string | null
          is_verified: boolean
          is_visible: boolean
          order_id: string | null
          owner_responded_at: string | null
          owner_response: string | null
          rating: number
          restaurant_id: string
          sentiment: string | null
          sentiment_analysis: Json | null
          service_rating: number | null
          staff_user_id: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
          value_rating: number | null
        }
        ComputedFields: never
        Insert: {
          ambiance_rating?: number | null
          comment?: string | null
          created_at?: string
          deleted_at?: string | null
          food_rating?: number | null
          helpful_count?: number
          id?: string
          images?: string | null
          is_verified?: boolean
          is_visible?: boolean
          order_id?: string | null
          owner_responded_at?: string | null
          owner_response?: string | null
          rating: number
          restaurant_id: string
          sentiment?: string | null
          sentiment_analysis?: Json | null
          service_rating?: number | null
          staff_user_id?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id: string
          value_rating?: number | null
        }
        Update: {
          ambiance_rating?: number | null
          comment?: string | null
          created_at?: string
          deleted_at?: string | null
          food_rating?: number | null
          helpful_count?: number
          id?: string
          images?: string | null
          is_verified?: boolean
          is_visible?: boolean
          order_id?: string | null
          owner_responded_at?: string | null
          owner_response?: string | null
          rating?: number
          restaurant_id?: string
          sentiment?: string | null
          sentiment_analysis?: Json | null
          service_rating?: number | null
          staff_user_id?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string
          value_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_staff_user_id_fkey"
            columns: ["staff_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permission_overrides: {
        Row: {
          allowed: boolean
          created_at: string
          granted_by: string | null
          permission: string
          restaurant_id: string
          role: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allowed: boolean
          created_at?: string
          granted_by?: string | null
          permission: string
          restaurant_id: string
          role: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at?: string
          user_id: string
        }
        Update: {
          allowed?: boolean
          created_at?: string
          granted_by?: string | null
          permission?: string
          restaurant_id?: string
          role?: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permission_overrides_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          is_system: boolean
          key: string
          label: string
          privilege_level: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          is_system?: boolean
          key: string
          label: string
          privilege_level?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          is_system?: boolean
          key?: string
          label?: string
          privilege_level?: number
          updated_at?: string
        }
        Relationships: []
      }
      security_incidents: {
        Row: {
          affected_data_types: string
          affected_users_count: number
          anpd_notified: boolean
          anpd_notified_at: string | null
          assigned_to: string | null
          contained_at: string | null
          created_at: string
          description: string
          detected_at: string
          id: string
          incident_type: string
          remediation_steps: string | null
          reported_by: string
          resolved_at: string | null
          response_deadline: string
          root_cause: string | null
          severity: string
          status: string
          title: string
          updated_at: string
          users_notified: boolean
          users_notified_at: string | null
        }
        ComputedFields: never
        Insert: {
          affected_data_types: string
          affected_users_count: number
          anpd_notified: boolean
          anpd_notified_at?: string | null
          assigned_to?: string | null
          contained_at?: string | null
          created_at: string
          description: string
          detected_at: string
          id?: string
          incident_type: string
          remediation_steps?: string | null
          reported_by: string
          resolved_at?: string | null
          response_deadline: string
          root_cause?: string | null
          severity: string
          status: string
          title: string
          updated_at: string
          users_notified: boolean
          users_notified_at?: string | null
        }
        Update: {
          affected_data_types?: string
          affected_users_count?: number
          anpd_notified?: boolean
          anpd_notified_at?: string | null
          assigned_to?: string | null
          contained_at?: string | null
          created_at?: string
          description?: string
          detected_at?: string
          id?: string
          incident_type?: string
          remediation_steps?: string | null
          reported_by?: string
          resolved_at?: string | null
          response_deadline?: string
          root_cause?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
          users_notified?: boolean
          users_notified_at?: string | null
        }
        Relationships: []
      }
      service_calls: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          call_type: string
          called_at: string
          created_at: string
          id: string
          message: string | null
          resolved_at: string | null
          resolved_by: string | null
          restaurant_id: string
          status: string
          table_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          call_type: string
          called_at: string
          created_at: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id: string
          status: string
          table_id?: string | null
          updated_at: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          call_type?: string
          called_at?: string
          created_at?: string
          id?: string
          message?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          restaurant_id?: string
          status?: string
          table_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shifts: {
        Row: {
          actual_end_time: string | null
          actual_start_time: string | null
          area: string | null
          break_minutes: number | null
          created_at: string
          date: string
          end_time: string
          hourly_rate: number | null
          id: string
          is_overtime: boolean
          notes: string | null
          restaurant_id: string
          role: string | null
          staff_id: string
          start_time: string
          station_id: string | null
          status: string
          total_pay: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          area?: string | null
          break_minutes?: number | null
          created_at: string
          date: string
          end_time: string
          hourly_rate?: number | null
          id?: string
          is_overtime: boolean
          notes?: string | null
          restaurant_id: string
          role?: string | null
          staff_id: string
          start_time: string
          station_id?: string | null
          status: string
          total_pay?: number | null
          updated_at: string
        }
        Update: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          area?: string | null
          break_minutes?: number | null
          created_at?: string
          date?: string
          end_time?: string
          hourly_rate?: number | null
          id?: string
          is_overtime?: boolean
          notes?: string | null
          restaurant_id?: string
          role?: string | null
          staff_id?: string
          start_time?: string
          station_id?: string | null
          status?: string
          total_pay?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shifts_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "cook_stations"
            referencedColumns: ["id"]
          },
        ]
      }
      simulation_leads: {
        Row: {
          acts_completed: number | null
          completed: boolean
          created_at: string
          cta_clicked: string | null
          id: string
          language: string | null
          model: string
          pain_points: string[] | null
          pillar: string | null
          profile: string
          time_per_act: Json | null
          total_time_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          acts_completed?: number | null
          completed?: boolean
          created_at?: string
          cta_clicked?: string | null
          id?: string
          language?: string | null
          model: string
          pain_points?: string[] | null
          pillar?: string | null
          profile: string
          time_per_act?: Json | null
          total_time_seconds?: number | null
        }
        Update: {
          acts_completed?: number | null
          completed?: boolean
          created_at?: string
          cta_clicked?: string | null
          id?: string
          language?: string | null
          model?: string
          pain_points?: string[] | null
          pillar?: string | null
          profile?: string
          time_per_act?: Json | null
          total_time_seconds?: number | null
        }
        Relationships: []
      }
      staff_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string | null
          expires_at: string
          id: string
          invited_by: string
          primary_role: Database["public"]["Enums"]["user_roles_role_enum"]
          restaurant_id: string
          roles: Database["public"]["Enums"]["user_roles_role_enum"][]
          status: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string | null
          expires_at: string
          id?: string
          invited_by: string
          primary_role: Database["public"]["Enums"]["user_roles_role_enum"]
          restaurant_id: string
          roles: Database["public"]["Enums"]["user_roles_role_enum"][]
          status?: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          invited_by?: string
          primary_role?: Database["public"]["Enums"]["user_roles_role_enum"]
          restaurant_id?: string
          roles?: Database["public"]["Enums"]["user_roles_role_enum"][]
          status?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_invites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_tasks: {
        Row: {
          audience_roles: Database["public"]["Enums"]["user_roles_role_enum"][]
          claimed_at: string | null
          claimed_by: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          dedupe_key: string
          detail: string | null
          entity_id: string | null
          entity_type: string | null
          event_id: string | null
          id: string
          kind: string
          order_id: string | null
          priority: number
          responsible_user_id: string | null
          restaurant_id: string
          status: string
          table_id: string | null
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_roles: Database["public"]["Enums"]["user_roles_role_enum"][]
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          dedupe_key: string
          detail?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          id?: string
          kind: string
          order_id?: string | null
          priority?: number
          responsible_user_id?: string | null
          restaurant_id: string
          status?: string
          table_id?: string | null
          task_type: string
          title: string
          updated_at?: string
        }
        Update: {
          audience_roles?: Database["public"]["Enums"]["user_roles_role_enum"][]
          claimed_at?: string | null
          claimed_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          dedupe_key?: string
          detail?: string | null
          entity_id?: string | null
          entity_type?: string | null
          event_id?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          priority?: number
          responsible_user_id?: string | null
          restaurant_id?: string
          status?: string
          table_id?: string | null
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_tasks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "domain_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_cards: {
        Row: {
          completed: boolean
          completed_at: string | null
          completed_cycles: number
          created_at: string
          current_stamps: number
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
          required_stamps: number
          restaurant_id: string
          reward_description: string
          service_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed: boolean
          completed_at?: string | null
          completed_cycles: number
          created_at: string
          current_stamps: number
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          required_stamps: number
          restaurant_id: string
          reward_description: string
          service_type: string
          updated_at: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          completed_cycles?: number
          created_at?: string
          current_stamps?: number
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          required_stamps?: number
          restaurant_id?: string
          reward_description?: string
          service_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_cards_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_cards_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stamp_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_items: {
        Row: {
          current_quantity: number
          id: string
          ingredient_id: string
          last_purchase_date: string | null
          last_purchase_price: number | null
          max_quantity: number | null
          min_quantity: number | null
          restaurant_id: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_quantity: number
          id?: string
          ingredient_id: string
          last_purchase_date?: string | null
          last_purchase_price?: number | null
          max_quantity?: number | null
          min_quantity?: number | null
          restaurant_id: string
          unit: string
          updated_at: string
        }
        Update: {
          current_quantity?: number
          id?: string
          ingredient_id?: string
          last_purchase_date?: string | null
          last_purchase_price?: number | null
          max_quantity?: number | null
          min_quantity?: number | null
          restaurant_id?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          ingredient_id: string
          notes: string | null
          quantity: number
          quantity_after: number
          quantity_before: number
          reference_id: string | null
          reference_type: string | null
          restaurant_id: string
          stock_item_id: string
          type: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          created_at: string
          created_by?: string | null
          id?: string
          ingredient_id: string
          notes?: string | null
          quantity: number
          quantity_after: number
          quantity_before: number
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id: string
          stock_item_id: string
          type: string
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          ingredient_id?: string
          notes?: string | null
          quantity?: number
          quantity_after?: number
          quantity_before?: number
          reference_id?: string | null
          reference_type?: string | null
          restaurant_id?: string
          stock_item_id?: string
          type?: string
          unit_cost?: number | null
        }
        Relationships: []
      }
      subscription_invoice_lines: {
        Row: {
          amount_cents: number
          created_at: string
          description: string
          id: string
          invoice_id: string
          kind: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          kind: string
          restaurant_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          kind?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "subscription_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_invoice_lines_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_invoices: {
        Row: {
          attempts: number
          checkout_url: string | null
          claimed_at: string | null
          created_at: string
          due_at: string
          id: string
          kind: string
          last_error: string | null
          nfse_attempts: number
          nfse_claimed_at: string | null
          nfse_error: string | null
          nfse_provider_ref: string | null
          nfse_status: string
          nfse_url: string | null
          notified_overdue: boolean
          paid_at: string | null
          period_end: string
          period_start: string
          promo_months: number
          provider_ref: string | null
          restaurant_id: string
          status: string
          subtotal_cents: number
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          checkout_url?: string | null
          claimed_at?: string | null
          created_at?: string
          due_at: string
          id?: string
          kind: string
          last_error?: string | null
          nfse_attempts?: number
          nfse_claimed_at?: string | null
          nfse_error?: string | null
          nfse_provider_ref?: string | null
          nfse_status?: string
          nfse_url?: string | null
          notified_overdue?: boolean
          paid_at?: string | null
          period_end: string
          period_start: string
          promo_months?: number
          provider_ref?: string | null
          restaurant_id: string
          status?: string
          subtotal_cents: number
          total_cents: number
        }
        Update: {
          attempts?: number
          checkout_url?: string | null
          claimed_at?: string | null
          created_at?: string
          due_at?: string
          id?: string
          kind?: string
          last_error?: string | null
          nfse_attempts?: number
          nfse_claimed_at?: string | null
          nfse_error?: string | null
          nfse_provider_ref?: string | null
          nfse_status?: string
          nfse_url?: string | null
          notified_overdue?: boolean
          paid_at?: string | null
          period_end?: string
          period_start?: string
          promo_months?: number
          provider_ref?: string | null
          restaurant_id?: string
          status?: string
          subtotal_cents?: number
          total_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscription_invoices_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_item_mappings: {
        Row: {
          conversion_factor: number | null
          created_at: string
          external_item_description: string
          external_ncm: string | null
          id: string
          ingredient_id: string
          restaurant_id: string
          supplier_cnpj: string
        }
        ComputedFields: never
        Insert: {
          conversion_factor?: number | null
          created_at: string
          external_item_description: string
          external_ncm?: string | null
          id?: string
          ingredient_id: string
          restaurant_id: string
          supplier_cnpj: string
        }
        Update: {
          conversion_factor?: number | null
          created_at?: string
          external_item_description?: string
          external_ncm?: string | null
          id?: string
          ingredient_id?: string
          restaurant_id?: string
          supplier_cnpj?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          address: string | null
          cnpj: string | null
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          restaurant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          cnpj?: string | null
          contact_name?: string | null
          created_at: string
          email?: string | null
          id?: string
          is_active: boolean
          name: string
          notes?: string | null
          phone?: string | null
          restaurant_id: string
          updated_at: string
        }
        Update: {
          address?: string | null
          cnpj?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          restaurant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tab_items: {
        Row: {
          created_at: string
          customizations: Json | null
          discount_amount: number
          discount_reason: string | null
          id: string
          is_round_repeat: boolean
          menu_item_id: string
          ordered_by_user_id: string
          prepared_at: string | null
          prepared_by: string | null
          quantity: number
          special_instructions: string | null
          status: string
          tab_id: string
          total_price: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          customizations?: Json | null
          discount_amount: number
          discount_reason?: string | null
          id?: string
          is_round_repeat: boolean
          menu_item_id: string
          ordered_by_user_id: string
          prepared_at?: string | null
          prepared_by?: string | null
          quantity: number
          special_instructions?: string | null
          status: string
          tab_id: string
          total_price: number
          unit_price: number
          updated_at: string
        }
        Update: {
          created_at?: string
          customizations?: Json | null
          discount_amount?: number
          discount_reason?: string | null
          id?: string
          is_round_repeat?: boolean
          menu_item_id?: string
          ordered_by_user_id?: string
          prepared_at?: string | null
          prepared_by?: string | null
          quantity?: number
          special_instructions?: string | null
          status?: string
          tab_id?: string
          total_price?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      tab_members: {
        Row: {
          amount_consumed: number
          amount_paid: number
          credit_contribution: number
          id: string
          joined_at: string
          left_at: string | null
          role: string
          status: string
          tab_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_consumed: number
          amount_paid: number
          credit_contribution: number
          id?: string
          joined_at: string
          left_at?: string | null
          role: string
          status: string
          tab_id: string
          updated_at: string
          user_id: string
        }
        Update: {
          amount_consumed?: number
          amount_paid?: number
          credit_contribution?: number
          id?: string
          joined_at?: string
          left_at?: string | null
          role?: string
          status?: string
          tab_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tab_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string | null
          payment_details: Json | null
          payment_method: string
          status: string
          tab_id: string
          tip_amount: number
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at: string
          id?: string
          idempotency_key?: string | null
          payment_details?: Json | null
          payment_method: string
          status: string
          tab_id: string
          tip_amount: number
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          payment_details?: Json | null
          payment_method?: string
          status?: string
          tab_id?: string
          tip_amount?: number
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      table_payment_allocations: {
        Row: {
          amount_cents: number
          gateway_transaction_id: string
          order_item_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          gateway_transaction_id: string
          order_item_id: string
        }
        Update: {
          amount_cents?: number
          gateway_transaction_id?: string
          order_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_payment_allocations_gateway_transaction_id_fkey"
            columns: ["gateway_transaction_id"]
            isOneToOne: false
            referencedRelation: "gateway_transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_payment_allocations_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      table_qr_codes: {
        Row: {
          color_primary: string
          color_secondary: string | null
          created_at: string
          expires_at: string | null
          generated_by: string | null
          id: string
          is_active: boolean
          logo_included: boolean
          qr_code_data: string
          qr_code_image: string | null
          restaurant_id: string
          signature: string
          style: string
          table_id: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          color_primary: string
          color_secondary?: string | null
          created_at: string
          expires_at?: string | null
          generated_by?: string | null
          id?: string
          is_active: boolean
          logo_included: boolean
          qr_code_data: string
          qr_code_image?: string | null
          restaurant_id: string
          signature: string
          style: string
          table_id: string
          updated_at: string
          version: number
        }
        Update: {
          color_primary?: string
          color_secondary?: string | null
          created_at?: string
          expires_at?: string | null
          generated_by?: string | null
          id?: string
          is_active?: boolean
          logo_included?: boolean
          qr_code_data?: string
          qr_code_image?: string | null
          restaurant_id?: string
          signature?: string
          style?: string
          table_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "table_qr_codes_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      table_session_host_transfers: {
        Row: {
          created_at: string
          from_participant_id: string
          id: string
          responded_at: string | null
          status: string
          table_session_id: string
          to_participant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_participant_id: string
          id?: string
          responded_at?: string | null
          status?: string
          table_session_id: string
          to_participant_id: string
        }
        Update: {
          created_at?: string
          from_participant_id?: string
          id?: string
          responded_at?: string | null
          status?: string
          table_session_id?: string
          to_participant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_session_host_transfers_from_participant_id_fkey"
            columns: ["from_participant_id"]
            isOneToOne: false
            referencedRelation: "table_session_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_host_transfers_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_host_transfers_to_participant_id_fkey"
            columns: ["to_participant_id"]
            isOneToOne: false
            referencedRelation: "table_session_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_session_invites: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          id: string
          max_uses: number | null
          revoked_at: string | null
          short_code_hash: string | null
          table_session_id: string
          token: string
          token_hash: string | null
          uses: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          short_code_hash?: string | null
          table_session_id: string
          token: string
          token_hash?: string | null
          uses?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          max_uses?: number | null
          revoked_at?: string | null
          short_code_hash?: string | null
          table_session_id?: string
          token?: string
          token_hash?: string | null
          uses?: number
        }
        Relationships: [
          {
            foreignKeyName: "table_session_invites_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_invites_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      table_session_participants: {
        Row: {
          added_by: string | null
          display_name: string | null
          id: string
          is_host: boolean
          is_kid: boolean
          joined_at: string
          kid_age: number | null
          kid_allergies: string | null
          left_unpaid_at: string | null
          seat_count: number
          table_session_id: string
          user_id: string | null
          walkout_at: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          display_name?: string | null
          id?: string
          is_host?: boolean
          is_kid?: boolean
          joined_at?: string
          kid_age?: number | null
          kid_allergies?: string | null
          left_unpaid_at?: string | null
          seat_count?: number
          table_session_id: string
          user_id?: string | null
          walkout_at?: string | null
        }
        Update: {
          added_by?: string | null
          display_name?: string | null
          id?: string
          is_host?: boolean
          is_kid?: boolean
          joined_at?: string
          kid_age?: number | null
          kid_allergies?: string | null
          left_unpaid_at?: string | null
          seat_count?: number
          table_session_id?: string
          user_id?: string | null
          walkout_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "table_session_participants_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_participants_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      table_session_user_invites: {
        Row: {
          capacity_request_id: string | null
          closed_reason: string | null
          created_at: string
          expires_at: string
          id: string
          invitee_id: string
          inviter_id: string
          responded_at: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["noowe_table_user_invite_status"]
          table_session_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity_request_id?: string | null
          closed_reason?: string | null
          created_at?: string
          expires_at: string
          id?: string
          invitee_id: string
          inviter_id: string
          responded_at?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["noowe_table_user_invite_status"]
          table_session_id: string
          updated_at?: string
        }
        Update: {
          capacity_request_id?: string | null
          closed_reason?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          responded_at?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["noowe_table_user_invite_status"]
          table_session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_session_user_invites_capacity_request_id_fkey"
            columns: ["capacity_request_id"]
            isOneToOne: false
            referencedRelation: "capacity_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_user_invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_user_invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_user_invites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_session_user_invites_table_session_id_fkey"
            columns: ["table_session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      table_sessions: {
        Row: {
          billing_started_at: string | null
          billing_status: Database["public"]["Enums"]["noowe_session_billing_status"]
          created_at: string
          customer_id: string | null
          declared_party_size: number | null
          ended_at: string | null
          family_mode: boolean
          guest_count: number
          guest_name: string | null
          guest_user_ids: NonNullable<Json>
          id: string
          idle_alerted_at: string | null
          last_activity: string
          notes: string | null
          previous_table_id: string | null
          primary_user_id: string | null
          qr_code_id: string | null
          reopened_at: string | null
          reopened_count: number
          reservation_id: string | null
          restaurant_id: string
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          standalone_origin_table_id: string | null
          started_at: string
          status: string
          table_id: string
          total_amount_cents: number | null
          total_orders: number
          total_spent_cents: number | null
          updated_at: string
          waitlist_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_started_at?: string | null
          billing_status?: Database["public"]["Enums"]["noowe_session_billing_status"]
          created_at?: string
          customer_id?: string | null
          declared_party_size?: number | null
          ended_at?: string | null
          family_mode?: boolean
          guest_count?: number
          guest_name?: string | null
          guest_user_ids?: NonNullable<Json>
          id?: string
          idle_alerted_at?: string | null
          last_activity?: string
          notes?: string | null
          previous_table_id?: string | null
          primary_user_id?: string | null
          qr_code_id?: string | null
          reopened_at?: string | null
          reopened_count?: number
          reservation_id?: string | null
          restaurant_id: string
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          standalone_origin_table_id?: string | null
          started_at?: string
          status?: string
          table_id: string
          total_amount_cents?: number | null
          total_orders?: number
          total_spent_cents?: number | null
          updated_at?: string
          waitlist_entry_id?: string | null
        }
        Update: {
          billing_started_at?: string | null
          billing_status?: Database["public"]["Enums"]["noowe_session_billing_status"]
          created_at?: string
          customer_id?: string | null
          declared_party_size?: number | null
          ended_at?: string | null
          family_mode?: boolean
          guest_count?: number
          guest_name?: string | null
          guest_user_ids?: NonNullable<Json>
          id?: string
          idle_alerted_at?: string | null
          last_activity?: string
          notes?: string | null
          previous_table_id?: string | null
          primary_user_id?: string | null
          qr_code_id?: string | null
          reopened_at?: string | null
          reopened_count?: number
          reservation_id?: string | null
          restaurant_id?: string
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          standalone_origin_table_id?: string | null
          started_at?: string
          status?: string
          table_id?: string
          total_amount_cents?: number | null
          total_orders?: number
          total_spent_cents?: number | null
          updated_at?: string
          waitlist_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "table_sessions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_previous_table_id_fkey"
            columns: ["previous_table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_qr_code_id_fkey"
            columns: ["qr_code_id"]
            isOneToOne: false
            referencedRelation: "table_qr_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_standalone_origin_table_id_fkey"
            columns: ["standalone_origin_table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_waitlist_entry_id_fkey"
            columns: ["waitlist_entry_id"]
            isOneToOne: false
            referencedRelation: "waitlist_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          assigned_waiter_id: string | null
          created_at: string
          height: number
          id: string
          is_standalone: boolean
          merged_at: string | null
          merged_into_id: string | null
          notes: string | null
          occupied_since: string | null
          position_x: number | null
          position_y: number | null
          qr_code: string | null
          restaurant_id: string
          seats: number
          section: string | null
          shape: string
          status: string
          table_number: string
          updated_at: string
          width: number
        }
        ComputedFields: never
        Insert: {
          assigned_waiter_id?: string | null
          created_at?: string
          height?: number
          id?: string
          is_standalone?: boolean
          merged_at?: string | null
          merged_into_id?: string | null
          notes?: string | null
          occupied_since?: string | null
          position_x?: number | null
          position_y?: number | null
          qr_code?: string | null
          restaurant_id: string
          seats: number
          section?: string | null
          shape?: string
          status?: string
          table_number: string
          updated_at?: string
          width?: number
        }
        Update: {
          assigned_waiter_id?: string | null
          created_at?: string
          height?: number
          id?: string
          is_standalone?: boolean
          merged_at?: string | null
          merged_into_id?: string | null
          notes?: string | null
          occupied_since?: string | null
          position_x?: number | null
          position_y?: number | null
          qr_code?: string | null
          restaurant_id?: string
          seats?: number
          section?: string | null
          shape?: string
          status?: string
          table_number?: string
          updated_at?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "tables_merged_into_id_fkey"
            columns: ["merged_into_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      tabs: {
        Row: {
          amount_paid: number
          closed_at: string | null
          cover_charge_credit: number
          created_at: string
          deposit_credit: number
          discount_amount: number
          host_user_id: string
          id: string
          invite_token: string | null
          metadata: Json | null
          preauth_amount: number | null
          preauth_transaction_id: string | null
          restaurant_id: string
          status: string
          subtotal: number
          table_id: string | null
          tip_amount: number
          total_amount: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          closed_at?: string | null
          cover_charge_credit: number
          created_at: string
          deposit_credit: number
          discount_amount: number
          host_user_id: string
          id?: string
          invite_token?: string | null
          metadata?: Json | null
          preauth_amount?: number | null
          preauth_transaction_id?: string | null
          restaurant_id: string
          status: string
          subtotal: number
          table_id?: string | null
          tip_amount: number
          total_amount: number
          type: string
          updated_at: string
        }
        Update: {
          amount_paid?: number
          closed_at?: string | null
          cover_charge_credit?: number
          created_at?: string
          deposit_credit?: number
          discount_amount?: number
          host_user_id?: string
          id?: string
          invite_token?: string | null
          metadata?: Json | null
          preauth_amount?: number | null
          preauth_transaction_id?: string | null
          restaurant_id?: string
          status?: string
          subtotal?: number
          table_id?: string | null
          tip_amount?: number
          total_amount?: number
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      tip_distribution_lines: {
        Row: {
          amount_cents: number
          created_at: string
          distribution_id: string
          id: string
          restaurant_id: string
          role: string | null
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          distribution_id: string
          id?: string
          restaurant_id: string
          role?: string | null
          user_id: string
          weight: number
        }
        Update: {
          amount_cents?: number
          created_at?: string
          distribution_id?: string
          id?: string
          restaurant_id?: string
          role?: string | null
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "tip_distribution_lines_distribution_id_fkey"
            columns: ["distribution_id"]
            isOneToOne: false
            referencedRelation: "tip_distributions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_distribution_lines_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_distribution_lines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tip_distributions: {
        Row: {
          created_at: string
          distributed_cents: number
          id: string
          mode: string
          operational_day_id: string
          pool_cents: number
          restaurant_id: string
          retained_cents: number
          retention_bps: number
          unallocated_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distributed_cents: number
          id?: string
          mode: string
          operational_day_id: string
          pool_cents: number
          restaurant_id: string
          retained_cents: number
          retention_bps: number
          unallocated_cents: number
        }
        Update: {
          created_at?: string
          distributed_cents?: number
          id?: string
          mode?: string
          operational_day_id?: string
          pool_cents?: number
          restaurant_id?: string
          retained_cents?: number
          retention_bps?: number
          unallocated_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "tip_distributions_operational_day_id_fkey"
            columns: ["operational_day_id"]
            isOneToOne: true
            referencedRelation: "operational_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tip_distributions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      tips: {
        Row: {
          amount_cents: number | null
          created_at: string
          customer_id: string
          distributed_at: string | null
          distribution_details: Json | null
          id: string
          message: string | null
          order_id: string | null
          restaurant_id: string
          staff_id: string | null
          status: string
          tip_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          created_at: string
          customer_id: string
          distributed_at?: string | null
          distribution_details?: Json | null
          id?: string
          message?: string | null
          order_id?: string | null
          restaurant_id: string
          staff_id?: string | null
          status: string
          tip_type: string
          updated_at: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          customer_id?: string
          distributed_at?: string | null
          distribution_details?: Json | null
          id?: string
          message?: string | null
          order_id?: string | null
          restaurant_id?: string
          staff_id?: string | null
          status?: string
          tip_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      token_blacklist: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          revoked_ip: string | null
          revoked_reason: string | null
          token_jti: string
          token_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          expires_at: string
          id?: string
          revoked_ip?: string | null
          revoked_reason?: string | null
          token_jti: string
          token_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          revoked_ip?: string | null
          revoked_reason?: string | null
          token_jti?: string
          token_type?: string
          user_id?: string
        }
        Relationships: []
      }
      unit_conversions: {
        Row: {
          created_at: string
          factor: number
          from_unit: string
          id: string
          ingredient_id: string | null
          restaurant_id: string | null
          to_unit: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          factor: number
          from_unit: string
          id?: string
          ingredient_id?: string | null
          restaurant_id?: string | null
          to_unit: string
        }
        Update: {
          created_at?: string
          factor?: number
          from_unit?: string
          id?: string
          ingredient_id?: string | null
          restaurant_id?: string | null
          to_unit?: string
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          accepted_at: string
          consent_type: string
          device_id: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          revoked_at: string | null
          user_agent: string | null
          user_id: string
          version: string
          version_hash: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_type: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id: string
          version: string
          version_hash?: string | null
        }
        Update: {
          accepted_at?: string
          consent_type?: string
          device_id?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string
          version?: string
          version_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_credentials: {
        Row: {
          created_at: string
          deleted_at: string
          failed_login_attempts: number
          id: string
          last_login_at: string | null
          last_login_ip: string | null
          locked_until: string | null
          mfa_backup_codes: string | null
          mfa_enabled: boolean
          mfa_secret: string | null
          password_changed_at: string | null
          password_hash: string
          password_history: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          deleted_at: string
          failed_login_attempts: number
          id?: string
          last_login_at?: string | null
          last_login_ip?: string | null
          locked_until?: string | null
          mfa_backup_codes?: string | null
          mfa_enabled: boolean
          mfa_secret?: string | null
          password_changed_at?: string | null
          password_hash: string
          password_history?: string | null
          updated_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string
          failed_login_attempts?: number
          id?: string
          last_login_at?: string | null
          last_login_ip?: string | null
          locked_until?: string | null
          mfa_backup_codes?: string | null
          mfa_enabled?: boolean
          mfa_secret?: string | null
          password_changed_at?: string | null
          password_hash?: string
          password_history?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          deactivated_at: string | null
          deactivation_reason: string | null
          id: string
          is_active: boolean
          is_primary: boolean
          restaurant_id: string
          role: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deactivated_at?: string | null
          deactivation_reason?: string | null
          id?: string
          is_active?: boolean
          is_primary?: boolean
          restaurant_id: string
          role: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deactivated_at?: string | null
          deactivation_reason?: string | null
          id?: string
          is_active?: boolean
          is_primary?: boolean
          restaurant_id?: string
          role?: Database["public"]["Enums"]["user_roles_role_enum"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sanctions: {
        Row: {
          active: boolean
          created_at: string
          defense_deadline: string | null
          defense_submitted: boolean
          defense_text: string | null
          evidence: NonNullable<Json>
          id: string
          notice_sent_at: string | null
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          sanction_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active: boolean
          created_at: string
          defense_deadline?: string | null
          defense_submitted: boolean
          defense_text?: string | null
          evidence: NonNullable<Json>
          id?: string
          notice_sent_at?: string | null
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanction_type: string
          updated_at: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          defense_deadline?: string | null
          defense_submitted?: boolean
          defense_text?: string | null
          evidence?: NonNullable<Json>
          id?: string
          notice_sent_at?: string | null
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanction_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          created_at: string
          email: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      vip_table_guests: {
        Row: {
          checked_in_at: string | null
          credit_contribution: number
          email: string | null
          entry_id: string | null
          id: string
          invite_token: string
          invited_at: string
          name: string | null
          phone: string | null
          reservation_id: string
          responded_at: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          credit_contribution: number
          email?: string | null
          entry_id?: string | null
          id?: string
          invite_token: string
          invited_at: string
          name?: string | null
          phone?: string | null
          reservation_id: string
          responded_at?: string | null
          status: string
          updated_at: string
          user_id?: string | null
        }
        Update: {
          checked_in_at?: string | null
          credit_contribution?: number
          email?: string | null
          entry_id?: string | null
          id?: string
          invite_token?: string
          invited_at?: string
          name?: string | null
          phone?: string | null
          reservation_id?: string
          responded_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      vip_table_reservations: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          confirmation_deadline: string | null
          confirmed_at: string | null
          created_at: string
          deposit_amount: number
          deposit_credit: number
          deposit_transaction_id: string | null
          event_date: string
          host_user_id: string
          id: string
          invite_token: string | null
          metadata: Json | null
          minimum_spend: number
          party_size: number
          restaurant_id: string
          special_requests: string | null
          status: string
          table_id: string | null
          table_type_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          confirmation_deadline?: string | null
          confirmed_at?: string | null
          created_at: string
          deposit_amount: number
          deposit_credit: number
          deposit_transaction_id?: string | null
          event_date: string
          host_user_id: string
          id?: string
          invite_token?: string | null
          metadata?: Json | null
          minimum_spend: number
          party_size: number
          restaurant_id: string
          special_requests?: string | null
          status: string
          table_id?: string | null
          table_type_id: string
          updated_at: string
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          confirmation_deadline?: string | null
          confirmed_at?: string | null
          created_at?: string
          deposit_amount?: number
          deposit_credit?: number
          deposit_transaction_id?: string | null
          event_date?: string
          host_user_id?: string
          id?: string
          invite_token?: string | null
          metadata?: Json | null
          minimum_spend?: number
          party_size?: number
          restaurant_id?: string
          special_requests?: string | null
          status?: string
          table_id?: string | null
          table_type_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      vip_table_tab_items: {
        Row: {
          created_at: string
          id: string
          menu_item_id: string
          ordered_by_user_id: string
          quantity: number
          special_instructions: string | null
          status: string
          table_tab_id: string
          total_price: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          id?: string
          menu_item_id: string
          ordered_by_user_id: string
          quantity: number
          special_instructions?: string | null
          status: string
          table_tab_id: string
          total_price: number
          unit_price: number
          updated_at: string
        }
        Update: {
          created_at?: string
          id?: string
          menu_item_id?: string
          ordered_by_user_id?: string
          quantity?: number
          special_instructions?: string | null
          status?: string
          table_tab_id?: string
          total_price?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      vip_table_tabs: {
        Row: {
          amount_paid: number
          closed_at: string | null
          created_at: string
          deposit_credit: number
          entry_credits_total: number
          id: string
          minimum_spend_progress: number
          reservation_id: string
          status: string
          subtotal: number
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          closed_at?: string | null
          created_at: string
          deposit_credit: number
          entry_credits_total: number
          id?: string
          minimum_spend_progress: number
          reservation_id: string
          status: string
          subtotal: number
          total_amount: number
          updated_at: string
        }
        Update: {
          amount_paid?: number
          closed_at?: string | null
          created_at?: string
          deposit_credit?: number
          entry_credits_total?: number
          id?: string
          minimum_spend_progress?: number
          reservation_id?: string
          status?: string
          subtotal?: number
          total_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      waiter_calls: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          created_at: string
          id: string
          notes: string | null
          reason: string
          resolved_at: string | null
          restaurant_id: string
          status: string
          tab_id: string | null
          table_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reason: string
          resolved_at?: string | null
          restaurant_id: string
          status?: string
          tab_id?: string | null
          table_id?: string | null
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          reason?: string
          resolved_at?: string | null
          restaurant_id?: string
          status?: string
          tab_id?: string | null
          table_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      waitlist: {
        Row: {
          city: string | null
          created_at: string
          email: string
          id: string
          name: string
          phone: string | null
          state: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email: string
          id?: string
          name: string
          phone?: string | null
          state?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string | null
          state?: string | null
        }
        Relationships: []
      }
      waitlist_entries: {
        Row: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          called_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          estimated_wait_minutes?: number | null
          has_kids?: boolean
          id?: string
          kids_ages?: Json | null
          kids_allergies?: Json | null
          missed_calls?: number
          no_show_at?: string | null
          notes?: string | null
          party_size: number
          position: number
          preference?: string
          present_until?: string | null
          restaurant_id: string
          seated_at?: string | null
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status?: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number?: string | null
          updated_at?: string
          waitlist_bar_orders?: NonNullable<Json>
        }
        Update: {
          called_at?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          estimated_wait_minutes?: number | null
          has_kids?: boolean
          id?: string
          kids_ages?: Json | null
          kids_allergies?: Json | null
          missed_calls?: number
          no_show_at?: string | null
          notes?: string | null
          party_size?: number
          position?: number
          preference?: string
          present_until?: string | null
          restaurant_id?: string
          seated_at?: string | null
          service_model?:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status?: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number?: string | null
          updated_at?: string
          waitlist_bar_orders?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount_cents: number | null
          balance_after_cents: number | null
          balance_before_cents: number | null
          created_at: string
          description: string | null
          external_transaction_id: string | null
          id: string
          idempotency_key: string | null
          metadata: Json | null
          order_id: string | null
          payment_method_id: string | null
          transaction_type: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          balance_after_cents?: number | null
          balance_before_cents?: number | null
          created_at?: string
          description?: string | null
          external_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          order_id?: string | null
          payment_method_id?: string | null
          transaction_type: string
          wallet_id: string
        }
        Update: {
          amount_cents?: number | null
          balance_after_cents?: number | null
          balance_before_cents?: number | null
          created_at?: string
          description?: string | null
          external_transaction_id?: string | null
          id?: string
          idempotency_key?: string | null
          metadata?: Json | null
          order_id?: string | null
          payment_method_id?: string | null
          transaction_type?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance_cents: number | null
          created_at: string
          daily_limit_cents: number | null
          id: string
          is_active: boolean
          max_balance_cents: number | null
          metadata: Json | null
          monthly_limit_cents: number | null
          restaurant_id: string | null
          updated_at: string
          user_id: string | null
          wallet_type: string
        }
        ComputedFields: never
        Insert: {
          balance_cents?: number | null
          created_at?: string
          daily_limit_cents?: number | null
          id?: string
          is_active?: boolean
          max_balance_cents?: number | null
          metadata?: Json | null
          monthly_limit_cents?: number | null
          restaurant_id?: string | null
          updated_at?: string
          user_id?: string | null
          wallet_type: string
        }
        Update: {
          balance_cents?: number | null
          created_at?: string
          daily_limit_cents?: number | null
          id?: string
          is_active?: boolean
          max_balance_cents?: number | null
          metadata?: Json | null
          monthly_limit_cents?: number | null
          restaurant_id?: string | null
          updated_at?: string
          user_id?: string | null
          wallet_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          created_at: string
          delivered_at: string | null
          error_message: string | null
          event_type: string
          id: string
          max_retries: number
          next_retry_at: string | null
          payload: NonNullable<Json>
          response_body: string | null
          response_code: number | null
          retry_count: number
          status: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          delivered_at?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          max_retries: number
          next_retry_at?: string | null
          payload: NonNullable<Json>
          response_body?: string | null
          response_code?: number | null
          retry_count: number
          status: string
          subscription_id: string
        }
        Update: {
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          max_retries?: number
          next_retry_at?: string | null
          payload?: NonNullable<Json>
          response_body?: string | null
          response_code?: number | null
          retry_count?: number
          status?: string
          subscription_id?: string
        }
        Relationships: []
      }
      webhook_subscriptions: {
        Row: {
          created_at: string
          description: string | null
          events: string
          failure_count: number
          headers: Json | null
          id: string
          is_active: boolean
          last_failure_at: string | null
          last_success_at: string | null
          last_triggered_at: string | null
          restaurant_id: string
          secret: string | null
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          description?: string | null
          events: string
          failure_count: number
          headers?: Json | null
          id?: string
          is_active: boolean
          last_failure_at?: string | null
          last_success_at?: string | null
          last_triggered_at?: string | null
          restaurant_id: string
          secret?: string | null
          updated_at: string
          url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          events?: string
          failure_count?: number
          headers?: Json | null
          id?: string
          is_active?: boolean
          last_failure_at?: string | null
          last_success_at?: string | null
          last_triggered_at?: string | null
          restaurant_id?: string
          secret?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_legal_terms: {
        Args: { p_privacy_version: string; p_terms_version: string }
        Returns: undefined
      }
      billing_hidden: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["restaurants"]["Row"],
            Database["public"]["Tables"]["restaurants"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      clear_my_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      configure_customer_push_dispatch: {
        Args: { p_project_url: string; p_service_role_key: string }
        Returns: undefined
      }
      create_my_restaurant: {
        Args: {
          p_address?: string
          p_city?: string
          p_email: string
          p_name: string
          p_phone: string
          p_request_id?: string
          p_service_type?: string
          p_state?: string
          p_zip_code?: string
        }
        Returns: Json
      }
      create_restaurant_special_request: {
        Args: {
          p_action_label?: string
          p_customer_id?: string
          p_description: string
          p_due_at?: string
          p_metadata?: Json
          p_priority?: number
          p_request_type: string
          p_reservation_id?: string
          p_restaurant_id: string
          p_table_id?: string
          p_table_session_id?: string
          p_title: string
        }
        Returns: Json
      }
      create_service_call: {
        Args: {
          p_call_type?: string
          p_message?: string
          p_restaurant_id: string
          p_table_id?: string
        }
        Returns: Json
      }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      customer_abandon_share: { Args: { p_share_id: string }; Returns: Json }
      customer_accept_reservation_invite: {
        Args: { p_token: string }
        Returns: string
      }
      customer_accept_table_user_invite: {
        Args: { p_invite_id: string }
        Returns: Json
      }
      customer_add_card_payment_method: {
        Args: {
          p_brand: string
          p_card_type: string
          p_exp_month: string
          p_exp_year: string
          p_holder_name?: string
          p_last_four: string
          p_set_default?: boolean
        }
        Returns: Json
      }
      customer_add_lap_child: {
        Args: {
          p_kid_age?: number
          p_kid_allergies?: string
          p_name: string
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_add_pix_payment_method: {
        Args: { p_pix_key: string; p_set_default?: boolean }
        Returns: Json
      }
      customer_add_table_companion: {
        Args: {
          p_is_kid?: boolean
          p_kid_age?: number
          p_kid_allergies?: string
          p_name: string
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_add_table_companion_legacy_v1: {
        Args: {
          p_is_kid?: boolean
          p_kid_age?: number
          p_kid_allergies?: string
          p_name: string
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_apply_coupon: {
        Args: { p_code: string; p_share_id: string }
        Returns: Json
      }
      customer_apply_coupon_to_order: {
        Args: { p_code: string; p_order_id: string }
        Returns: Json
      }
      customer_bill_split_commit: {
        Args: {
          p_expected_version: string
          p_idempotency_key: string
          p_mode: Database["public"]["Enums"]["noowe_split_mode"]
          p_params: Json
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_bill_split_preview: {
        Args: {
          p_mode: Database["public"]["Enums"]["noowe_split_mode"]
          p_params?: Json
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_bill_summary: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_call_waiter: {
        Args: {
          p_call_type?: string
          p_message?: string
          p_restaurant_id: string
          p_table_id: string
        }
        Returns: Json
      }
      customer_cancel_order: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: {
          accepted_at: string | null
          actual_ready_at: string | null
          allergy_note: string | null
          attendant_id: string | null
          call_name: string | null
          cancellation_reason: string | null
          cart_fingerprint: string | null
          client_request_id: string | null
          completed_at: string | null
          consumption_mode: string | null
          convenience_fee_cents: number
          coupon_discount_cents: number
          coupon_id: string | null
          created_at: string
          customer_id: string
          delivery_address: Json | null
          delivery_address_text: string | null
          delivery_phone: string | null
          delivery_rider_eta: string | null
          discount_cents: number
          estimated_ready_at: string | null
          estimated_time: number | null
          fulfillment_status: Database["public"]["Enums"]["noowe_fulfillment_status"]
          id: string
          is_shared: boolean
          metadata: Json | null
          order_number: string | null
          order_type: Database["public"]["Enums"]["orders_order_type_enum"]
          origin_type: Database["public"]["Enums"]["noowe_order_origin"] | null
          paid_at: string | null
          party_size: number
          payment_expires_at: string | null
          payment_method: string | null
          payment_split_mode: string | null
          payment_status: Database["public"]["Enums"]["noowe_payment_status"]
          picked_up_at: string | null
          pickup_code: string | null
          pickup_code_day: string | null
          pickup_expires_at: string | null
          pickup_policy_accepted_at: string | null
          pickup_recall_count: number
          pickup_recalled_at: string | null
          pickup_slot_start: string | null
          refunded_cents: number
          restaurant_id: string
          service_fee_cents: number
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          service_model_review_required: boolean
          source: string
          source_order_id: string | null
          special_instructions: string | null
          status: Database["public"]["Enums"]["orders_status_enum"]
          subtotal_cents: number | null
          table_id: string | null
          table_session_id: string | null
          tax_cents: number | null
          tip_cents: number
          total_cents: number | null
          updated_at: string
          user_id: string | null
          waiter_id: string | null
          waitlist_entry_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_cancel_reservation: {
        Args: { p_reason?: string; p_reservation_id: string }
        Returns: {
          cancellation_reason: string | null
          checked_in_at: string | null
          confirmation_code: string
          created_at: string
          customer_id: string
          id: string
          metadata: Json | null
          notes: string | null
          party_size: number
          reservation_time: string
          restaurant_id: string
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          special_requests: string | null
          status: Database["public"]["Enums"]["reservations_status_enum"]
          table_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_cancel_table_user_invite: {
        Args: { p_invite_id: string }
        Returns: Json
      }
      customer_check_in: {
        Args: {
          p_party_size?: number
          p_qr_data: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
        }
        Returns: Json
      }
      customer_check_in_approved: {
        Args: { p_capacity_request_id: string }
        Returns: Json
      }
      customer_check_username_availability: {
        Args: { p_username: string }
        Returns: Json
      }
      customer_checkout_quote: {
        Args: {
          p_amount_cents: number
          p_restaurant_id: string
          p_scheduled?: boolean
          p_tip_bps?: number
          p_tip_cents?: number
        }
        Returns: Json
      }
      customer_claim_item: {
        Args: { p_order_item_id: string }
        Returns: undefined
      }
      customer_confirm_simulated_pix: {
        Args: { p_order_id: string }
        Returns: Json
      }
      customer_coupon_preview: {
        Args: {
          p_amount_cents: number
          p_code: string
          p_items: Json
          p_restaurant_id: string
          p_service_model?: string
        }
        Returns: Json
      }
      customer_create_order_v2: {
        Args: {
          p_call_name?: string
          p_client_request_id: string
          p_consumption_mode?: string
          p_items: Json
          p_pickup_policy_accepted?: boolean
          p_pickup_slot_start?: string
          p_restaurant_id: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
          p_table_session_id?: string
          p_waitlist_entry_id?: string
        }
        Returns: Json
      }
      customer_create_reservation: {
        Args: {
          p_party_size: number
          p_reservation_time: string
          p_restaurant_id: string
          p_special_requests?: string
        }
        Returns: {
          cancellation_reason: string | null
          checked_in_at: string | null
          confirmation_code: string
          created_at: string
          customer_id: string
          id: string
          metadata: Json | null
          notes: string | null
          party_size: number
          reservation_time: string
          restaurant_id: string
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          special_requests: string | null
          status: Database["public"]["Enums"]["reservations_status_enum"]
          table_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "reservations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_create_reservation_invite: {
        Args: { p_reservation_id: string }
        Returns: string
      }
      customer_create_review: {
        Args: {
          p_ambiance_rating?: number
          p_comment?: string
          p_food_rating?: number
          p_order_id: string
          p_rating?: number
          p_restaurant_id: string
          p_service_rating?: number
          p_tags?: string[]
        }
        Returns: {
          ambiance_rating: number | null
          comment: string | null
          created_at: string
          deleted_at: string | null
          food_rating: number | null
          helpful_count: number
          id: string
          images: string | null
          is_verified: boolean
          is_visible: boolean
          order_id: string | null
          owner_responded_at: string | null
          owner_response: string | null
          rating: number
          restaurant_id: string
          sentiment: string | null
          sentiment_analysis: Json | null
          service_rating: number | null
          staff_user_id: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
          value_rating: number | null
        }
        SetofOptions: {
          from: "*"
          to: "reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_create_table_invite: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_decline_table_user_invite: {
        Args: { p_invite_id: string }
        Returns: Json
      }
      customer_delete_review: {
        Args: { p_review_id: string }
        Returns: undefined
      }
      customer_delete_tax_document: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      customer_dev_check_in: {
        Args: {
          p_party_size?: number
          p_qr_data: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
        }
        Returns: Json
      }
      customer_dev_pick_table_qr: {
        Args: { p_restaurant_id?: string }
        Returns: Json
      }
      customer_dev_skip_prep: { Args: { p_order_id: string }; Returns: Json }
      customer_get_active_visit: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      customer_get_latest_reviewable_order: {
        Args: { p_restaurant_id: string }
        Returns: string
      }
      customer_get_menu_customizations: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      customer_get_order_item_preparers: {
        Args: { p_order_id: string }
        Returns: {
          chef_name: string
          order_item_id: string
        }[]
      }
      customer_get_receipt: { Args: { p_receipt_id: string }; Returns: Json }
      customer_get_table_bill: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_get_table_family_mode: {
        Args: { p_table_session_id: string }
        Returns: boolean
      }
      customer_get_table_user_invites: {
        Args: { p_invite_ids: string[] }
        Returns: Json
      }
      customer_get_tax_document: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      customer_get_waitlist_sections: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      customer_get_wallet_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      customer_join_table_invite: { Args: { p_token: string }; Returns: Json }
      customer_join_waitlist: {
        Args: {
          p_has_kids?: boolean
          p_party_size: number
          p_preference?: string
          p_restaurant_id: string
        }
        Returns: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_leave_table_session: {
        Args: { p_confirm_unpaid?: boolean; p_table_session_id: string }
        Returns: Json
      }
      customer_list_host_candidates: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_list_incoming_table_invites: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      customer_list_kid_activities: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      customer_list_notifications: {
        Args: { p_cursor?: string; p_limit?: number }
        Returns: Json
      }
      customer_list_reservations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      customer_list_saved_cards: {
        Args: { p_restaurant_id?: string }
        Returns: Json
      }
      customer_list_table_diners: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_list_table_session_user_invites: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_loyalty_levels: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      customer_my_table_balance: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_my_waitlist: {
        Args: Record<PropertyKey, never>
        Returns: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      customer_offer_host_transfer: {
        Args: { p_table_session_id: string; p_to_participant_id: string }
        Returns: Json
      }
      customer_open_table_session: {
        Args: { p_qr_data: string }
        Returns: Json
      }
      customer_order_custom_combo: {
        Args: {
          p_acompanhamento_item_id: string
          p_bebida_item_id: string
          p_lanche_item_id: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      customer_order_fiscal: { Args: { p_order_id: string }; Returns: Json }
      customer_order_payment_mode: {
        Args: { p_restaurant_id: string }
        Returns: string
      }
      customer_order_pending_charge: {
        Args: { p_order_id: string }
        Returns: number
      }
      customer_pay_bill_share: {
        Args: {
          p_idempotency_key: string
          p_payment_method: string
          p_split_plan_id: string
        }
        Returns: Json
      }
      customer_pay_share: {
        Args: {
          p_idempotency_key: string
          p_method: string
          p_share_id: string
          p_tip_cents?: number
        }
        Returns: Json
      }
      customer_pay_table_bill: {
        Args: {
          p_base_amount?: number
          p_idempotency_key?: string
          p_item_ids?: string[]
          p_payment_method?: string
          p_split_mode?: string
          p_table_session_id: string
          p_tip_percent?: number
        }
        Returns: Json
      }
      customer_pay_table_bill_legacy_v1: {
        Args: {
          p_base_amount?: number
          p_idempotency_key?: string
          p_item_ids?: string[]
          p_payment_method?: string
          p_split_mode?: string
          p_table_session_id: string
          p_tip_percent?: number
        }
        Returns: Json
      }
      customer_pending_host_transfer: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      customer_place_order: {
        Args: {
          p_client_request_id: string
          p_items: Json
          p_restaurant_id: string
          p_table_session_id: string
        }
        Returns: Json
      }
      customer_quick_pay_at_counter: {
        Args: { p_order_id: string }
        Returns: Json
      }
      customer_quick_service_status: {
        Args: { p_restaurant_ids: string[] }
        Returns: Json
      }
      customer_receipt_for_order: {
        Args: { p_order_id: string }
        Returns: string
      }
      customer_redeem_loyalty_reward: {
        Args: { p_loyalty_program_id: string; p_reward_code: string }
        Returns: Json
      }
      customer_refunded_sessions: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      customer_register_push_token: {
        Args: { p_device_info?: Json; p_platform: string; p_token: string }
        Returns: string
      }
      customer_remove_coupon: { Args: { p_share_id: string }; Returns: Json }
      customer_remove_coupon_from_order: {
        Args: { p_order_id: string }
        Returns: Json
      }
      customer_remove_payment_method: {
        Args: { p_payment_method_id: string }
        Returns: Json
      }
      customer_remove_table_companion: {
        Args: { p_diner_id: string }
        Returns: undefined
      }
      customer_reservation_availability: {
        Args: { p_restaurant_id: string; p_slots: string[] }
        Returns: {
          capacity: number
          remaining: number
          slot: string
        }[]
      }
      customer_reservation_check_in: {
        Args: { p_reservation_id: string }
        Returns: Json
      }
      customer_resolve_service_qr: {
        Args: { p_qr_data: string }
        Returns: Json
      }
      customer_respond_host_transfer: {
        Args: { p_accept: boolean; p_transfer_id: string }
        Returns: Json
      }
      customer_restaurant_live_status: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      customer_restaurants_live_status: {
        Args: { p_restaurant_ids: string[] }
        Returns: Json
      }
      customer_search_users_for_table: {
        Args: { p_query: string; p_table_session_id: string }
        Returns: Json
      }
      customer_send_table_user_invite: {
        Args: { p_invitee_username: string; p_table_session_id: string }
        Returns: Json
      }
      customer_set_default_payment_method: {
        Args: { p_payment_method_id: string }
        Returns: Json
      }
      customer_set_my_username: { Args: { p_username: string }; Returns: Json }
      customer_set_share_fee_waived: {
        Args: { p_share_id: string; p_waived: boolean }
        Returns: Json
      }
      customer_set_share_tip: {
        Args: { p_share_id: string; p_tip_cents: number }
        Returns: Json
      }
      customer_set_table_family_mode: {
        Args: { p_enabled: boolean; p_table_session_id: string }
        Returns: boolean
      }
      customer_set_waitlist_has_kids: {
        Args: { p_entry_id: string; p_has_kids: boolean }
        Returns: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_share_payment_mode: {
        Args: { p_share_id: string }
        Returns: string
      }
      customer_share_tip_options: {
        Args: { p_percents?: number[]; p_share_id: string }
        Returns: Json
      }
      customer_split_commit: {
        Args: {
          p_amount_cents?: number
          p_idempotency_key: string
          p_item_ids?: string[]
          p_split_mode: Database["public"]["Enums"]["noowe_split_mode"]
          p_table_session_id: string
          p_tip_bps?: number
        }
        Returns: Json
      }
      customer_split_preview: {
        Args: {
          p_amount_cents?: number
          p_item_ids?: string[]
          p_split_mode: Database["public"]["Enums"]["noowe_split_mode"]
          p_table_session_id: string
          p_tip_bps?: number
        }
        Returns: Json
      }
      customer_start_payment: {
        Args: {
          p_idempotency_key: string
          p_order_id: string
          p_payment_method: string
          p_tip_bps?: number
          p_tip_cents?: number
        }
        Returns: Json
      }
      customer_start_payment_simulated: {
        Args: {
          p_idempotency_key: string
          p_order_id: string
          p_payment_method: string
          p_tip_bps?: number
          p_tip_cents?: number
        }
        Returns: Json
      }
      customer_tip_quote: {
        Args: {
          p_amount_cents: number
          p_tip_bps?: number
          p_tip_cents?: number
        }
        Returns: Json
      }
      customer_transfer_wallet: {
        Args: {
          p_amount: number
          p_idempotency_key: string
          p_recipient_username: string
        }
        Returns: Json
      }
      customer_unclaim_item: {
        Args: { p_order_item_id: string }
        Returns: undefined
      }
      customer_update_review: {
        Args: { p_comment?: string; p_rating: number; p_review_id: string }
        Returns: {
          ambiance_rating: number | null
          comment: string | null
          created_at: string
          deleted_at: string | null
          food_rating: number | null
          helpful_count: number
          id: string
          images: string | null
          is_verified: boolean
          is_visible: boolean
          order_id: string | null
          owner_responded_at: string | null
          owner_response: string | null
          rating: number
          restaurant_id: string
          sentiment: string | null
          sentiment_analysis: Json | null
          service_rating: number | null
          staff_user_id: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
          value_rating: number | null
        }
        SetofOptions: {
          from: "*"
          to: "reviews"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_update_waitlist: {
        Args: { p_action: string; p_entry_id: string }
        Returns: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      customer_waitlist_stats: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      export_user_data: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_loyalty: { Args: { p_restaurant_id: string }; Returns: Json }
      get_my_notifications: {
        Args: { p_limit?: number; p_unread_only?: boolean }
        Returns: Json
      }
      get_my_restaurant_special_requests: {
        Args: { p_restaurant_id?: string }
        Returns: Json
      }
      get_my_restaurants: { Args: Record<PropertyKey, never>; Returns: Json }
      get_notification_unread_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_restaurant_model_capabilities: {
        Args: {
          p_restaurant_id: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
        }
        Returns: Json
      }
      get_restaurant_model_capabilities_v2: {
        Args: {
          p_restaurant_id: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
        }
        Returns: Json
      }
      get_restaurant_model_capabilities_v2_base: {
        Args: {
          p_restaurant_id: string
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
        }
        Returns: Json
      }
      listed: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["restaurants"]["Row"],
            Database["public"]["Tables"]["restaurants"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: Json
      }
      place_order: {
        Args: {
          p_customer_id?: string
          p_delivery_address?: Json
          p_items: Json
          p_order_type: string
          p_restaurant_id: string
          p_special_instructions?: string
          p_table_id?: string
        }
        Returns: Json
      }
      platform_set_payment_environment: {
        Args: {
          p_environment: string
          p_reason: string
          p_restaurant_id: string
        }
        Returns: undefined
      }
      quick_service_refresh: {
        Args: { p_restaurant_id: string }
        Returns: number
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      restaurant_accept_quick_order: {
        Args: { p_order_id: string }
        Returns: Json
      }
      restaurant_acknowledge_service_call: {
        Args: { p_call_id: string }
        Returns: Json
      }
      restaurant_add_cash_movement: {
        Args: {
          p_amount: number
          p_description?: string
          p_is_cash?: boolean
          p_order_id?: string
          p_session_id: string
          p_type: string
        }
        Returns: Json
      }
      restaurant_apply_promo_code: {
        Args: { p_code: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_assign_reservation_table: {
        Args: { p_note?: string; p_reservation_id: string; p_table_id: string }
        Returns: Json
      }
      restaurant_calculate_split: {
        Args: {
          p_order_id: string
          p_parts?: number
          p_percentages?: number[]
          p_split_mode: string
        }
        Returns: Json
      }
      restaurant_cancel_quick_order: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      restaurant_cancel_subscription: {
        Args: { p_reason: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_cash_team_in_hand: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_change_plan: {
        Args: { p_cycle?: string; p_plan_code: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_check_in_reservation: {
        Args: {
          p_guest_count?: number
          p_guest_name?: string
          p_reservation_id: string
          p_table_id: string
        }
        Returns: Json
      }
      restaurant_choose_plan: {
        Args: { p_cycle?: string; p_plan_code: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_claim_task: { Args: { p_task_id: string }; Returns: Json }
      restaurant_close_cash_register: {
        Args: {
          p_actual_balance: number
          p_closing_notes?: string
          p_session_id: string
        }
        Returns: Json
      }
      restaurant_close_operational_day: {
        Args: { p_day_id?: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_close_promotion: {
        Args: { p_promotion_id: string }
        Returns: Json
      }
      restaurant_close_table_session: {
        Args: { p_reason: string; p_session_id: string }
        Returns: Json
      }
      restaurant_collect_customer_feedback: {
        Args: {
          p_note?: string
          p_rating?: number
          p_sentiment: string
          p_service_stage?: string
          p_table_session_id: string
        }
        Returns: Json
      }
      restaurant_complete_quality_check: {
        Args: {
          p_checklist: Json
          p_item_ids?: string[]
          p_order_id: string
          p_passed: boolean
          p_reason?: string
        }
        Returns: Json
      }
      restaurant_complete_task: { Args: { p_task_id: string }; Returns: Json }
      restaurant_confirm_pickup: {
        Args: { p_order_id: string; p_pickup_code: string }
        Returns: Json
      }
      restaurant_confirm_pickup_by_code: {
        Args: { p_pickup_code: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_create_bill: {
        Args: {
          p_amount: number
          p_category?: string
          p_due_date: string
          p_restaurant_id: string
          p_supplier_name: string
        }
        Returns: Json
      }
      restaurant_create_cook_station: {
        Args: { p_payload: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_create_menu_category: {
        Args: {
          p_description?: string
          p_image_url?: string
          p_name: string
          p_restaurant_id: string
          p_sort_order?: number
        }
        Returns: Json
      }
      restaurant_create_menu_item: {
        Args: {
          p_allergens?: string[]
          p_calories?: number
          p_category_id: string
          p_course?: string
          p_description?: string
          p_dietary_info?: string[]
          p_image_url?: string
          p_is_available?: boolean
          p_is_featured?: boolean
          p_metadata?: Json
          p_name: string
          p_original_price?: number
          p_preparation_time?: number
          p_price?: number
          p_restaurant_id: string
          p_sort_order?: number
          p_station_id?: string
        }
        Returns: Json
      }
      restaurant_create_shift: {
        Args: {
          p_area?: string
          p_date: string
          p_end_time: string
          p_notes?: string
          p_restaurant_id: string
          p_role?: string
          p_staff_id: string
          p_start_time: string
          p_station_id?: string
        }
        Returns: Json
      }
      restaurant_create_staff_invite: {
        Args: {
          p_email: string
          p_primary: string
          p_restaurant_id: string
          p_roles: string[]
        }
        Returns: Json
      }
      restaurant_create_stock_item: {
        Args: {
          p_category: string
          p_current_level?: number
          p_max_level?: number
          p_min_level?: number
          p_name: string
          p_notes?: string
          p_restaurant_id: string
          p_supplier?: string
          p_unit: string
          p_unit_cost?: number
        }
        Returns: Json
      }
      restaurant_create_table: {
        Args: {
          p_height?: number
          p_notes?: string
          p_restaurant_id: string
          p_seats: number
          p_section?: string
          p_shape?: string
          p_table_number: string
          p_width?: number
        }
        Returns: Json
      }
      restaurant_deactivate_staff: {
        Args: { p_reason?: string; p_role_id: string }
        Returns: Json
      }
      restaurant_delete_bill: { Args: { p_bill_id: string }; Returns: Json }
      restaurant_delete_cook_station: {
        Args: { p_station_id: string }
        Returns: Json
      }
      restaurant_delete_menu_category: {
        Args: { p_category_id: string }
        Returns: Json
      }
      restaurant_delete_menu_item: {
        Args: { p_item_id: string }
        Returns: Json
      }
      restaurant_delete_shift: { Args: { p_shift_id: string }; Returns: Json }
      restaurant_dev_end_subscription: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      restaurant_end_coupon: {
        Args: { p_coupon_id: string }
        Returns: undefined
      }
      restaurant_export_fiscal_sales: {
        Args: { p_day: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_find_user_by_email: {
        Args: { p_email: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_fire_course: {
        Args: { p_course: string; p_order_id: string }
        Returns: Json
      }
      restaurant_fiscal_get_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_fiscal_retry: {
        Args: { p_document_id: string; p_reason: string }
        Returns: Json
      }
      restaurant_fiscal_save_config: {
        Args: {
          p_config: Json
          p_focus_token?: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      restaurant_generate_counter_qr: {
        Args: { p_label?: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_generate_table_qr: {
        Args: { p_table_id: string }
        Returns: Json
      }
      restaurant_get_active_shift_count: {
        Args: { p_restaurant_id: string }
        Returns: number
      }
      restaurant_get_approvals: {
        Args: { p_restaurant_id: string; p_status?: string }
        Returns: Json
      }
      restaurant_get_attendant_ratings: {
        Args: { p_days?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_bar_queue: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_bills: {
        Args: { p_limit?: number; p_restaurant_id: string; p_status?: string }
        Returns: Json
      }
      restaurant_get_call_stats: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_cash_register: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_cash_register_history: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_cash_settings: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_casual_dining_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_charge_policies: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_cook_stations: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_credit_index: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_credits: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_customer_assistance_hub: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_customer_crm: {
        Args: { p_restaurant_id: string; p_segment?: string }
        Returns: Json
      }
      restaurant_get_customers: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_dashboard_snapshot: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_day_status: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_day_team_shifts: {
        Args: { p_area: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_expedition: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_financial_dashboard: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_financial_summary: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_fine_dining_amenities: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_gateway_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_integrations: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_kds_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_kds_queue: {
        Args: {
          p_restaurant_id: string
          p_station_id?: string
          p_station_kind?: string
        }
        Returns: Json
      }
      restaurant_get_low_stock_alerts: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_loyalty_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_loyalty_stats: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_menu: {
        Args: { p_include_unavailable?: boolean; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_my_roles: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_my_shifts: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_my_tables: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_orders: {
        Args: {
          p_date?: string
          p_limit?: number
          p_restaurant_id: string
          p_statuses?: string[]
          p_table_id?: string
        }
        Returns: Json
      }
      restaurant_get_payment_options: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_payment_statement: {
        Args: {
          p_from?: string
          p_limit?: number
          p_restaurant_id: string
          p_to?: string
        }
        Returns: Json
      }
      restaurant_get_plan_locks: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_plan_summary: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_profile: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_promotions: {
        Args: { p_restaurant_id: string; p_status?: string }
        Returns: Json
      }
      restaurant_get_quick_panel: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_quick_service_config: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_reports: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_reservations: {
        Args: {
          p_date?: string
          p_limit?: number
          p_restaurant_id: string
          p_status?: string[]
        }
        Returns: Json
      }
      restaurant_get_reviews: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_room_policy: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_satisfaction_recurrence: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_service_calls: {
        Args: { p_limit?: number; p_restaurant_id: string; p_status?: string[] }
        Returns: Json
      }
      restaurant_get_service_configs: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_session_bill: {
        Args: {
          p_base_cents?: number
          p_coupon_code?: string
          p_table_session_id: string
        }
        Returns: Json
      }
      restaurant_get_shift_options: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_shifts: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_staff: { Args: { p_restaurant_id: string }; Returns: Json }
      restaurant_get_stock: {
        Args: { p_include_inactive?: boolean; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_table_bill: { Args: { p_table_id: string }; Returns: Json }
      restaurant_get_table_bills: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_table_qr_codes: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_tables: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_tip_rules: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_get_tips_summary: {
        Args: { p_from?: string; p_restaurant_id: string; p_to?: string }
        Returns: Json
      }
      restaurant_get_transactions: {
        Args: {
          p_from?: string
          p_limit?: number
          p_restaurant_id: string
          p_to?: string
        }
        Returns: Json
      }
      restaurant_get_waitlist: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_audit_logs: {
        Args: { p_days?: number; p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_capacity_requests: {
        Args: { p_restaurant_id: string; p_status?: string }
        Returns: Json
      }
      restaurant_list_counter_orders: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_coupons: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_invoices: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_plans: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_refundable_payments: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_staff_invites: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_list_tasks: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_manager_summary: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_mark_walkout: {
        Args: {
          p_participant_id: string
          p_reason: string
          p_session_id: string
        }
        Returns: Json
      }
      restaurant_merge_tables: {
        Args: {
          p_child_table_ids: string[]
          p_main_table_id: string
          p_note?: string
        }
        Returns: Json
      }
      restaurant_move_table_session: {
        Args: {
          p_note?: string
          p_session_id: string
          p_target_table_id: string
        }
        Returns: Json
      }
      restaurant_my_app_share: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_my_cash_in_hand: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_my_tips: {
        Args: { p_limit?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_note_plan_prompt: {
        Args: { p_restaurant_id: string }
        Returns: undefined
      }
      restaurant_open_cash_register: {
        Args: { p_opening_balance?: number; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_open_table_session: {
        Args: {
          p_guest_count?: number
          p_guest_name?: string
          p_table_id: string
        }
        Returns: Json
      }
      restaurant_place_table_order: {
        Args: { p_idempotency_key: string; p_items: Json; p_table_id: string }
        Returns: Json
      }
      restaurant_reactivate_staff: {
        Args: { p_role_id: string }
        Returns: Json
      }
      restaurant_recall_pickup: { Args: { p_order_id: string }; Returns: Json }
      restaurant_record_bill_payment: {
        Args: {
          p_base_cents?: number
          p_coupon_code?: string
          p_idempotency_key: string
          p_payer_participant_id?: string
          p_payment_method: string
          p_reason?: string
          p_table_session_id: string
          p_tip_cents?: number
          p_voucher_kind?: string
          p_waive_fee?: boolean
        }
        Returns: Json
      }
      restaurant_record_payment: {
        Args: {
          p_amount: number
          p_idempotency_key?: string
          p_notes?: string
          p_order_id: string
          p_payment_method: string
          p_tip_amount?: number
        }
        Returns: Json
      }
      restaurant_redeem_stamp_reward: {
        Args: { p_card_id: string }
        Returns: Json
      }
      restaurant_refund_unavailable_item: {
        Args: { p_order_item_id: string; p_reason: string }
        Returns: Json
      }
      restaurant_release_order: {
        Args: { p_allergy_confirmed?: boolean; p_order_id: string }
        Returns: Json
      }
      restaurant_remove_staff_role: {
        Args: { p_role_id: string }
        Returns: Json
      }
      restaurant_reopen_bill: {
        Args: { p_reason: string; p_session_id: string }
        Returns: Json
      }
      restaurant_request_approval: {
        Args: {
          p_amount?: number
          p_item_name: string
          p_order_id?: string
          p_order_item_id?: string
          p_reason: string
          p_restaurant_id: string
          p_table_id?: string
          p_type: string
        }
        Returns: Json
      }
      restaurant_request_bill_reopen: {
        Args: { p_reason: string; p_table_session_id: string }
        Returns: Json
      }
      restaurant_request_refund: {
        Args: {
          p_amount_cents?: number
          p_reason: string
          p_transaction_id: string
        }
        Returns: Json
      }
      restaurant_resolve_approval: {
        Args: {
          p_approval_id: string
          p_resolution_note?: string
          p_status: string
        }
        Returns: Json
      }
      restaurant_resolve_capacity_request: {
        Args: {
          p_decision: string
          p_note?: string
          p_reason: Database["public"]["Enums"]["noowe_capacity_decision_reason"]
          p_request_id: string
          p_table_ids?: string[]
        }
        Returns: Json
      }
      restaurant_resolve_capacity_request_legacy_v1: {
        Args: {
          p_decision: string
          p_note?: string
          p_reason: Database["public"]["Enums"]["noowe_capacity_decision_reason"]
          p_request_id: string
        }
        Returns: Json
      }
      restaurant_resolve_service_call: {
        Args: { p_call_id: string }
        Returns: Json
      }
      restaurant_respond_review: {
        Args: { p_response: string; p_review_id: string }
        Returns: Json
      }
      restaurant_retry_refund: {
        Args: { p_reason: string; p_refund_id: string }
        Returns: Json
      }
      restaurant_review_cash_break: {
        Args: { p_note: string; p_session_id: string }
        Returns: Json
      }
      restaurant_revoke_staff_invite: {
        Args: { p_invite_id: string }
        Returns: Json
      }
      restaurant_save_item_customization: {
        Args: {
          p_groups: Json
          p_menu_item_id: string
          p_removable: string[]
          p_upsell: string[]
        }
        Returns: Json
      }
      restaurant_send_coupon: { Args: { p_coupon_id: string }; Returns: Json }
      restaurant_session_payer_options: {
        Args: { p_table_session_id: string }
        Returns: Json
      }
      restaurant_set_accepted_vouchers: {
        Args: { p_kinds: string[]; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_set_convenience_absorbed: {
        Args: { p_absorbed: boolean; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_set_coupon_active: {
        Args: { p_active: boolean; p_coupon_id: string }
        Returns: undefined
      }
      restaurant_set_integration_connection: {
        Args: {
          p_external_store_id?: string
          p_is_connected: boolean
          p_provider: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      restaurant_set_quick_orders_paused: {
        Args: { p_paused: boolean; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_set_receptionist: {
        Args: { p_enabled: boolean; p_restaurant_id: string; p_user_id: string }
        Returns: Json
      }
      restaurant_set_staff_roles: {
        Args: {
          p_primary: string
          p_restaurant_id: string
          p_roles: string[]
          p_user_id: string
        }
        Returns: Json
      }
      restaurant_set_tax_regime: {
        Args: { p_regime: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_settle_staff_cash: {
        Args: {
          p_delivered_cents: number
          p_reason?: string
          p_restaurant_id: string
          p_staff_id: string
        }
        Returns: Json
      }
      restaurant_tip_report: {
        Args: { p_day_id: string; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_toggle_menu_item: {
        Args: { p_is_available: boolean; p_item_id: string }
        Returns: Json
      }
      restaurant_undo_cancel_subscription: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      restaurant_unmerge_tables: {
        Args: {
          p_child_table_ids?: string[]
          p_main_table_id: string
          p_note?: string
        }
        Returns: Json
      }
      restaurant_update_bill_status: {
        Args: { p_bill_id: string; p_status: string }
        Returns: Json
      }
      restaurant_update_cash_settings: {
        Args: {
          p_break_limit_cents?: number
          p_day_turnover: string
          p_opening_float_cents: number
          p_restaurant_id: string
          p_sangria_suggest_cents: number
        }
        Returns: Json
      }
      restaurant_update_casual_dining_config: {
        Args: { p_amenities: string[]; p_config: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_update_charge_policy: {
        Args: {
          p_fee_or_tip_mode: string
          p_restaurant_id: string
          p_service_fee_bps?: number
          p_service_model: Database["public"]["Enums"]["noowe_service_model"]
          p_split_modes?: Database["public"]["Enums"]["noowe_split_mode"][]
          p_tip_default_bps?: number
          p_tip_presets_bps?: number[]
        }
        Returns: Json
      }
      restaurant_update_cook_station: {
        Args: { p_payload: Json; p_station_id: string }
        Returns: Json
      }
      restaurant_update_fine_dining_amenities: {
        Args: { p_amenities: string[]; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_update_kds_config: {
        Args: { p_config: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_update_menu_category: {
        Args: {
          p_category_id: string
          p_description?: string
          p_image_url?: string
          p_is_active?: boolean
          p_name?: string
          p_sort_order?: number
        }
        Returns: Json
      }
      restaurant_update_menu_item: {
        Args: {
          p_allergens?: string[]
          p_calories?: number
          p_category_id?: string
          p_course?: string
          p_description?: string
          p_dietary_info?: string[]
          p_image_url?: string
          p_is_available?: boolean
          p_is_featured?: boolean
          p_item_id: string
          p_metadata?: Json
          p_name?: string
          p_original_price?: number
          p_preparation_time?: number
          p_price?: number
          p_sort_order?: number
          p_station_id?: string
        }
        Returns: Json
      }
      restaurant_update_order_item_status: {
        Args: { p_item_id: string; p_reason?: string; p_status: string }
        Returns: Json
      }
      restaurant_update_order_status: {
        Args: {
          p_estimated_time?: number
          p_order_id: string
          p_reason?: string
          p_status: string
        }
        Returns: Json
      }
      restaurant_update_profile: {
        Args: { p_patch: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_update_quick_service_config: {
        Args: {
          p_cuisine_tags: string[]
          p_restaurant_id: string
          p_skip_the_line_enabled: boolean
        }
        Returns: Json
      }
      restaurant_update_quick_service_policy: {
        Args: { p_patch: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_update_reservation_status: {
        Args: {
          p_notes?: string
          p_reservation_id: string
          p_status: string
          p_table_id?: string
        }
        Returns: Json
      }
      restaurant_update_room_policy: {
        Args: {
          p_queue_call_tolerance_min?: number
          p_reservation_no_show_min?: number
          p_restaurant_id: string
          p_session_idle_alert_min?: number
        }
        Returns: Json
      }
      restaurant_update_shift: {
        Args: {
          p_area?: string
          p_clear_station?: boolean
          p_date?: string
          p_end_time?: string
          p_notes?: string
          p_role?: string
          p_shift_id: string
          p_start_time?: string
          p_station_id?: string
          p_status?: string
        }
        Returns: Json
      }
      restaurant_update_special_request_status: {
        Args: {
          p_assigned_to?: string
          p_handled_note?: string
          p_request_id: string
          p_status: string
        }
        Returns: Json
      }
      restaurant_update_staff_role: {
        Args: { p_role: string; p_role_id: string }
        Returns: Json
      }
      restaurant_update_stock_level: {
        Args: { p_item_id: string; p_notes?: string; p_quantity_delta: number }
        Returns: Json
      }
      restaurant_update_table_status: {
        Args: { p_notes?: string; p_status?: string; p_table_id: string }
        Returns: Json
      }
      restaurant_update_tip_rules: {
        Args: {
          p_mode: string
          p_restaurant_id: string
          p_retention_bps: number
          p_role_points?: Json
        }
        Returns: Json
      }
      restaurant_update_waitlist_entry: {
        Args: { p_action: string; p_entry_id: string }
        Returns: {
          called_at: string | null
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          estimated_wait_minutes: number | null
          has_kids: boolean
          id: string
          kids_ages: Json | null
          kids_allergies: Json | null
          missed_calls: number
          no_show_at: string | null
          notes: string | null
          party_size: number
          position: number
          preference: string
          present_until: string | null
          restaurant_id: string
          seated_at: string | null
          service_model:
            | Database["public"]["Enums"]["noowe_service_model"]
            | null
          status: Database["public"]["Enums"]["waitlist_entries_status_enum"]
          table_number: string | null
          updated_at: string
          waitlist_bar_orders: NonNullable<Json>
        }
        SetofOptions: {
          from: "*"
          to: "waitlist_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      restaurant_upsert_coupon: {
        Args: { p_coupon: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_upsert_loyalty_config: {
        Args: { p_config: Json; p_restaurant_id: string }
        Returns: Json
      }
      restaurant_upsert_promotion: {
        Args: {
          p_code: string
          p_description?: string
          p_discount_value: number
          p_promotion_id: string
          p_restaurant_id: string
          p_title: string
          p_type: string
          p_valid_from: string
          p_valid_until: string
        }
        Returns: Json
      }
      restaurant_upsert_service_configs: {
        Args: {
          p_configs: Json
          p_primary_service_type: string
          p_restaurant_id: string
        }
        Returns: Json
      }
      restaurant_upsert_staff_role: {
        Args: { p_restaurant_id: string; p_role: string; p_user_id: string }
        Returns: Json
      }
      search_name: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["restaurants"]["Row"],
            Database["public"]["Tables"]["restaurants"]["ComputedFields"]
          >
        }
        Returns: string
      }
      service_card_on_platform: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      service_customer_save_tax_document: {
        Args: {
          p_consent?: boolean
          p_consent_text?: string
          p_document: string
          p_source: string
          p_user_id: string
        }
        Returns: boolean
      }
      service_fee_note_attach: {
        Args: {
          p_customer_ref?: string
          p_error?: string
          p_note_id: string
          p_provider_ref: string
        }
        Returns: undefined
      }
      service_fee_note_claim: { Args: { p_note_id: string }; Returns: Json }
      service_fee_note_result: {
        Args: {
          p_error?: string
          p_note_id: string
          p_provider_ref?: string
          p_status: string
          p_url?: string
        }
        Returns: undefined
      }
      service_fiscal_cancel_claim: {
        Args: { p_document_id: string }
        Returns: Json
      }
      service_fiscal_cancel_record: {
        Args: { p_document_id: string; p_error?: string; p_outcome: string }
        Returns: Json
      }
      service_fiscal_claim: { Args: { p_document_id: string }; Returns: Json }
      service_fiscal_configure: {
        Args: {
          p_config: Json
          p_focus_token?: string
          p_restaurant_id: string
        }
        Returns: string
      }
      service_fiscal_record_result: {
        Args: { p_document_id: string; p_outcome: string; p_result?: Json }
        Returns: Json
      }
      service_invoice_attach: {
        Args: {
          p_checkout_url: string
          p_customer_id: string
          p_error?: string
          p_invoice_id: string
          p_provider_ref: string
        }
        Returns: undefined
      }
      service_invoice_cancel_ref: {
        Args: { p_invoice_id: string }
        Returns: string
      }
      service_invoice_claim: { Args: { p_invoice_id: string }; Returns: Json }
      service_invoice_paid: {
        Args: { p_invoice_id: string }
        Returns: undefined
      }
      service_join_table_by_code: {
        Args: { p_code: string; p_ip_hash?: string; p_user_id: string }
        Returns: Json
      }
      service_nfse_attach: {
        Args: { p_error?: string; p_invoice_id: string; p_provider_ref: string }
        Returns: undefined
      }
      service_nfse_claim: { Args: { p_invoice_id: string }; Returns: Json }
      service_nfse_result: {
        Args: {
          p_error?: string
          p_invoice_id: string
          p_provider_ref?: string
          p_status: string
          p_url?: string
        }
        Returns: undefined
      }
      service_pay_share: {
        Args: {
          p_idempotency_key: string
          p_method: string
          p_share_id: string
          p_tip_cents: number
          p_user_id: string
        }
        Returns: Json
      }
      service_payment_abort_unsent: {
        Args: { p_error: string; p_payment_id: string }
        Returns: boolean
      }
      service_payment_account_apply_status: {
        Args: {
          p_account_id: string
          p_actor_id?: string
          p_general: string
          p_onboarding_url?: string
        }
        Returns: Json
      }
      service_payment_account_attach: {
        Args: {
          p_account_id: string
          p_api_key: string
          p_provider_account_id: string
          p_user_id: string
          p_wallet_id: string
          p_webhook_token_hash: string
        }
        Returns: Json
      }
      service_payment_account_begin: {
        Args: {
          p_restaurant_id: string
          p_user_id: string
          p_webhook_token_hash: string
        }
        Returns: Json
      }
      service_payment_account_for_user: {
        Args: { p_restaurant_id: string; p_user_id: string }
        Returns: Json
      }
      service_payment_account_secrets: {
        Args: { p_account_id: string }
        Returns: Json
      }
      service_payment_add_card: {
        Args: {
          p_account_id: string
          p_brand: string
          p_exp_month: number
          p_exp_year: number
          p_last4: string
          p_token: string
          p_user_id: string
        }
        Returns: Json
      }
      service_payment_apply_event: {
        Args: {
          p_amount_cents?: number
          p_event_type: string
          p_gateway_status?: string
          p_outcome: Database["public"]["Enums"]["noowe_payment_status"]
          p_payload?: Json
          p_payment_id: string
          p_provider: string
          p_provider_event_id: string
        }
        Returns: Json
      }
      service_payment_attach_provider: {
        Args: {
          p_checkout_url: string
          p_expires_at?: string
          p_payment_id: string
          p_pix_payload: string
          p_provider_ref: string
        }
        Returns: undefined
      }
      service_payment_card_account: {
        Args: { p_restaurant_id: string }
        Returns: string
      }
      service_payment_card_declined: {
        Args: { p_payment_id: string; p_reason: string; p_user_id: string }
        Returns: boolean
      }
      service_payment_card_token: {
        Args: {
          p_account_id: string
          p_payment_method_id: string
          p_user_id: string
        }
        Returns: string
      }
      service_payment_charge_label: {
        Args: { p_payment_id: string }
        Returns: string
      }
      service_payment_customer: {
        Args: { p_account_id: string; p_user_id: string }
        Returns: Json
      }
      service_payment_environment_mismatch: {
        Args: { p_account_id: string; p_key_environment: string }
        Returns: undefined
      }
      service_payment_get: { Args: { p_payment_id: string }; Returns: Json }
      service_payment_mark_chargeback: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      service_payment_mark_failed: {
        Args: { p_error: string; p_payment_id: string }
        Returns: undefined
      }
      service_payment_mark_platform: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      service_payment_record_orphan_event: {
        Args: {
          p_event_type: string
          p_payload: Json
          p_payment_account_id: string
          p_provider: string
          p_provider_event_id: string
        }
        Returns: undefined
      }
      service_payment_release_failed: {
        Args: { p_payment_id: string; p_reason: string; p_user_id: string }
        Returns: boolean
      }
      service_payment_remove_card: {
        Args: { p_card_id: string; p_user_id: string }
        Returns: undefined
      }
      service_payment_reserve_order: {
        Args: {
          p_idempotency_key: string
          p_order_id: string
          p_payment_method: string
          p_tip_bps?: number
          p_tip_cents?: number
          p_user_id: string
        }
        Returns: Json
      }
      service_payment_save_card: {
        Args: {
          p_brand: string
          p_last4: string
          p_payment_id: string
          p_token: string
        }
        Returns: Json
      }
      service_payment_save_customer: {
        Args: {
          p_account_id: string
          p_provider_customer_id: string
          p_user_id: string
        }
        Returns: undefined
      }
      service_payment_set_card_options: {
        Args: {
          p_payment_id: string
          p_payment_method_id?: string
          p_save_card: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      service_payment_set_default_card: {
        Args: { p_card_id: string; p_user_id: string }
        Returns: undefined
      }
      service_payment_set_receipt_document: {
        Args: { p_document: string; p_payment_id: string; p_user_id: string }
        Returns: undefined
      }
      service_payment_set_split: {
        Args: { p_net_cents: number; p_payment_id: string }
        Returns: Json
      }
      service_platform_add_card: {
        Args: {
          p_brand: string
          p_exp_month: number
          p_exp_year: number
          p_last4: string
          p_token: string
          p_user_id: string
        }
        Returns: Json
      }
      service_platform_card_customer: {
        Args: { p_user_id: string }
        Returns: Json
      }
      service_platform_card_token: {
        Args: { p_payment_method_id: string; p_user_id: string }
        Returns: string
      }
      service_platform_save_customer: {
        Args: { p_provider_customer_id: string; p_user_id: string }
        Returns: undefined
      }
      service_refund_claim: { Args: { p_refund_id: string }; Returns: Json }
      service_refund_denied: { Args: { p_payment_id: string }; Returns: Json }
      service_refund_external: {
        Args: { p_payment_id: string; p_provider_refunded_cents: number }
        Returns: Json
      }
      service_refund_note_provider_error: {
        Args: { p_error: Json; p_refund_id: string }
        Returns: undefined
      }
      service_refund_platform_excess: {
        Args: { p_cents: number; p_payment_id: string }
        Returns: undefined
      }
      service_refund_record: {
        Args: { p_error?: string; p_outcome: string; p_refund_id: string }
        Returns: Json
      }
      service_refund_split_returned: {
        Args: { p_cents: number; p_payment_id: string }
        Returns: undefined
      }
      service_restaurant_payment_environment: {
        Args: { p_restaurant_id: string }
        Returns: Json
      }
      service_tap_begin: {
        Args: {
          p_base_cents?: number
          p_coupon_code?: string
          p_idempotency_key: string
          p_reason?: string
          p_table_session_id: string
          p_tip_cents?: number
          p_user_id: string
          p_waive_fee?: boolean
        }
        Returns: Json
      }
      service_tap_provider: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      service_tap_result: {
        Args: {
          p_amount_cents?: number
          p_approved: boolean
          p_event_id: string
          p_payment_id: string
          p_tariff_cents?: number
        }
        Returns: Json
      }
      service_tap_started: {
        Args: {
          p_payment_id: string
          p_provider_ref: string
          p_sdk_payload: Json
        }
        Returns: undefined
      }
      staff_accept_invite: { Args: { p_code: string }; Returns: Json }
      staff_claim_my_invites: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      staff_my_deactivation: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      noowe_bill_share_status:
        | "open"
        | "pending_payment"
        | "paid"
        | "superseded"
        | "abandoned"
        | "refunded"
      noowe_capacity_decision_reason:
        | "crianca_colo"
        | "cadeira_extra"
        | "juncao_mesas"
        | "troca_de_mesa"
        | "recusado"
        | "walk_in_liberado"
      noowe_capacity_request_status:
        | "pending"
        | "approved"
        | "rejected"
        | "expired"
        | "cancelled"
      noowe_fulfillment_status:
        | "received"
        | "accepted"
        | "preparing"
        | "checking"
        | "ready"
        | "delivered"
        | "picked_up"
        | "cancelled"
        | "not_picked_up"
      noowe_loyalty_mode: "points" | "tiers" | "stamps" | "mixed"
      noowe_order_origin: "table_session" | "waitlist" | "counter"
      noowe_payment_account_status:
        | "creating"
        | "pending_kyc"
        | "active"
        | "rejected"
        | "disabled"
      noowe_payment_purpose: "order" | "bill_share"
      noowe_payment_status:
        | "pending"
        | "confirmed"
        | "failed"
        | "refunded"
        | "refund_pending"
      noowe_service_model: "fine_dining" | "casual_dining" | "quick_service"
      noowe_session_billing_status: "open" | "billing"
      noowe_split_mode: "by_owner" | "equal" | "by_item" | "fixed_amount"
      noowe_table_user_invite_status:
        | "pending"
        | "awaiting_capacity"
        | "accepted"
        | "declined"
        | "cancelled"
        | "expired"
        | "capacity_rejected"
      noowe_tip_allocation: "table_waiter" | "team_pool"
      notifications_notification_type_enum:
        | "order_placed"
        | "order_confirmed"
        | "order_ready"
        | "order_delivered"
        | "order_cancelled"
        | "reservation_confirmed"
        | "reservation_reminder"
        | "reservation_cancelled"
        | "payment_received"
        | "payment_failed"
        | "promotion"
        | "system"
        | "table_invite"
        | "table_invite_update"
        | "table_open_approved"
        | "table_open_update"
        | "table_moved"
        | "staff_table_check_in"
        | "capacity_request_pending"
        | "staff_bill_walkout"
        | "staff_bill_refund_review"
        | "table_session_closed"
        | "staff_session_idle"
        | "fiscal_document_issue"
        | "staff_task"
      notifications_related_type_enum:
        | "order"
        | "reservation"
        | "payment"
        | "loyalty"
        | "review"
        | "restaurant"
        | "promotion"
        | "table_session"
        | "capacity_request"
        | "table"
        | "fiscal_document"
        | "staff_task"
        | "approval"
      order_items_status_enum:
        | "pending"
        | "preparing"
        | "ready"
        | "delivered"
        | "cancelled"
        | "awaiting_payment"
        | "on_hold"
        | "fired"
      orders_order_type_enum:
        | "dine_in"
        | "pickup"
        | "delivery"
        | "tab"
        | "table_tab"
      orders_status_enum:
        | "pending"
        | "confirmed"
        | "preparing"
        | "ready"
        | "delivered"
        | "completed"
        | "cancelled"
        | "delivering"
        | "open_for_additions"
      reservations_status_enum:
        | "pending"
        | "confirmed"
        | "seated"
        | "completed"
        | "cancelled"
        | "no_show"
      user_roles_role_enum:
        | "customer"
        | "owner"
        | "manager"
        | "chef"
        | "waiter"
        | "barman"
        | "maitre"
        | "cook"
        | "cashier"
        | "host"
      waitlist_entries_status_enum:
        | "waiting"
        | "called"
        | "seated"
        | "no_show"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      noowe_bill_share_status: [
        "open",
        "pending_payment",
        "paid",
        "superseded",
        "abandoned",
        "refunded",
      ],
      noowe_capacity_decision_reason: [
        "crianca_colo",
        "cadeira_extra",
        "juncao_mesas",
        "troca_de_mesa",
        "recusado",
        "walk_in_liberado",
      ],
      noowe_capacity_request_status: [
        "pending",
        "approved",
        "rejected",
        "expired",
        "cancelled",
      ],
      noowe_fulfillment_status: [
        "received",
        "accepted",
        "preparing",
        "checking",
        "ready",
        "delivered",
        "picked_up",
        "cancelled",
        "not_picked_up",
      ],
      noowe_loyalty_mode: ["points", "tiers", "stamps", "mixed"],
      noowe_order_origin: ["table_session", "waitlist", "counter"],
      noowe_payment_account_status: [
        "creating",
        "pending_kyc",
        "active",
        "rejected",
        "disabled",
      ],
      noowe_payment_purpose: ["order", "bill_share"],
      noowe_payment_status: [
        "pending",
        "confirmed",
        "failed",
        "refunded",
        "refund_pending",
      ],
      noowe_service_model: ["fine_dining", "casual_dining", "quick_service"],
      noowe_session_billing_status: ["open", "billing"],
      noowe_split_mode: ["by_owner", "equal", "by_item", "fixed_amount"],
      noowe_table_user_invite_status: [
        "pending",
        "awaiting_capacity",
        "accepted",
        "declined",
        "cancelled",
        "expired",
        "capacity_rejected",
      ],
      noowe_tip_allocation: ["table_waiter", "team_pool"],
      notifications_notification_type_enum: [
        "order_placed",
        "order_confirmed",
        "order_ready",
        "order_delivered",
        "order_cancelled",
        "reservation_confirmed",
        "reservation_reminder",
        "reservation_cancelled",
        "payment_received",
        "payment_failed",
        "promotion",
        "system",
        "table_invite",
        "table_invite_update",
        "table_open_approved",
        "table_open_update",
        "table_moved",
        "staff_table_check_in",
        "capacity_request_pending",
        "staff_bill_walkout",
        "staff_bill_refund_review",
        "table_session_closed",
        "staff_session_idle",
        "fiscal_document_issue",
        "staff_task",
      ],
      notifications_related_type_enum: [
        "order",
        "reservation",
        "payment",
        "loyalty",
        "review",
        "restaurant",
        "promotion",
        "table_session",
        "capacity_request",
        "table",
        "fiscal_document",
        "staff_task",
        "approval",
      ],
      order_items_status_enum: [
        "pending",
        "preparing",
        "ready",
        "delivered",
        "cancelled",
        "awaiting_payment",
        "on_hold",
        "fired",
      ],
      orders_order_type_enum: [
        "dine_in",
        "pickup",
        "delivery",
        "tab",
        "table_tab",
      ],
      orders_status_enum: [
        "pending",
        "confirmed",
        "preparing",
        "ready",
        "delivered",
        "completed",
        "cancelled",
        "delivering",
        "open_for_additions",
      ],
      reservations_status_enum: [
        "pending",
        "confirmed",
        "seated",
        "completed",
        "cancelled",
        "no_show",
      ],
      user_roles_role_enum: [
        "customer",
        "owner",
        "manager",
        "chef",
        "waiter",
        "barman",
        "maitre",
        "cook",
        "cashier",
        "host",
      ],
      waitlist_entries_status_enum: [
        "waiting",
        "called",
        "seated",
        "no_show",
        "cancelled",
      ],
    },
  },
} as const
