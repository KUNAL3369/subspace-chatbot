# Schema Debugging

## Current Working Schema

Based on the GraphQL errors, your actual schema appears to have:

### chats table:
- ✅ `id` - Primary key
- ✅ `user_id` - Foreign key to users
- ✅ `created_at` - Timestamp
- ❌ `title` - Not available in GraphQL schema
- ❌ `updated_at` - Not available in GraphQL schema

### messages table:
- ✅ `id` - Primary key  
- ✅ `chat_id` - Foreign key to chats
- ✅ `user_id` - Foreign key to users
- ✅ `content` - Message text
- ✅ `is_from_bot` - Boolean flag
- ✅ `sender_type` - String field
- ✅ `created_at` - Timestamp

## Current App Status

The app is now configured to work with this minimal schema:
- Creates chats with just `user_id`
- Orders chats by `created_at` instead of `updated_at`
- Shows "New Chat" as fallback title
- Uses your existing `sendMessage` action for sending messages

## To Check Your Actual Schema

You can verify your exact schema in the Nhost/Hasura console by:
1. Go to GraphiQL in your Hasura console
2. Use the schema explorer on the right
3. Look at the `chats` and `messages` types to see available fields
