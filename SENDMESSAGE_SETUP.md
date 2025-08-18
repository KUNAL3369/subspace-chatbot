# sendMessage Action Setup & Troubleshooting

## Current Issue

The frontend is getting network errors when trying to call the `sendMessage` Hasura Action. This usually means the action is not configured in your Nhost/Hasura backend.

## ⚠️ Error Symptoms
- "TypeError: Failed to fetch" 
- "Error sending message: ApolloError" with empty errors
- Messages not being sent to the AI

## 🔧 How to Fix: Set Up sendMessage Action

### 1. Go to Nhost Console
1. Log into [Nhost Console](https://app.nhost.io)
2. Select your project
3. Go to **Hasura** → **Actions**

### 2. Create sendMessage Action

Click **"Create Action"** and configure:

**Action Definition:**
```graphql
type Mutation {
  sendMessage(chat_id: uuid!, message: String!): SendMessageOutput
}

type SendMessageOutput {
  message: String!
}
```

**Handler URL:**
```
https://your-project.nhost.run/v1/functions/sendMessage
```

**Headers:**
```json
{
  "Content-Type": "application/json"
}
```

### 3. Create the Handler Function

Create a function at `nhost/functions/sendMessage.ts`:

```typescript
import { Request, Response } from 'express';

export default async (req: Request, res: Response) => {
  try {
    const { chat_id, message } = req.body.input;
    
    // Insert user message
    // (Your existing message insertion logic)
    
    // Generate AI response
    // (Your AI integration logic - OpenAI, Claude, etc.)
    
    // Insert bot response
    // (Your bot response insertion logic)
    
    res.json({
      message: "Messages processed successfully"
    });
    
  } catch (error) {
    console.error('Error in sendMessage:', error);
    res.status(500).json({ 
      error: 'Failed to process message' 
    });
  }
};
```

### 4. Alternative: Quick Test Setup

If you want to test the frontend immediately, create a simple mock action:

```typescript
export default async (req: Request, res: Response) => {
  const { chat_id, message } = req.body.input;
  
  // Mock response - just return success
  res.json({
    message: `Received: ${message}`
  });
};
```

## 🔍 Debugging Steps

### Check Action Configuration
1. Go to Hasura Console → Actions
2. Verify `sendMessage` action exists
3. Test the action in GraphiQL:

```graphql
mutation TestSendMessage {
  sendMessage(chat_id: "test-uuid", message: "Hello") {
    message
  }
}
```

### Check Function Deployment
1. Go to Nhost Console → Functions
2. Verify `sendMessage` function is deployed
3. Check function logs for errors

### Check Network Connectivity
1. Open browser dev tools
2. Go to Network tab
3. Try sending a message
4. Look for failed requests to understand the exact error

## 🚀 Quick Fix Options

### Option 1: Use Direct Database Insertion (Temporary)
If you need immediate functionality, you can temporarily revert to direct message insertion:

1. Comment out the sendMessage action call
2. Use direct GraphQL mutations to insert messages
3. Add a simple bot response simulation

### Option 2: Mock the Action Response
Create a mock sendMessage function that just stores messages without AI processing.

## 📋 Backend Requirements

Your sendMessage action should:
1. ✅ Insert user message into `messages` table
2. ✅ Generate AI response (integrate with your AI service)
3. ✅ Insert bot response into `messages` table  
4. ✅ Return success confirmation

## 🔗 Useful Links

- [Nhost Actions Documentation](https://docs.nhost.io/graphql/actions)
- [Hasura Actions Guide](https://hasura.io/docs/latest/actions/index/)
- [Nhost Functions Documentation](https://docs.nhost.io/functions)

## 🆘 Still Having Issues?

1. **Check the browser console** for detailed error messages
2. **Check Nhost function logs** for backend errors
3. **Verify your GraphQL endpoint** is accessible
4. **Test with a simple mutation** first to verify connectivity

The enhanced error handling will now provide more specific guidance on what's wrong and how to fix it.
