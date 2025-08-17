# Nhost Setup Notes

## Current Issues and Solutions

### Chat Title Field Issue

**Problem**: The `title` field doesn't exist in your chats table schema.

**Status**: ✅ **RESOLVED** - The app now works without the title field.

**What was changed**:
- Removed `title` field from all GraphQL operations
- Chat list shows "New Chat" as fallback for all chats
- Chat creation works without setting a title

**Solutions**:

1. **Check Hasura Console**: 
   - Go to your Nhost project's Hasura console
   - Navigate to Data > chats table > Permissions
   - Ensure the `title` field is included in insert permissions

2. **Alternative - Database Trigger** (Recommended):
   Create a database trigger to automatically set the title:
   ```sql
   CREATE OR REPLACE FUNCTION set_default_chat_title()
   RETURNS TRIGGER AS $$
   BEGIN
     IF NEW.title IS NULL THEN
       NEW.title := 'New Chat';
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql;

   CREATE TRIGGER set_chat_title_trigger
   BEFORE INSERT ON chats
   FOR EACH ROW
   EXECUTE FUNCTION set_default_chat_title();
   ```

3. **Alternative - Default Column Value**:
   Set a default value for the title column in your database:
   ```sql
   ALTER TABLE chats ALTER COLUMN title SET DEFAULT 'New Chat';
   ```

## Current Workaround

The app currently creates chats without setting the title explicitly. The title should be set either by:
- Database default value
- Database trigger  
- Backend logic in your sendMessage action

The chat will be created successfully and the title will be displayed if it's set by your backend.
