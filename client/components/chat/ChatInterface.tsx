import { useState } from "react";
import { useAuthenticationStatus } from "@nhost/react";
import { ChatSidebar } from "./ChatSidebar";
import { ChatMessages } from "./ChatMessages";
import { MessageInput } from "./MessageInput";
import { AuthForm } from "../auth/AuthForm";
import { Button } from "@/components/ui/button";
import { Menu, X, Github } from "lucide-react";
import { cn } from "@/lib/utils";

export function ChatInterface() {
  const { isAuthenticated, isLoading } = useAuthenticationStatus();
  const [selectedChatId, setSelectedChatId] = useState<string>();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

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
    // Close mobile sidebar when chat is selected
    setIsMobileSidebarOpen(false);
  };

  const handleNewChat = () => {
    // New chat created, selectedChatId will be updated by handleChatSelect
    setIsMobileSidebarOpen(false);
  };

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  return (
    <div className="h-screen flex bg-gray-50 chat-container relative">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex chat-sidebar">
        <ChatSidebar
          selectedChatId={selectedChatId}
          onChatSelect={handleChatSelect}
          onNewChat={handleNewChat}
        />
      </div>

      {/* Mobile sidebar overlay */}
      <div 
        className={cn(
          "md:hidden fixed inset-0 z-50 transition-opacity duration-300",
          isMobileSidebarOpen ? "bg-black bg-opacity-50" : "bg-transparent pointer-events-none"
        )}
        onClick={() => setIsMobileSidebarOpen(false)}
      >
        <div 
          className={cn(
            "w-80 h-full bg-white transform transition-transform duration-300 ease-in-out shadow-xl",
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <ChatSidebar
            selectedChatId={selectedChatId}
            onChatSelect={handleChatSelect}
            onNewChat={handleNewChat}
          />
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header - Mobile */}
        <div className="md:hidden bg-white border-b border-gray-200 p-3 sm:p-4 flex items-center justify-between sticky top-0 z-40">
          <div className="flex items-center space-x-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleMobileSidebar}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              {isMobileSidebarOpen ? (
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : (
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              )}
            </Button>
            <h1 className="text-base sm:text-lg font-semibold text-gray-900">
              AI Assistant
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {selectedChatId && (
              <div className="text-xs sm:text-sm text-gray-500">
                Chat active
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <a
                href="https://github.com/KUNAL3369/subspace-chatbot"
                target="_blank"
                rel="noopener noreferrer"
                title="View on GitHub"
              >
                <Github className="w-5 h-5 text-gray-700" />
              </a>
            </Button>
          </div>
        </div>

        {/* Header - Desktop */}
        <div className="hidden md:flex bg-white border-b border-gray-200 p-4 items-center justify-between sticky top-0 z-40">
          <div className="flex items-center space-x-3">
            <h1 className="text-lg font-semibold text-gray-900">
              AI Assistant
            </h1>
            {selectedChatId && (
              <div className="text-sm text-gray-500">
                • Chat active
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg"
          >
            <a
              href="https://github.com/KUNAL3369/subspace-chatbot"
              target="_blank"
              rel="noopener noreferrer"
              title="View on GitHub"
            >
              <Github className="w-5 h-5 text-gray-700" />
              <span className="text-sm text-gray-700">View on GitHub</span>
            </a>
          </Button>
        </div>

        {/* Chat messages area */}
        <ChatMessages chatId={selectedChatId} />
        
        {/* Message input area */}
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
