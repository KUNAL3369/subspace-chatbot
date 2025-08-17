# Connection Troubleshooting

## Current Issues Fixed

### 1. ✅ WebSocket Connection Issues

**Problem**: "TypeError: Failed to fetch" errors with GraphQL subscriptions

**Solution**: Temporarily switched back to HTTP queries with polling instead of WebSocket subscriptions.

**What changed**:

- ChatMessages now uses `useQuery` with 2-second polling instead of `useSubscription`
- ChatSidebar uses `useQuery` instead of `useSubscription`
- Messages and chats will still update, just via polling instead of real-time

### 2. ⚠️ Chat Deletion Permissions

**Problem**: "Error deleting chat: ApolloError"

**Likely cause**: Missing delete permissions in Hasura

**To fix**:

1. Go to Nhost/Hasura console
2. Navigate to Data → chats table → Permissions
3. Edit the "user" role permissions
4. Ensure **Delete** permissions are set with the same rule:
   ```json
   { "user_id": { "_eq": "X-Hasura-User-Id" } }
   ```

## Current Status

✅ **Working Features:**

- Chat creation
- Message sending
- Chat list display
- Message display
- Authentication

⚠️ **May Need Permissions Setup:**

- Chat deletion (needs delete permissions)
- Real-time updates (using polling instead)

## If You Want Real-time Back

To re-enable real-time subscriptions once connection issues are resolved:

1. **ChatMessages.tsx**: Change `useQuery` back to `useSubscription(SUBSCRIBE_TO_MESSAGES)`
2. **ChatSidebar.tsx**: Change `useQuery` back to `useSubscription(SUBSCRIBE_TO_CHATS)`
3. Remove the `pollInterval` settings

The WebSocket connection issues might be temporary or related to network/firewall settings.
