import { useEffect, useRef, useState } from "react";
import { useQuery, useSubscription, useApolloClient } from "@apollo/client";
import { Bot, User, Loader2 } from "lucide-react";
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
  isThinking?: boolean; // Special flag for thinking indicator
  isTemporary?: boolean; // Special flag for temporary user messages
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

  // Load initial messages
  const {
    data: queryData,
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

  // Real-time subscription for live updates - optimized for immediate bot response delivery
  const { data: subscriptionData, error: subscriptionError } = useSubscription(
    SUBSCRIBE_TO_MESSAGES,
    {
      variables: { chat_id: chatId },
      skip: !chatId || hasNetworkIssues,
      fetchPolicy: "cache-and-network",
      errorPolicy: "all",
      onData: ({ data }) => {
        // Immediately trigger re-render when new data arrives
        if (data?.data?.messages) {
          console.log(
            "Real-time subscription received new messages:",
            data.data.messages,
          );
        }
      },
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

  // Get current messages from Apollo cache (includes optimistic updates and temporary messages)
  const [displayMessages, setDisplayMessages] = useState<Message[]>([]);
  const prevMessageIds = useRef<string>("");

  useEffect(() => {
    if (!chatId) {
      setDisplayMessages([]);
      prevMessageIds.current = "";
      return;
    }

    // Priority: Subscription (real-time) > Cache > Query > LocalStorage
    let messages: Message[] = [];

    // 1. PRIORITIZE subscription data for real-time updates
    if (subscriptionData?.messages && subscriptionData.messages.length > 0) {
      messages = subscriptionData.messages;

      // Merge with cache data to include user messages and thinking indicators
      try {
        const cacheData = client.cache.readQuery({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
        });
        const cacheMessages = (cacheData as any)?.messages || [];

        // Add cache messages that don't exist in subscription (user messages, thinking indicators)
        const cacheOnlyMessages = cacheMessages.filter(
          (cacheMsg) =>
            !subscriptionData.messages.find(
              (subMsg) => subMsg.id === cacheMsg.id,
            ),
        );

        messages = [...messages, ...cacheOnlyMessages];
      } catch (cacheError) {
        // Cache read failed, use subscription data only
      }
    }
    // 2. Fall back to cache if no subscription data
    else {
      try {
        const cacheData = client.cache.readQuery({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
        });
        messages = (cacheData as any)?.messages || [];
      } catch (cacheError) {
        // Cache read failed, fall back to query data
      }

      // 3. Fall back to query data if no cache
      if (messages.length === 0) {
        messages = queryData?.messages || [];
      }

      // 4. Fall back to localStorage if no server data
      if (messages.length === 0) {
        try {
          const stored = localStorage.getItem(`chat_messages_${chatId}`);
          if (stored) {
            messages = JSON.parse(stored);
          }
        } catch (error) {
          console.warn("Failed to load messages from localStorage:", error);
        }
      }
    }

    // Sort messages by creation time
    const sortedMessages = [...messages].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    // Only update if message IDs have changed (prevents infinite loops)
    const currentMessageIds = JSON.stringify(sortedMessages.map((m) => m.id));
    if (currentMessageIds !== prevMessageIds.current) {
      prevMessageIds.current = currentMessageIds;
      setDisplayMessages(sortedMessages);

      // Store messages in localStorage for persistence
      if (sortedMessages.length > 0) {
        try {
          localStorage.setItem(
            `chat_messages_${chatId}`,
            JSON.stringify(sortedMessages),
          );
        } catch (error) {
          console.warn("Failed to store messages in localStorage:", error);
        }
      }
    }
  }, [subscriptionData, queryData, chatId, client.cache]);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [displayMessages]);

  // Dedicated effect for immediate bot response handling from subscription
  useEffect(() => {
    if (!chatId || !subscriptionData?.messages) return;

    // Check if we received new bot messages in subscription that aren't in current display
    const currentIds = new Set(displayMessages.map((m) => m.id));
    const newBotMessages = subscriptionData.messages.filter(
      (msg) => msg.is_from_bot && !currentIds.has(msg.id),
    );

    if (newBotMessages.length > 0) {
      console.log(
        "Immediate bot message update from subscription:",
        newBotMessages,
      );

      // Trigger immediate update by clearing the previous message IDs cache
      prevMessageIds.current = "";

      // Force immediate scroll to new messages
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  }, [subscriptionData, chatId, displayMessages]);

  // Listen for cache updates to immediately reflect new messages (especially bot responses)
  useEffect(() => {
    if (!chatId) return;

    const handleCacheUpdate = () => {
      try {
        const cacheData = client.cache.readQuery({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
        });

        if ((cacheData as any)?.messages) {
          const newMessages = (cacheData as any).messages;

          const sortedMessages = [...newMessages].sort(
            (a, b) =>
              new Date(a.created_at).getTime() -
              new Date(b.created_at).getTime(),
          );

          // Always update to ensure immediate bot response display
          const newMessageIds = JSON.stringify(sortedMessages.map((m) => m.id));
          if (newMessageIds !== prevMessageIds.current) {
            prevMessageIds.current = newMessageIds;
            setDisplayMessages(sortedMessages);

            // Trigger immediate scroll to show new messages
            setTimeout(() => {
              messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
            }, 10);
          }
        }
      } catch (error) {
        // Cache read error, ignore
      }
    };

    // Listen for cache changes with immediate callback execution
    const unsubscribe = client.cache.watch({
      query: GET_MESSAGES,
      variables: { chat_id: chatId },
      optimistic: true,
      immediate: true,
      callback: handleCacheUpdate,
    });

    return unsubscribe;
  }, [chatId, client.cache]);

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!chatId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white">
        <div className="text-center max-w-md px-4">
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Bot className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600" />
          </div>
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">
            Welcome to AI Assistant
          </h2>
          <p className="text-sm sm:text-base text-gray-600 mb-6">
            Start a new conversation or select an existing chat from the sidebar
            to begin.
          </p>
        </div>
      </div>
    );
  }

  if (messagesLoading && displayMessages.length === 0) {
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
      <ScrollArea className="flex-1 p-3 sm:p-4 chat-scrollbar overflow-y-auto max-h-full">
        <div className="max-w-4xl mx-auto space-y-3 sm:space-y-4">
          {displayMessages.length === 0 ? (
            <div className="text-center py-8 sm:py-16 px-4">
              <div className="relative">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg">
                  <Bot className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
                </div>
                <div className="absolute -top-1 -right-1 sm:-top-2 sm:-right-2 w-5 h-5 sm:w-6 sm:h-6 bg-green-500 rounded-full border-2 sm:border-4 border-white"></div>
              </div>
              <h3 className="text-xl sm:text-2xl font-semibold text-gray-900 mb-2 sm:mb-3">
                Ready to chat!
              </h3>
              <p className="text-sm sm:text-lg text-gray-600 leading-relaxed max-w-sm sm:max-w-md mx-auto">
                Send a message to start an intelligent conversation with your AI
                assistant.
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {displayMessages.map((message, index) => {
                const isBot = message.is_from_bot;
                const isThinking = message.isThinking;
                const showAvatar =
                  index === 0 ||
                  displayMessages[index - 1]?.is_from_bot !== isBot;

                return (
                  <div
                    key={message.id}
                    className={cn(
                      "flex items-end gap-2 sm:gap-3 group",
                      !isBot ? "flex-row-reverse" : "flex-row",
                      "message-enter", // Animation class
                    )}
                  >
                    {/* Avatar */}
                    <div
                      className={cn(
                        "w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-200",
                        showAvatar ? "opacity-100" : "opacity-0",
                        isBot
                          ? "bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg"
                          : "bg-gradient-to-br from-gray-600 to-gray-700 shadow-lg",
                      )}
                    >
                      {isBot ? (
                        isThinking ? (
                          <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-spin" />
                        ) : (
                          <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                        )
                      ) : (
                        <User className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                      )}
                    </div>

                    {/* Message bubble */}
                    <div
                      className={cn(
                        "max-w-[85%] sm:max-w-[75%] md:max-w-[60%] lg:max-w-[50%] group",
                        !isBot ? "items-end" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "px-3 py-2 sm:px-4 sm:py-3 rounded-2xl shadow-sm relative transition-all duration-200 hover:shadow-md",
                          isBot
                            ? "bg-white border border-gray-200 text-gray-900 rounded-bl-md"
                            : "bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-br-md",
                          isThinking && "animate-pulse",
                        )}
                      >
                        {isThinking ? (
                          <div className="flex items-center gap-2">
                            <div className="flex gap-1">
                              <div
                                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                style={{ animationDelay: "0ms" }}
                              ></div>
                              <div
                                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                style={{ animationDelay: "150ms" }}
                              ></div>
                              <div
                                className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"
                                style={{ animationDelay: "300ms" }}
                              ></div>
                            </div>
                            <span className="text-gray-500 text-xs sm:text-sm">
                              Thinking...
                            </span>
                          </div>
                        ) : (
                          <p className="text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                            {message.content}
                          </p>
                        )}

                        {/* Timestamp */}
                        {!isThinking && (
                          <div
                            className={cn(
                              "flex items-center gap-2 mt-1 sm:mt-2 text-xs opacity-70 transition-opacity group-hover:opacity-100",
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
                        )}

                        {/* Speech bubble tail */}
                        <div
                          className={cn(
                            "absolute bottom-0 w-3 h-3 sm:w-4 sm:h-4 transform",
                            isBot
                              ? "-left-1 sm:-left-2 bg-white border-l border-b border-gray-200 rounded-bl-full rotate-0"
                              : "-right-1 sm:-right-2 bg-gradient-to-br from-blue-600 to-blue-700 rounded-br-full rotate-0",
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
          <div ref={messagesEndRef} className="h-2 sm:h-4" />
        </div>
      </ScrollArea>
    </div>
  );
}
