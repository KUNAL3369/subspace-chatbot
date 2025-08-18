# AI Assistant Chat Application

A modern, full-stack chat application with AI assistant capabilities, built with React, TypeScript, and GraphQL. Features real-time messaging, user authentication, and a beautiful, responsive interface.

![AI Assistant Demo](https://img.shields.io/badge/Status-Production%20Ready-green)
![React](https://img.shields.io/badge/React-18.3.1-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.2-blue)
![Tailwind](https://img.shields.io/badge/Tailwind%20CSS-3.4.17-cyan)

## ✨ Features

### 🎯 Core Functionality

- **Real-time Messaging** - Instant message delivery with polling updates
- **User Authentication** - Secure login/signup with Nhost
- **Chat Management** - Create, rename, and delete chat conversations
- **Message History** - Persistent storage of all conversations
- **Responsive Design** - Works perfectly on desktop, tablet, and mobile

### 🎨 Modern UI/UX

- **Bubble-style Messages** - WhatsApp-inspired message bubbles with tails
- **Smart Avatars** - Dynamic user and bot avatars with gradients
- **Smooth Animations** - Hover effects, transitions, and micro-interactions
- **Custom Scrollbars** - Beautiful, themed scrollbars throughout
- **Dark/Light Modes** - Automatic theme switching capabilities

### 🛠 Technical Features

- **GraphQL Integration** - Efficient data fetching and mutations
- **Real-time Updates** - Live chat list and message updates
- **Type Safety** - Full TypeScript coverage
- **Error Handling** - Graceful error states and user feedback
- **Performance Optimized** - Lazy loading and efficient rendering

## 🚀 Technologies Used

### Frontend Stack

- **React 18** - Modern React with hooks and concurrent features
- **TypeScript** - Type-safe development experience
- **Tailwind CSS** - Utility-first CSS framework for rapid styling
- **Radix UI** - Accessible, unstyled UI primitives
- **Lucide React** - Beautiful SVG icons
- **React Router** - Client-side routing for SPA

### Backend & Data

- **Nhost** - Backend-as-a-Service with authentication
- **GraphQL** - Efficient API layer with Apollo Client
- **PostgreSQL** - Reliable database through Nhost
- **Real-time Subscriptions** - Live data updates

### Development Tools

- **Vite** - Fast build tool and development server
- **ESLint & Prettier** - Code quality and formatting
- **Vitest** - Unit testing framework
- **PNPM** - Fast, disk space efficient package manager

## 📋 Prerequisites

Before you begin, ensure you have:

- **Node.js** (v18 or higher)
- **PNPM** (v8 or higher) - `npm install -g pnpm`
- **Nhost Account** - Sign up at [nhost.io](https://nhost.io)

## ⚙️ Setup Instructions

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd ai-assistant-chat
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Nhost Backend

#### Create Nhost Project

1. Go to [Nhost Console](https://app.nhost.io)
2. Create a new project
3. Note your subdomain and region

#### Set up Database Tables

Execute these SQL commands in your Nhost SQL editor:

```sql
-- Create chats table
CREATE TABLE chats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create messages table
CREATE TABLE messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  chat_id uuid REFERENCES chats(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  is_from_bot boolean DEFAULT false,
  sender_type text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_chats_user_id ON chats(user_id);
CREATE INDEX idx_chats_updated_at ON chats(updated_at DESC);
CREATE INDEX idx_messages_chat_id ON messages(chat_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);
```

#### Configure Permissions

Set up these permissions in Nhost console:

**For `chats` table:**

- **Select**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`
- **Insert**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`
- **Update**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`
- **Delete**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`

**For `messages` table:**

- **Select**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`
- **Insert**: `{"user_id":{"_eq":"X-Hasura-User-Id"}}`

### 4. Environment Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your Nhost details
VITE_NHOST_SUBDOMAIN=your-subdomain
VITE_NHOST_REGION=your-region
```

### 5. Start Development Server

```bash
pnpm dev
```

The application will be available at `http://localhost:8080`

## 🎮 How to Use

### Getting Started

1. **Sign Up/Login** - Create account or sign in with existing credentials
2. **Start New Chat** - Click "Start New Chat" button in sidebar
3. **Send Messages** - Type in the input box and press Enter
4. **Manage Chats** - Hover over chats to rename or delete them

### Keyboard Shortcuts

- **Enter** - Send message
- **Shift + Enter** - New line in message
- **Escape** - Cancel chat editing

### Features Overview

#### Chat Management

- **Create**: Click "Start New Chat" button
- **Rename**: Hover over chat → click edit icon → enter new name
- **Delete**: Hover over chat → click delete icon → confirm deletion

#### Messaging

- **Send Text**: Type message and press Enter
- **Multi-line**: Use Shift+Enter for line breaks
- **Character Limit**: 2000 characters per message
- **Message History**: All messages are preserved

#### Interface Features

- **Responsive Design**: Works on all screen sizes
- **Real-time Updates**: Messages appear instantly
- **Smooth Scrolling**: Auto-scroll to latest messages
- **Visual Feedback**: Loading states and animations

## 🏗️ Project Structure

```
├── client/                 # React frontend
│   ├── components/         # Reusable UI components
│   │   ├── auth/          # Authentication components
│   │   ├── chat/          # Chat-related components
│   │   └── ui/            # Base UI components (Radix)
│   ├── lib/               # Utilities and configurations
│   │   ├── apollo.ts      # GraphQL client setup
│   │   ├── nhost.ts       # Nhost configuration
│   │   ├── graphql.ts     # GraphQL queries/mutations
│   │   └── utils.ts       # Helper functions
│   ├── pages/             # Route components
│   └── global.css         # Global styles and Tailwind
├── server/                # Express backend (optional)
├── shared/                # Shared types and utilities
└── public/                # Static assets
```

## 🎨 UI Components

### Core Chat Components

- **`ChatInterface`** - Main chat application container
- **`ChatSidebar`** - Left sidebar with chat list and user info
- **`ChatMessages`** - Message display area with bubbles
- **`MessageInput`** - Message composition and sending
- **`AuthForm`** - Login and signup forms

### Key Features

- **Bubble Messages** - Modern WhatsApp-style message bubbles
- **Smart Avatars** - Gradient avatars for users and bot
- **Inline Editing** - Rename chats without popups
- **Responsive Layout** - Mobile-first design approach
- **Custom Scrollbars** - Themed scrollbars throughout app

## 🚀 Deployment

### Build for Production

```bash
pnpm build
```

### Deploy Options

#### Netlify (Recommended)

1. Connect your GitHub repository
2. Set build command: `pnpm build`
3. Set publish directory: `dist/spa`
4. Add environment variables in Netlify dashboard

#### Vercel

1. Import project from GitHub
2. Framework preset: "Vite"
3. Build command: `pnpm build`
4. Output directory: `dist/spa`

#### Manual Deployment

```bash
pnpm build
# Upload dist/spa folder to your hosting provider
```

## 🔧 Development

### Available Scripts

```bash
pnpm dev          # Start development server
pnpm build        # Build for production
pnpm test         # Run tests
pnpm typecheck    # TypeScript type checking
pnpm format.fix   # Format code with Prettier
```

### Adding New Features

#### New UI Components

1. Create component in `client/components/`
2. Export from appropriate `index.ts`
3. Add to Storybook if needed

#### New GraphQL Operations

1. Add query/mutation to `client/lib/graphql.ts`
2. Export from component index files
3. Use in components with Apollo hooks

#### Styling Guidelines

- Use Tailwind classes for styling
- Follow existing color scheme and spacing
- Ensure responsive design with mobile-first approach
- Add hover states and transitions for interactive elements

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

## 📝 License

This project is licensed under the MIT License. See `LICENSE` file for details.

## 🆘 Support

If you encounter any issues:

1. Check the [troubleshooting guides](./CONNECTION_TROUBLESHOOTING.md)
2. Review Nhost console for backend issues
3. Open an issue on GitHub
4. Check browser console for error messages

## 🎯 Roadmap

- [ ] Voice message support
- [ ] File sharing capabilities
- [ ] Message search functionality
- [ ] Chat export features
- [ ] Dark mode toggle
- [ ] Message reactions
- [ ] Typing indicators
- [ ] Push notifications

---

Built with ❤️ using modern web technologies. Designed for scalability, performance, and great user experience.
