import { useEffect, useRef } from "react";
import { useQuery } from "@apollo/client";
import { Bot, User } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GET_MESSAGES } from "@/lib/graphql";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  content: string;
  is_from_bot: boolean;
  sender_type: string;
  created_at: string;
  chat_id: string;
  user_id: string;
}

interface ChatMessagesProps {
  chatId?: string;
}

export function ChatMessages({ chatId }: ChatMessagesProps) {
  const { data: messagesData, loading: messagesLoading } = useQuery(
    GET_MESSAGES,
    {
      variables: { chat_id: chatId },
      skip: !chatId,
      pollInterval: 2000, // Poll every 2 seconds for updates
    },
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messages: Message[] = messagesData?.messages || [];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!chatId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Bot className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Welcome to AI Assistant
          </h2>
          <p className="text-gray-600 mb-6">
            Start a new conversation or select an existing chat from the sidebar
            to begin.
          </p>
        </div>
      </div>
    );
  }

  if (messagesLoading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="space-y-4 w-full max-w-2xl mx-auto p-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex space-x-3">
              <div className="w-8 h-8 bg-gray-200 rounded-full animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4" />
                <div className="h-4 bg-gray-200 rounded animate-pulse w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white">
      <ScrollArea className="flex-1 p-4">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Bot className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No messages yet
              </h3>
              <p className="text-gray-600">
                Send a message to start the conversation.
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex space-x-3",
                  !message.is_from_bot ? "justify-end" : "justify-start",
                )}
              >
                {message.is_from_bot && (
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                )}

                <div
                  className={cn(
                    "max-w-2xl rounded-2xl px-4 py-3 break-words",
                    !message.is_from_bot
                      ? "bg-blue-600 text-white ml-12"
                      : "bg-gray-100 text-gray-900 mr-12",
                  )}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  <p
                    className={cn(
                      "text-xs mt-2 opacity-70",
                      !message.is_from_bot ? "text-blue-100" : "text-gray-500",
                    )}
                  >
                    {formatTime(message.created_at)}
                  </p>
                </div>

                {!message.is_from_bot && (
                  <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-gray-600" />
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>
    </div>
  );
}
