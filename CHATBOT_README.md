# React Chatbot Frontend with Nhost

A modern, production-ready React chatbot interface with Nhost authentication and GraphQL integration.

## Features

- 🔐 **Authentication**: Secure login/signup with Nhost
- 💬 **Real-time Chat**: Live message updates with GraphQL subscriptions
- 📱 **Responsive Design**: Works perfectly on desktop and mobile
- 🎨 **Modern UI**: Clean, minimal design with Tailwind CSS
- 🔄 **Chat Management**: Create new chats, view chat history
- 📊 **GraphQL Integration**: Consistent backend integration with mutations

## Setup Instructions

### 1. Nhost Configuration

1. Create a [Nhost account](https://nhost.io) and project
2. Copy `.env.example` to `.env` and fill in your Nhost details:

```bash
cp .env.example .env
```

```env
VITE_NHOST_SUBDOMAIN=your-subdomain
VITE_NHOST_REGION=your-region
```

### 2. Database Schema

Your Nhost database should have these tables:

**chats table:**

```sql
CREATE TABLE chats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id),
  title text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

**messages table:**

```sql
CREATE TABLE messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  chat_id uuid REFERENCES chats(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id),
  content text NOT NULL,
  is_from_bot boolean DEFAULT false,
  sender_type text,
  created_at timestamptz DEFAULT now()
);
```

### 3. GraphQL Permissions

Set up these permissions in your Nhost console:

**chats table:**

- Select: `{"user_id": {"_eq": "X-Hasura-User-Id"}}`
- Insert: `{"user_id": {"_eq": "X-Hasura-User-Id"}}`
- Update: `{"user_id": {"_eq": "X-Hasura-User-Id"}}`

**messages table:**

- Select: `{"user_id": {"_eq": "X-Hasura-User-Id"}}`
- Insert: `{"user_id": {"_eq": "X-Hasura-User-Id"}}`

### 4. Run the Application

```bash
pnpm install
pnpm dev
```

## Component Usage

You can import and use these components in your own app:

```tsx
import {
  ChatInterface,
  ChatSidebar,
  ChatMessages,
  MessageInput,
  AuthForm,
} from "./components/chat";

// Full chat interface
function App() {
  return <ChatInterface />;
}

// Or use individual components
function CustomChat() {
  return (
    <div className="flex h-screen">
      <ChatSidebar
        selectedChatId={chatId}
        onChatSelect={setChatId}
        onNewChat={handleNewChat}
      />
      <div className="flex-1 flex flex-col">
        <ChatMessages chatId={chatId} />
        <MessageInput chatId={chatId} />
      </div>
    </div>
  );
}
```

## GraphQL Operations

The app uses these GraphQL operations:

**Mutations:**

- `INSERT_CHAT_ONE`: Create new chat
- `SEND_MESSAGE`: Send message using your existing Hasura action

**Queries:**

- `GET_CHATS`: Fetch user's chats
- `GET_MESSAGES`: Fetch chat messages

**Subscriptions (Real-time):**

- `SUBSCRIBE_TO_MESSAGES`: Real-time message updates
- `SUBSCRIBE_TO_CHATS`: Real-time chat list updates

## Backend Integration

The app integrates with your existing Nhost backend:

1. **sendMessage Action**: The app calls your existing `sendMessage` Hasura action which handles both storing the user message and generating the bot response
2. **Real-time Updates**: Uses GraphQL subscriptions for instant message delivery
3. **Authentication**: Integrates with Nhost auth for secure user management
4. **Schema Compatibility**: Matches your exact database schema with `is_from_bot` and `sender_type` fields

## Customization

- **Styling**: Modify `global.css` and Tailwind config
- **Branding**: Update colors, logo, and text in components
- **Features**: Add file uploads, message reactions, etc.
- **AI Provider**: Integrate OpenAI, Claude, or your preferred LLM

## Production Deployment

Ready for deployment to Netlify, Vercel, or your preferred platform. The app is fully self-contained with no server dependencies beyond Nhost.
