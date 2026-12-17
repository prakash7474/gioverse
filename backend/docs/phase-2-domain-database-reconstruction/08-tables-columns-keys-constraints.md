# Phase 2 — Tables, Columns, Data Types, Keys and Constraints (Proposed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

All tables below are **proposed** `[PROPOSED — NOT APPROVED]`. No ratified schema exists in-repo. No migrations are created. Phase 6 must not run migrations until P-01 is resolved.

## Conventions
- Primary keys: uuid.
- Timestamps: timestamptz.
- Enums for status/kind fields (never free strings).
- snake_case columns.
- Cross-context references by id only.

## Proposed tables (summary)

### users
- id uuid PK
- email varchar unique not null
- name varchar not null
- password_hash varchar not null
- email_verified boolean not null default false
- preferences jsonb
- created_at timestamptz not null
- updated_at timestamptz not null

### sessions / refresh_tokens
- id uuid PK
- user_id uuid FK users not null
- token_hash varchar not null
- family_id uuid not null
- expires_at timestamptz not null
- revoked_at timestamptz
- created_at timestamptz not null

### password_reset_tokens
- id uuid PK
- user_id uuid FK users not null
- token_hash varchar not null
- expires_at timestamptz not null
- used_at timestamptz

### email_verification_tokens
- id uuid PK
- user_id uuid FK users not null
- token_hash varchar not null
- expires_at timestamptz not null
- used_at timestamptz

### projects
- id uuid PK
- owner_id uuid FK users not null
- name varchar not null
- description text
- problem_statement text
- target_audience text
- objectives text
- expected_outcomes text
- tech_preferences text
- constraints text
- status varchar (enum) not null
- created_at, updated_at, archived_at timestamptz

### project_members
- id uuid PK
- project_id uuid FK projects not null
- user_id uuid FK users not null
- role varchar (enum) not null
- created_at timestamptz not null
- unique (project_id, user_id)

### map_configurations
- id uuid PK
- project_id uuid FK projects unique not null
- centre_lat double precision
- centre_lng double precision
- zoom double precision
- bounds jsonb
- created_at, updated_at

### layers
- id uuid PK
- project_id uuid FK projects not null
- dataset_id uuid FK datasets (nullable)
- name varchar not null
- visible boolean not null default true
- style jsonb
- sort_order int not null default 0
- created_at, updated_at

### datasets
- id uuid PK
- project_id uuid FK projects not null
- name varchar not null
- original_filename varchar not null
- storage_key varchar not null
- size_bytes bigint not null
- mime_type varchar not null
- format varchar not null
- crs varchar
- geometry_type varchar
- status varchar (enum) not null
- error text
- created_at, updated_at, deleted_at

### dataset_fields
- id uuid PK
- dataset_id uuid FK datasets not null
- name varchar not null
- data_type varchar not null
- nullable boolean not null
- sample_values jsonb

### dataset_uploads
- id uuid PK
- project_id uuid FK projects not null
- declared_size bigint not null
- declared_ext varchar not null
- checksum varchar
- status varchar (enum) not null
- created_at, completed_at

### conversations
- id uuid PK
- project_id uuid FK projects not null
- title varchar
- created_at, updated_at

### chat_messages
- id uuid PK
- conversation_id uuid FK conversations not null
- role varchar (enum) not null
- content text not null
- proposed_workflow_id uuid FK workflows (nullable)
- created_at timestamptz not null

### workflows
- id uuid PK
- project_id uuid FK projects not null
- conversation_id uuid FK conversations not null
- source_message_id uuid FK chat_messages not null
- steps jsonb not null
- created_at timestamptz not null

### analyses
- id uuid PK
- project_id uuid FK projects not null
- kind varchar (enum) not null
- source_workflow_id uuid FK workflows (nullable)
- status varchar (enum) not null
- progress int
- error text
- created_at, started_at, completed_at

### jobs
- id uuid PK
- kind varchar (enum) not null
- status varchar (enum) not null
- progress int
- detail text
- attempts int not null default 0
- error text
- domain_resource_type varchar
- domain_resource_id uuid
- created_at, started_at, completed_at

### analysis_results (summary)
- id uuid PK
- analysis_id uuid FK analyses unique not null
- stats jsonb
- categories jsonb
- series jsonb

### feature_rows
- id uuid PK
- analysis_id uuid FK analyses not null
- row_index int not null
- properties jsonb
- geometry geometry (optional, ratified only)

### output_files
- id uuid PK
- analysis_id uuid FK analyses not null
- name varchar not null
- format varchar not null
- storage_key varchar not null
- size_bytes bigint
- created_at

### reports
- id uuid PK
- project_id uuid FK projects not null
- analysis_id uuid FK analyses (nullable)
- title varchar not null
- format varchar not null
- status varchar (enum) not null
- storage_key varchar
- created_at, completed_at

### satellite_searches
- id uuid PK
- project_id uuid FK projects not null
- aoi jsonb (or geometry, ratified)
- filters jsonb
- created_at

### notifications
- id uuid PK
- user_id uuid FK users not null
- project_id uuid FK projects (nullable)
- type varchar not null
- title varchar not null
- body text
- read_at timestamptz
- created_at timestamptz not null

### audit_events
- id uuid PK
- actor_user_id uuid FK users
- action varchar not null
- entity_type varchar not null
- entity_id varchar not null
- summary text
- created_at timestamptz not null

## Constraints (proposed)
- FKs with on-delete policies defined per cascade rules (open).
- Unique: users.email; project_members(project_id,user_id); map_configurations.project_id; analysis_results.analysis_id.
- Status/kind enums enforced at DB via Postgres enums or check constraints.

## Assumptions
- [ASSUMPTION] All of the above is proposed and unapproved. Original Phase 2 schema is missing.