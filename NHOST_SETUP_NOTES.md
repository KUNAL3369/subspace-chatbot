# Nhost Setup Notes

## Current Issues and Solutions

### Chat Title Field Issue

**Problem**: The `title` field doesn't exist in your chats table schema.

**Status**: ⚠️ **PERMISSION ISSUE** - Title field exists but can't be inserted via GraphQL

**What's happening**:
- Your database table HAS the title field
- Hasura permissions don't allow inserting into the title field
- App creates chats without title, shows "New Chat" as fallback

**To fix completely**:
1. Go to Nhost/Hasura console → Data → chats table → Permissions
2. Edit the "user" role insert permissions
3. Add "title" to the allowed columns for insert
4. Or set up a database trigger to auto-set titles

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
