# Nhost Setup Notes

## Current Issues and Solutions

### Chat Title Field Issue

**Problem**: The `title` field is not available in the `chats_insert_input` GraphQL type, causing chat creation to fail.

**Cause**: This usually happens when:
1. The field exists in the database but Hasura permissions don't allow inserts on that field
2. The field isn't being tracked properly in Hasura
3. There's a schema configuration issue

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
