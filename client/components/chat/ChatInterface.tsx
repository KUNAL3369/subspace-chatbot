import { useState } from "react";
import { useAuthenticationStatus } from "@nhost/react";
import { ChatSidebar } from "./ChatSidebar";
import { ChatMessages } from "./ChatMessages";
import { MessageInput } from "./MessageInput";
import { AuthForm } from "../auth/AuthForm";

export function ChatInterface() {
  const { isAuthenticated, isLoading } = useAuthenticationStatus();
  const [selectedChatId, setSelectedChatId] = useState<string>();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthForm />;
  }

  const handleChatSelect = (chatId: string) => {
    setSelectedChatId(chatId);
  };

  const handleNewChat = () => {
    // New chat created, selectedChatId will be updated by handleChatSelect
  };

  return (
    <div className="h-screen flex bg-gray-50 chat-container">
      <div className="hidden md:flex chat-sidebar">
        <ChatSidebar
          selectedChatId={selectedChatId}
          onChatSelect={handleChatSelect}
          onNewChat={handleNewChat}
        />
      </div>

      {/* Mobile sidebar overlay */}
      <div className="md:hidden fixed inset-0 z-50 bg-black bg-opacity-50 chat-sidebar-overlay hidden">
        <div className="w-80 h-full bg-white transform transition-transform duration-300 ease-in-out">
          <ChatSidebar
            selectedChatId={selectedChatId}
            onChatSelect={handleChatSelect}
            onNewChat={handleNewChat}
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <div className="md:hidden bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button className="p-2 hover:bg-gray-100 rounded-lg">
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <h1 className="text-lg font-semibold text-gray-900">
              AI Assistant
            </h1>
          </div>
        </div>

        <ChatMessages chatId={selectedChatId} />
        <MessageInput
          chatId={selectedChatId}
          onMessageSent={() => {
            // Could add any additional logic here when a message is sent
          }}
        />
      </div>
    </div>
  );
}
