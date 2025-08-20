import { useEffect, useRef, useState } from "react";
import { useQuery, useSubscription, useApolloClient } from "@apollo/client";
import { Bot, User } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GET_MESSAGES, SUBSCRIBE_TO_MESSAGES } from "@/lib/graphql";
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
  const [hasNetworkIssues, setHasNetworkIssues] = useState(
    localStorage.getItem("networkIssuesDetected") === "true",
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const client = useApolloClient();

  // Listen for network issues events
  useEffect(() => {
    const handleNetworkIssues = () => {
      setHasNetworkIssues(true);
    };

    window.addEventListener("networkIssuesDetected", handleNetworkIssues);
    return () =>
      window.removeEventListener("networkIssuesDetected", handleNetworkIssues);
  }, []);

  // Initial query to load existing messages
  const {
    data: initialData,
    loading: messagesLoading,
    error: queryError,
  } = useQuery(GET_MESSAGES, {
    variables: { chat_id: chatId },
    skip: !chatId || hasNetworkIssues,
    errorPolicy: "ignore",
    onError: (error) => {
      console.warn("Query error in ChatMessages:", error);
      if (
        error.networkError?.message?.includes("Failed to fetch") ||
        error.message?.includes("Failed to fetch")
      ) {
        console.log("Switching to offline mode due to query error");
        localStorage.setItem("networkIssuesDetected", "true");
        setHasNetworkIssues(true);
      }
    },
  });

  // Real-time subscription for new messages
  const { data: subscriptionData, error: subscriptionError } = useSubscription(
    SUBSCRIBE_TO_MESSAGES,
    {
      variables: { chat_id: chatId },
      skip: !chatId || hasNetworkIssues,
      onError: (error) => {
        console.warn("Subscription error in ChatMessages:", error);
        if (
          error.networkError?.message?.includes("Failed to fetch") ||
          error.message?.includes("Failed to fetch")
        ) {
          console.log("Switching to offline mode due to subscription error");
          localStorage.setItem("networkIssuesDetected", "true");
          setHasNetworkIssues(true);
        }
      },
    },
  );

  // Merge cache data with subscription data to preserve optimistic updates
  const [localMessages, setLocalMessages] = useState<Message[]>(() => {
    // Initialize with messages from localStorage if available
    if (chatId) {
      try {
        const stored = localStorage.getItem(`chat_messages_${chatId}`);
        return stored ? JSON.parse(stored) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  // Get messages from Apollo cache directly to include optimistic updates
  const cacheData = client.cache.readQuery({
    query: GET_MESSAGES,
    variables: { chat_id: chatId },
  });

  // Prioritize subscription data but merge with cache for optimistic updates
  useEffect(() => {
    let finalMessages: Message[] = [];

    // Start with subscription data if available, otherwise use initial query data
    const serverMessages =
      subscriptionData?.messages || initialData?.messages || [];

    // Get optimistic messages from cache that might not be in server data yet
    const cacheMessages = cacheData?.messages || [];

    // Merge messages, keeping server data authoritative but adding optimistic updates
    const allMessages = [...serverMessages];

    // Add any optimistic messages that aren't in server data yet
    cacheMessages.forEach((cacheMsg: Message) => {
      const existsInServer = serverMessages.some(
        (serverMsg: Message) =>
          serverMsg.id === cacheMsg.id ||
          (serverMsg.content === cacheMsg.content &&
            serverMsg.sender_type === cacheMsg.sender_type &&
            Math.abs(
              new Date(serverMsg.created_at).getTime() -
                new Date(cacheMsg.created_at).getTime(),
            ) < 5000),
      );

      if (!existsInServer) {
        allMessages.push(cacheMsg);
      }
    });

    // Sort by creation time
    finalMessages = allMessages.sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    setLocalMessages(finalMessages);

    // Store messages in localStorage for persistence
    if (chatId && finalMessages.length > 0) {
      try {
        localStorage.setItem(
          `chat_messages_${chatId}`,
          JSON.stringify(finalMessages),
        );
      } catch (error) {
        console.warn("Failed to store messages in localStorage:", error);
      }
    }
  }, [subscriptionData, initialData, cacheData, client.cache, chatId]);

  const messages: Message[] = localMessages;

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
    <div className="flex-1 flex flex-col bg-gradient-to-b from-gray-50 to-white relative overflow-hidden">
      <ScrollArea className="flex-1 p-4 chat-scrollbar overflow-y-auto max-h-full">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 ? (
            <div className="text-center py-16">
              <div className="relative">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <Bot className="w-10 h-10 text-white" />
                </div>
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full border-4 border-white"></div>
              </div>
              <h3 className="text-2xl font-semibold text-gray-900 mb-3">
                Ready to chat!
              </h3>
              <p className="text-gray-600 text-lg leading-relaxed max-w-md mx-auto">
                Send a message to start an intelligent conversation with your AI
                assistant.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message, index) => {
                const isBot = message.is_from_bot;
                const showAvatar =
                  index === 0 || messages[index - 1]?.is_from_bot !== isBot;

                return (
                  <div
                    key={message.id}
                    className={cn(
                      "flex items-end gap-3 group",
                      !isBot ? "flex-row-reverse" : "flex-row",
                    )}
                  >
                    {/* Avatar */}
                    <div
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-200",
                        showAvatar ? "opacity-100" : "opacity-0",
                        isBot
                          ? "bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg"
                          : "bg-gradient-to-br from-gray-600 to-gray-700 shadow-lg",
                      )}
                    >
                      {isBot ? (
                        <Bot className="w-5 h-5 text-white" />
                      ) : (
                        <User className="w-5 h-5 text-white" />
                      )}
                    </div>

                    {/* Message bubble */}
                    <div
                      className={cn(
                        "max-w-[75%] md:max-w-[60%] lg:max-w-[50%] group",
                        !isBot ? "items-end" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "px-4 py-3 rounded-2xl shadow-sm relative transition-all duration-200 hover:shadow-md",
                          isBot
                            ? "bg-white border border-gray-200 text-gray-900 rounded-bl-md"
                            : "bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-br-md",
                        )}
                      >
                        <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                          {message.content}
                        </p>

                        {/* Timestamp */}
                        <div
                          className={cn(
                            "flex items-center gap-2 mt-2 text-xs opacity-70 transition-opacity group-hover:opacity-100",
                            isBot ? "text-gray-500" : "text-blue-100",
                          )}
                        >
                          <span>{formatTime(message.created_at)}</span>
                          {!isBot && (
                            <div className="flex gap-1">
                              <div className="w-1 h-1 bg-current rounded-full opacity-60"></div>
                              <div className="w-1 h-1 bg-current rounded-full opacity-40"></div>
                            </div>
                          )}
                        </div>

                        {/* Speech bubble tail */}
                        <div
                          className={cn(
                            "absolute bottom-0 w-4 h-4 transform",
                            isBot
                              ? "-left-2 bg-white border-l border-b border-gray-200 rounded-bl-full rotate-0"
                              : "-right-2 bg-gradient-to-br from-blue-600 to-blue-700 rounded-br-full rotate-0",
                          )}
                          style={{
                            clipPath: isBot
                              ? "polygon(0 0, 100% 100%, 0 100%)"
                              : "polygon(100% 0, 0 100%, 100% 100%)",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div ref={messagesEndRef} className="h-4" />
        </div>
      </ScrollArea>
    </div>
  );
}
