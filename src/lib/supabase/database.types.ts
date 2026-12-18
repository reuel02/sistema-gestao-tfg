
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "tfg": {
          Tables: {
            "bike_colors": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_archived": boolean,"name": string,"normalized_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_archived"?: boolean,"name": string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_archived"?: boolean,"name"?: string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bike_events": {
                  Row: {
                    "actor_id": string,"bike_unit_id": string,"channel": string | null,"event_type": string,"id": string,"metadata": NonNullable<Json>,"occurred_at": string,"sale_id": string | null,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"bike_unit_id": string,"channel"?: string | null,"event_type": string,"id"?: string,"metadata"?: NonNullable<Json>,"occurred_at"?: string,"sale_id"?: string | null,"summary": string
                  }
                  Update: {
                    "actor_id"?: string,"bike_unit_id"?: string,"channel"?: string | null,"event_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"occurred_at"?: string,"sale_id"?: string | null,"summary"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bike_events_bike_unit_id_fkey"
      columns: ["bike_unit_id"]
isOneToOne: false
      referencedRelation: "bike_units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bike_events_sale_id_fkey"
      columns: ["sale_id"]
isOneToOne: false
      referencedRelation: "bike_sales"
      referencedColumns: ["id"]
    }
                  ]
                },"bike_models": {
                  Row: {
                    "created_at": string,"created_by": string | null,"description": string | null,"id": string,"is_archived": boolean,"name": string,"normalized_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"name": string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"name"?: string,"normalized_name"?: never,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bike_sales": {
                  Row: {
                    "bike_unit_id": string,"channel": string,"color_id_snapshot": string,"color_name_snapshot": string,"created_at": string,"created_by": string,"customer_name": string | null,"external_reference": string | null,"id": string,"idempotency_key": string | null,"model_id_snapshot": string,"model_name_snapshot": string,"notes": string | null,"reversal_reason": string | null,"reversed_at": string | null,"reversed_by": string | null,"sold_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bike_unit_id": string,"channel": string,"color_id_snapshot": string,"color_name_snapshot": string,"created_at"?: string,"created_by": string,"customer_name"?: string | null,"external_reference"?: string | null,"id"?: string,"idempotency_key"?: string | null,"model_id_snapshot": string,"model_name_snapshot": string,"notes"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"sold_at": string,"status"?: string
                  }
                  Update: {
                    "bike_unit_id"?: string,"channel"?: string,"color_id_snapshot"?: string,"color_name_snapshot"?: string,"created_at"?: string,"created_by"?: string,"customer_name"?: string | null,"external_reference"?: string | null,"id"?: string,"idempotency_key"?: string | null,"model_id_snapshot"?: string,"model_name_snapshot"?: string,"notes"?: string | null,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"sold_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bike_sales_bike_unit_id_fkey"
      columns: ["bike_unit_id"]
isOneToOne: false
      referencedRelation: "bike_units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bike_sales_color_id_snapshot_fkey"
      columns: ["color_id_snapshot"]
isOneToOne: false
      referencedRelation: "bike_colors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bike_sales_model_id_snapshot_fkey"
      columns: ["model_id_snapshot"]
isOneToOne: false
      referencedRelation: "bike_models"
      referencedColumns: ["id"]
    }
                  ]
                },"bike_units": {
                  Row: {
                    "archive_reason": string | null,"archived_at": string | null,"archived_by": string | null,"chassis_number": string | null,"color_id": string,"created_at": string,"created_by": string,"entry_date": string,"id": string,"internal_code": string,"model_id": string,"normalized_chassis": string | null,"normalized_internal_code": string | null,"notes": string | null,"status": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"chassis_number"?: string | null,"color_id": string,"created_at"?: string,"created_by": string,"entry_date": string,"id"?: string,"internal_code": string,"model_id": string,"normalized_chassis"?: never,"normalized_internal_code"?: never,"notes"?: string | null,"status"?: string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"chassis_number"?: string | null,"color_id"?: string,"created_at"?: string,"created_by"?: string,"entry_date"?: string,"id"?: string,"internal_code"?: string,"model_id"?: string,"normalized_chassis"?: never,"normalized_internal_code"?: never,"notes"?: string | null,"status"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bike_units_color_id_fkey"
      columns: ["color_id"]
isOneToOne: false
      referencedRelation: "bike_colors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bike_units_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "bike_models"
      referencedColumns: ["id"]
    }
                  ]
                },"part_movements": {
                  Row: {
                    "created_at": string,"created_by": string,"direction": string,"id": string,"idempotency_key": string | null,"notes": string | null,"occurred_at": string,"part_id": string,"quantity": number,"reason": string,"reversal_reason": string | null,"reversed_at": string | null,"reversed_by": string | null,"service_order_id": string | null,"status": string,"unit_of_measure_snapshot": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"direction": string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"occurred_at": string,"part_id": string,"quantity": number,"reason": string,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"service_order_id"?: string | null,"status"?: string,"unit_of_measure_snapshot": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"direction"?: string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"occurred_at"?: string,"part_id"?: string,"quantity"?: number,"reason"?: string,"reversal_reason"?: string | null,"reversed_at"?: string | null,"reversed_by"?: string | null,"service_order_id"?: string | null,"status"?: string,"unit_of_measure_snapshot"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "part_movements_part_id_fkey"
      columns: ["part_id"]
isOneToOne: false
      referencedRelation: "parts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "part_movements_service_order_id_fkey"
      columns: ["service_order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"parts": {
                  Row: {
                    "archive_reason": string | null,"archived_at": string | null,"archived_by": string | null,"compatible_models": (string)[],"created_at": string,"created_by": string,"current_balance": number,"description": string | null,"id": string,"is_archived": boolean,"name": string,"normalized_sku": string | null,"sku": string,"unit_of_measure": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"compatible_models"?: (string)[],"created_at"?: string,"created_by": string,"current_balance"?: number,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"name": string,"normalized_sku"?: never,"sku": string,"unit_of_measure": string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "archive_reason"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"compatible_models"?: (string)[],"created_at"?: string,"created_by"?: string,"current_balance"?: number,"description"?: string | null,"id"?: string,"is_archived"?: boolean,"name"?: string,"normalized_sku"?: never,"sku"?: string,"unit_of_measure"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    
                  ]
                },"portal_rate_limits": {
                  Row: {
                    "key_hash": string,"request_count": number,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key_hash": string,"request_count"?: number,"window_start": string
                  }
                  Update: {
                    "key_hash"?: string,"request_count"?: number,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"service_order_audit_logs": {
                  Row: {
                    "action": string,"actor_id": string,"changes": NonNullable<Json>,"id": string,"occurred_at": string,"service_order_id": string,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id": string,"changes"?: NonNullable<Json>,"id"?: string,"occurred_at"?: string,"service_order_id": string,"summary": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string,"changes"?: NonNullable<Json>,"id"?: string,"occurred_at"?: string,"service_order_id"?: string,"summary"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_order_audit_logs_service_order_id_fkey"
      columns: ["service_order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"service_order_photos": {
                  Row: {
                    "created_at": string,"display_order": number,"file_name": string,"id": string,"mime_type": string,"service_order_id": string,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_order"?: number,"file_name": string,"id"?: string,"mime_type": string,"service_order_id": string,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  Update: {
                    "created_at"?: string,"display_order"?: number,"file_name"?: string,"id"?: string,"mime_type"?: string,"service_order_id"?: string,"size_bytes"?: number,"storage_path"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_order_photos_service_order_id_fkey"
      columns: ["service_order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"service_order_portal_tokens": {
                  Row: {
                    "created_at": string,"created_by": string,"expires_at": string,"id": string,"last_accessed_at": string | null,"revoked_at": string | null,"revoked_by": string | null,"service_order_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"expires_at": string,"id"?: string,"last_accessed_at"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"service_order_id": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"expires_at"?: string,"id"?: string,"last_accessed_at"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"service_order_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_order_portal_tokens_service_order_id_fkey"
      columns: ["service_order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"service_order_status_events": {
                  Row: {
                    "actor_id": string,"from_status": string | null,"id": string,"idempotency_key": string | null,"internal_note": string | null,"occurred_at": string,"public_note": string | null,"service_order_id": string,"to_status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"from_status"?: string | null,"id"?: string,"idempotency_key"?: string | null,"internal_note"?: string | null,"occurred_at"?: string,"public_note"?: string | null,"service_order_id": string,"to_status": string
                  }
                  Update: {
                    "actor_id"?: string,"from_status"?: string | null,"id"?: string,"idempotency_key"?: string | null,"internal_note"?: string | null,"occurred_at"?: string,"public_note"?: string | null,"service_order_id"?: string,"to_status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_order_status_events_service_order_id_fkey"
      columns: ["service_order_id"]
isOneToOne: false
      referencedRelation: "service_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"service_orders": {
                  Row: {
                    "bike_color": string,"bike_condition": string,"bike_model": string,"budget_amount": number | null,"completed_at": string | null,"completed_by": string | null,"customer_name": string,"customer_phone_e164": string,"customer_phone_raw": string,"deadline_days": number | null,"id": string,"internal_notes": string | null,"odometer_km": number,"opened_at": string,"opened_by": string,"order_number": string,"priority": string | null,"service_description": string,"status": string,"updated_at": string,"updated_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bike_color": string,"bike_condition": string,"bike_model": string,"budget_amount"?: number | null,"completed_at"?: string | null,"completed_by"?: string | null,"customer_name": string,"customer_phone_e164": string,"customer_phone_raw": string,"deadline_days"?: number | null,"id"?: string,"internal_notes"?: string | null,"odometer_km": number,"opened_at"?: string,"opened_by": string,"order_number": string,"priority"?: string | null,"service_description": string,"status"?: string,"updated_at"?: string,"updated_by": string
                  }
                  Update: {
                    "bike_color"?: string,"bike_condition"?: string,"bike_model"?: string,"budget_amount"?: number | null,"completed_at"?: string | null,"completed_by"?: string | null,"customer_name"?: string,"customer_phone_e164"?: string,"customer_phone_raw"?: string,"deadline_days"?: number | null,"id"?: string,"internal_notes"?: string | null,"odometer_km"?: number,"opened_at"?: string,"opened_by"?: string,"order_number"?: string,"priority"?: string | null,"service_description"?: string,"status"?: string,"updated_at"?: string,"updated_by"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_members": {
                  Row: {
                    "created_at": string,"display_name": string,"email": string,"is_active": boolean,"role": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"email": string,"is_active"?: boolean,"role"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"email"?: string,"is_active"?: boolean,"role"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_service_order_photo":
{ Args: { "p_file_name": string,"p_mime_type": string,"p_service_order_id": string,"p_size_bytes": number,"p_storage_path": string }; Returns: {
              "created_at": string,
"display_order": number,
"file_name": string,
"id": string,
"mime_type": string,
"service_order_id": string,
"size_bytes": number,
"storage_path": string,
"uploaded_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "service_order_photos"
        isOneToOne: true
        isSetofReturn: false
      } },
"archive_bike_color":
{ Args: { "p_archived"?: boolean,"p_color_id": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_colors"
        isOneToOne: true
        isSetofReturn: false
      } },
"archive_bike_model":
{ Args: { "p_archived"?: boolean,"p_model_id": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_models"
        isOneToOne: true
        isSetofReturn: false
      } },
"archive_bike_unit":
{ Args: { "p_bike_unit_id": string,"p_reason"?: string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"chassis_number": string | null,
"color_id": string,
"created_at": string,
"created_by": string,
"entry_date": string,
"id": string,
"internal_code": string,
"model_id": string,
"normalized_chassis": string | null,
"normalized_internal_code": string | null,
"notes": string | null,
"status": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_units"
        isOneToOne: true
        isSetofReturn: false
      } },
"archive_part":
{ Args: { "p_part_id": string,"p_reason"?: string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"compatible_models": (string)[],
"created_at": string,
"created_by": string,
"current_balance": number,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_sku": string | null,
"sku": string,
"unit_of_measure": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "parts"
        isOneToOne: true
        isSetofReturn: false
      } },
"check_portal_rate_limit":
{ Args: { "p_key_hash": string,"p_limit"?: number,"p_window_seconds"?: number }; Returns: Json
                           },
"create_bike_color":
{ Args: { "p_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_colors"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_bike_model":
{ Args: { "p_description"?: string,"p_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_models"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_bike_unit":
{ Args: { "p_chassis_number"?: string,"p_color_id": string,"p_entry_date": string,"p_internal_code"?: string,"p_model_id": string,"p_notes"?: string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"chassis_number": string | null,
"color_id": string,
"created_at": string,
"created_by": string,
"entry_date": string,
"id": string,
"internal_code": string,
"model_id": string,
"normalized_chassis": string | null,
"normalized_internal_code": string | null,
"notes": string | null,
"status": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_units"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_part":
{ Args: { "p_compatible_models"?: (string)[],"p_description"?: string,"p_initial_date"?: string,"p_initial_notes"?: string,"p_initial_quantity"?: number,"p_name": string,"p_sku": string,"p_unit_of_measure": string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"compatible_models": (string)[],
"created_at": string,
"created_by": string,
"current_balance": number,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_sku": string | null,
"sku": string,
"unit_of_measure": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "parts"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_service_order":
{ Args: { "p_bike_color": string,"p_bike_condition": string,"p_bike_model": string,"p_budget_amount"?: number,"p_customer_name": string,"p_customer_phone_e164": string,"p_customer_phone_raw": string,"p_deadline_days"?: number,"p_internal_notes"?: string,"p_odometer_km": number,"p_photos"?: Json,"p_priority"?: string,"p_service_description": string }; Returns: Json
                           },
"delete_bike_color":
{ Args: { "p_color_id": string }; Returns: boolean
                           },
"delete_bike_model":
{ Args: { "p_model_id": string }; Returns: boolean
                           },
"delete_bike_unit":
{ Args: { "p_bike_unit_id": string }; Returns: boolean
                           },
"delete_part":
{ Args: { "p_part_id": string }; Returns: boolean
                           },
"generate_raw_portal_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_bike_metrics":
{ Args: { "p_end_date": string,"p_selected_model"?: string,"p_start_date": string }; Returns: Json
                           },
"get_current_staff":
{ Args: Record<PropertyKey, never>; Returns: {
              "display_name": string,"email": string,"is_active": boolean,"role": string,"user_id": string
            }[]
                           },
"get_dashboard_snapshot":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_part_metrics":
{ Args: { "p_end_date": string,"p_start_date": string }; Returns: Json
                           },
"get_public_service_order_by_token_hash":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"hash_portal_token":
{ Args: { "p_raw_token": string }; Returns: string
                           },
"is_active_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_portal_token":
{ Args: { "p_service_order_id": string,"p_ttl_days"?: number }; Returns: Json
                           },
"link_part_movement_to_os":
{ Args: { "p_movement_id": string,"p_service_order_id"?: string }; Returns: {
              "created_at": string,
"created_by": string,
"direction": string,
"id": string,
"idempotency_key": string | null,
"notes": string | null,
"occurred_at": string,
"part_id": string,
"quantity": number,
"reason": string,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"service_order_id": string | null,
"status": string,
"unit_of_measure_snapshot": string
            }
                          SetofOptions: {
        from: "*"
        to: "part_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"list_orphan_staging_photos":
{ Args: { "p_older_than_hours"?: number }; Returns: {
              "created_at": string,"storage_path": string
            }[]
                           },
"recompute_part_balance":
{ Args: { "p_part_id": string }; Returns: number
                           },
"register_bike_sale":
{ Args: { "p_bike_unit_id": string,"p_channel": string,"p_customer_name"?: string,"p_external_reference"?: string,"p_idempotency_key"?: string,"p_notes"?: string,"p_sold_at": string }; Returns: {
              "bike_unit_id": string,
"channel": string,
"color_id_snapshot": string,
"color_name_snapshot": string,
"created_at": string,
"created_by": string,
"customer_name": string | null,
"external_reference": string | null,
"id": string,
"idempotency_key": string | null,
"model_id_snapshot": string,
"model_name_snapshot": string,
"notes": string | null,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"sold_at": string,
"status": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_sales"
        isOneToOne: true
        isSetofReturn: false
      } },
"register_part_entry":
{ Args: { "p_idempotency_key"?: string,"p_notes"?: string,"p_occurred_at": string,"p_part_id": string,"p_quantity": number }; Returns: {
              "created_at": string,
"created_by": string,
"direction": string,
"id": string,
"idempotency_key": string | null,
"notes": string | null,
"occurred_at": string,
"part_id": string,
"quantity": number,
"reason": string,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"service_order_id": string | null,
"status": string,
"unit_of_measure_snapshot": string
            }
                          SetofOptions: {
        from: "*"
        to: "part_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"register_part_exit":
{ Args: { "p_idempotency_key"?: string,"p_notes"?: string,"p_occurred_at": string,"p_part_id": string,"p_quantity": number,"p_reason": string,"p_service_order_id"?: string }; Returns: {
              "created_at": string,
"created_by": string,
"direction": string,
"id": string,
"idempotency_key": string | null,
"notes": string | null,
"occurred_at": string,
"part_id": string,
"quantity": number,
"reason": string,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"service_order_id": string | null,
"status": string,
"unit_of_measure_snapshot": string
            }
                          SetofOptions: {
        from: "*"
        to: "part_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"remove_service_order_photo":
{ Args: { "p_photo_id": string }; Returns: string
                           },
"require_staff":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"reverse_bike_sale":
{ Args: { "p_reason": string,"p_sale_id": string }; Returns: {
              "bike_unit_id": string,
"channel": string,
"color_id_snapshot": string,
"color_name_snapshot": string,
"created_at": string,
"created_by": string,
"customer_name": string | null,
"external_reference": string | null,
"id": string,
"idempotency_key": string | null,
"model_id_snapshot": string,
"model_name_snapshot": string,
"notes": string | null,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"sold_at": string,
"status": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_sales"
        isOneToOne: true
        isSetofReturn: false
      } },
"reverse_part_movement":
{ Args: { "p_movement_id": string,"p_reason": string }; Returns: {
              "created_at": string,
"created_by": string,
"direction": string,
"id": string,
"idempotency_key": string | null,
"notes": string | null,
"occurred_at": string,
"part_id": string,
"quantity": number,
"reason": string,
"reversal_reason": string | null,
"reversed_at": string | null,
"reversed_by": string | null,
"service_order_id": string | null,
"status": string,
"unit_of_measure_snapshot": string
            }
                          SetofOptions: {
        from: "*"
        to: "part_movements"
        isOneToOne: true
        isSetofReturn: false
      } },
"revoke_portal_token":
{ Args: { "p_service_order_id": string }; Returns: boolean
                           },
"transition_service_order_status":
{ Args: { "p_idempotency_key"?: string,"p_internal_note"?: string,"p_public_note"?: string,"p_service_order_id": string,"p_target_status": string }; Returns: {
              "bike_color": string,
"bike_condition": string,
"bike_model": string,
"budget_amount": number | null,
"completed_at": string | null,
"completed_by": string | null,
"customer_name": string,
"customer_phone_e164": string,
"customer_phone_raw": string,
"deadline_days": number | null,
"id": string,
"internal_notes": string | null,
"odometer_km": number,
"opened_at": string,
"opened_by": string,
"order_number": string,
"priority": string | null,
"service_description": string,
"status": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "service_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_bike_color":
{ Args: { "p_color_id": string,"p_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_colors"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_bike_model":
{ Args: { "p_description"?: string,"p_model_id": string,"p_name": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_name": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_models"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_bike_unit":
{ Args: { "p_bike_unit_id": string,"p_chassis_number"?: string,"p_color_id": string,"p_entry_date": string,"p_internal_code": string,"p_model_id": string,"p_notes"?: string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"chassis_number": string | null,
"color_id": string,
"created_at": string,
"created_by": string,
"entry_date": string,
"id": string,
"internal_code": string,
"model_id": string,
"normalized_chassis": string | null,
"normalized_internal_code": string | null,
"notes": string | null,
"status": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "bike_units"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_part":
{ Args: { "p_compatible_models"?: (string)[],"p_description"?: string,"p_name": string,"p_part_id": string,"p_sku": string,"p_unit_of_measure": string }; Returns: {
              "archive_reason": string | null,
"archived_at": string | null,
"archived_by": string | null,
"compatible_models": (string)[],
"created_at": string,
"created_by": string,
"current_balance": number,
"description": string | null,
"id": string,
"is_archived": boolean,
"name": string,
"normalized_sku": string | null,
"sku": string,
"unit_of_measure": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "parts"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_service_order":
{ Args: { "p_bike_color": string,"p_bike_condition": string,"p_bike_model": string,"p_budget_amount"?: number,"p_customer_name": string,"p_customer_phone_e164": string,"p_customer_phone_raw": string,"p_deadline_days"?: number,"p_internal_notes"?: string,"p_odometer_km": number,"p_priority"?: string,"p_service_description": string,"p_service_order_id": string }; Returns: {
              "bike_color": string,
"bike_condition": string,
"bike_model": string,
"budget_amount": number | null,
"completed_at": string | null,
"completed_by": string | null,
"customer_name": string,
"customer_phone_e164": string,
"customer_phone_raw": string,
"deadline_days": number | null,
"id": string,
"internal_notes": string | null,
"odometer_km": number,
"opened_at": string,
"opened_by": string,
"order_number": string,
"priority": string | null,
"service_description": string,
"status": string,
"updated_at": string,
"updated_by": string
            }
                          SetofOptions: {
        from: "*"
        to: "service_orders"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "tfg">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "tfg": {
          Enums: {
            
          }
        }
} as const
