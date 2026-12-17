# Phase 2 — Entity Definitions (Reconstructed)

**Status: RECONSTRUCTED – PENDING HUMAN APPROVAL**

Entities are reconstructed from Phase 3 resource inventory and frontend types. Field lists are **proposed** `[PROPOSED — NOT APPROVED]` pending schema ratification (P-01). No schema is approved.

## BC-A Identity & Access
### User
- id (uuid), email (unique), name, password_hash, email_verified, preferences (json), created_at, updated_at.
- Persistence: persisted.

### Role
- id, name, permissions (array), modules (array), restrictions.

### Session / RefreshToken family
- id, user_id, token_hash, family_id, expires_at, revoked_at, created_at.

### PasswordResetToken, EmailVerificationToken
- id, user_id, token_hash, expires_at, used_at.

## BC-B Project Workspace
### Project
- id, owner_id, name, description, problem_statement, target_audience, objectives, expected_outcomes, tech_preferences, constraints, status (enum), created_at, updated_at, archived_at.
- Derived read-model counts (not client-writable): dataset_count, analysis_count, report_count.

### ProjectMember
- id, project_id, user_id, role (enum), created_at.
- Unique (project_id, user_id).

### MapConfiguration
- id, project_id, centre (lat/lng), zoom, bounds, created_at, updated_at.

### Layer
- id, project_id, dataset_id (nullable), name, visible, style (json), order, created_at, updated_at.

## BC-C Dataset Catalogue
### Dataset
- id, project_id, name, original_filename, storage_key, size_bytes, mime_type, format, crs, geometry_type, status (uploading/processing/ready/failed), error (nullable), created_at, updated_at, deleted_at.

### DatasetField
- id, dataset_id, name, data_type, nullable, sample_values (json).

### DatasetUpload (session)
- id, project_id, declared_size, declared_ext, checksum, status, created_at, completed_at.

## BC-D Assistant & Workflows
### Conversation
- id, project_id, title, created_at, updated_at.

### ChatMessage
- id, conversation_id, role (user/assistant), content, proposed_workflow_id (nullable), created_at.

### Workflow
- id, project_id, conversation_id, source_message_id, steps (json), created_at.

### WorkflowStep
- id, workflow_id, order, operation, parameters (json), dataset_refs (array).

## BC-E Analysis & Jobs
### Analysis
- id, project_id, kind (standard/satellite_index), source_workflow_id (nullable), status (queued/running/completed/failed/cancelled), progress, error (nullable), created_at, started_at, completed_at.

### Job
- id, kind, status, progress, detail, attempts, error, created_at, started_at, completed_at, domain_resource_type, domain_resource_id.

### Result summary / AnalysisStat / Category / Series
- id, analysis_id, stats (json), categories (json), series (json).

### FeatureRow
- id, analysis_id, row_index, properties (json), geometry (optional, ratified schema only).

### OutputFile
- id, analysis_id, name, format, storage_key, size_bytes, created_at.

## BC-F Reporting
### Report
- id, project_id, analysis_id (nullable), title, format, status, storage_key, created_at, completed_at.

## BC-G Satellite Imagery
### SatelliteScene (read model, external)
- scene_id (external), mission, cloud_cover, acquisition_date, bbox, thumbnail_url, provider, fetched_at.

### SatelliteSearch (query resource)
- id, project_id, aoi (geometry), filters (json), created_at.

### SatelliteIndex
- analysis kind `satellite_index` (no separate aggregate; uses Analysis).

## BC-H Notifications
### Notification
- id, user_id, project_id (nullable), type, title, body, read_at, created_at.

## Shared infrastructure
### AuditEvent
- id, actor_user_id, action, entity_type, entity_id, summary, created_at. Internal in v1 (U-07).

[ASSUMPTION] All field lists are proposed. Geometry columns only where the ratified schema defines them. No schema is approved.