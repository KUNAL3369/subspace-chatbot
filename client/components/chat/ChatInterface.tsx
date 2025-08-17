import { useState } from 'react'
import { useAuthenticationStatus } from '@nhost/react'
import { ChatSidebar } from './ChatSidebar'
import { ChatMessages } from './ChatMessages'
import { MessageInput } from './MessageInput'
import { AuthForm } from '../auth/AuthForm'

export function ChatInterface() {
  const { isAuthenticated, isLoading } = useAuthenticationStatus()
  const [selectedChatId, setSelectedChatId] = useState<string>()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AuthForm />
  }

  const handleChatSelect = (chatId: string) => {
    setSelectedChatId(chatId)
  }

  const handleNewChat = () => {
    // New chat created, selectedChatId will be updated by handleChatSelect
  }

  return (
    <div className="h-screen flex bg-gray-50">
      <ChatSidebar
        selectedChatId={selectedChatId}
        onChatSelect={handleChatSelect}
        onNewChat={handleNewChat}
      />
      <div className="flex-1 flex flex-col">
        <ChatMessages chatId={selectedChatId} />
        <MessageInput
          chatId={selectedChatId}
          onMessageSent={() => {
            // Could add any additional logic here when a message is sent
          }}
        />
      </div>
    </div>
  )
}
