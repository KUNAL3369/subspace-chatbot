import { useState, useRef, useEffect } from "react";
import { useMutation, useApolloClient } from "@apollo/client";
import { Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUserData } from "@nhost/react";
import { SEND_MESSAGE, GET_MESSAGES } from "@/lib/graphql";
import { cn } from "@/lib/utils";

// Fallback mutation for direct message insertion when sendMessage action is not available
import { gql } from "@apollo/client";

const INSERT_MESSAGE_FALLBACK = gql`
  mutation InsertMessageFallback($object: messages_insert_input!) {
    insert_messages_one(object: $object) {
      id
      content
      is_from_bot
      sender_type
      chat_id
      created_at
      user_id
    }
  }
`;

interface MessageInputProps {
  chatId?: string;
  onMessageSent?: () => void;
}

export function MessageInput({ chatId, onMessageSent }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasNetworkIssues, setHasNetworkIssues] = useState(
    localStorage.getItem("networkIssuesDetected") === "true",
  );
  const [pendingThinkingMessages, setPendingThinkingMessages] = useState<
    Set<string>
  >(new Set());
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const user = useUserData();

  // Listen for network issues events
  useEffect(() => {
    const handleNetworkIssues = () => {
      setHasNetworkIssues(true);
    };

    window.addEventListener("networkIssuesDetected", handleNetworkIssues);
    return () =>
      window.removeEventListener("networkIssuesDetected", handleNetworkIssues);
  }, []);

  const client = useApolloClient();
  const [sendMessage] = useMutation(SEND_MESSAGE);
  const [insertMessageFallback] = useMutation(INSERT_MESSAGE_FALLBACK);

  const addMessageToCache = (messageData: any) => {
    client.cache.updateQuery(
      {
        query: GET_MESSAGES,
        variables: { chat_id: chatId },
      },
      (data) => {
        if (!data) {
          return { messages: [messageData] };
        }

        // Strict duplicate check - don't add if exact same message exists
        const exactDuplicate = data.messages.find(
          (msg: any) => msg.id === messageData.id,
        );

        if (exactDuplicate) {
          return data;
        }

        // For user messages, check for similar content to prevent near-duplicates
        if (!messageData.is_from_bot) {
          const similarUserMessage = data.messages.find(
            (msg: any) =>
              !msg.is_from_bot &&
              msg.content === messageData.content &&
              Math.abs(
                new Date(msg.created_at).getTime() -
                  new Date(messageData.created_at).getTime(),
              ) < 5000,
          );

          if (similarUserMessage) {
            return data;
          }
        }

        // Always append, never replace
        const combinedMessages = [...(data.messages || []), messageData];
        const updatedMessages = [...combinedMessages].sort(
          (a: any, b: any) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );

        // Store in localStorage for persistence
        try {
          localStorage.setItem(
            `chat_messages_${chatId}`,
            JSON.stringify(updatedMessages),
          );
        } catch (error) {
          console.warn("Failed to store message in localStorage:", error);
        }

        return {
          ...data,
          messages: updatedMessages,
        };
      },
    );
  };

  const removeMessageFromCache = (messageId: string) => {
    client.cache.updateQuery(
      {
        query: GET_MESSAGES,
        variables: { chat_id: chatId },
      },
      (data) => {
        if (!data) return data;

        const filteredMessages = data.messages.filter(
          (msg: any) => msg.id !== messageId,
        );

        // Store in localStorage for persistence
        try {
          localStorage.setItem(
            `chat_messages_${chatId}`,
            JSON.stringify(filteredMessages),
          );
        } catch (error) {
          console.warn("Failed to store messages in localStorage:", error);
        }

        return {
          ...data,
          messages: filteredMessages,
        };
      },
    );
  };

  const mergeMessagesPreservingUserMessages = (
    serverMessages: any[],
    cacheMessages: any[],
  ) => {
    // Start with cache messages (which include user messages and thinking indicators)
    // NEVER remove user messages from cache
    const existingMessages = [...cacheMessages];

    // Filter new server messages that don't exist in cache
    const newServerMessages = serverMessages.filter(
      (serverMsg: any) =>
        !existingMessages.find((cacheMsg: any) => cacheMsg.id === serverMsg.id),
    );

    // Create new merged array without mutations
    const mergedMessages = [...existingMessages, ...newServerMessages];

    // Sort in chronological order and return (create new array, don't mutate)
    const sortedMessages = [...mergedMessages].sort(
      (a: any, b: any) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    return sortedMessages;
  };

  // Enhanced polling function with timeout - complements subscription for optimal delivery
  useEffect(() => {
    if (pendingThinkingMessages.size === 0 || !chatId) return;

    let pollCount = 0;
    const maxPolls = 60; // Maximum 30 seconds of polling (60 * 500ms)

    const pollInterval = setInterval(async () => {
      pollCount++;

      try {
        // Get fresh data from server to detect bot replies
        const { data: freshData } = await client.query({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
          fetchPolicy: "network-only",
        });

        if (freshData?.messages) {
          // Get current cache data
          const currentData = client.cache.readQuery({
            query: GET_MESSAGES,
            variables: { chat_id: chatId },
          }) as any;

          const currentMessages = currentData?.messages || [];

          // Find new bot messages that aren't in cache yet
          const newBotMessages = freshData.messages.filter((serverMsg: any) => {
            return (
              serverMsg.is_from_bot &&
              !serverMsg.isThinking &&
              !currentMessages.find(
                (cacheMsg: any) => cacheMsg.id === serverMsg.id,
              )
            );
          });

          // If new bot messages found, update immediately and stop polling
          if (newBotMessages.length > 0) {
            console.log(
              "Polling detected new bot messages - instant update:",
              newBotMessages,
            );

            // Remove thinking indicators immediately
            pendingThinkingMessages.forEach((thinkingId) => {
              removeMessageFromCache(thinkingId);
            });

            // Add new bot messages for instant display
            newBotMessages.forEach((botMessage) => {
              addMessageToCache(botMessage);
            });

            // Clear pending thinking indicators and stop polling
            setPendingThinkingMessages(new Set());
            clearInterval(pollInterval);
            return;
          }
        }

        // Stop polling after maximum attempts or if no pending messages
        if (pollCount >= maxPolls || pendingThinkingMessages.size === 0) {
          console.log(
            "Polling timeout or completed - cleaning up thinking indicators",
          );
          pendingThinkingMessages.forEach((thinkingId) => {
            removeMessageFromCache(thinkingId);
          });
          setPendingThinkingMessages(new Set());
          clearInterval(pollInterval);
        }
      } catch (error) {
        console.warn("Error in bot message polling:", error);
        // Continue polling on error, but respect max attempts
      }
    }, 500); // Poll every 500ms for immediate response

    return () => clearInterval(pollInterval);
  }, [pendingThinkingMessages, chatId, client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !chatId || isSubmitting) return;

    const userMessage = message.trim();

    // IMMEDIATELY reset form and UI state (non-blocking)
    setMessage("");
    setIsSubmitting(false); // Reset immediately for responsive UI

    // STEP 1: INSTANTLY show user message in UI as PERMANENT
    const userMessageData = {
      id: `user-${Date.now()}-${Math.random()}`,
      content: userMessage,
      is_from_bot: false,
      sender_type: "user",
      chat_id: chatId,
      user_id: user?.id,
      created_at: new Date().toISOString(),
      __typename: "messages",
      isTemporary: false, // Keep user messages permanent
    };

    // Add user message to cache immediately (synchronous)
    addMessageToCache(userMessageData);

    // STEP 2: INSTANTLY show a "thinking" indicator for bot response
    const thinkingMessageData = {
      id: `thinking-${Date.now()}`,
      content: "...",
      is_from_bot: true,
      sender_type: "assistant",
      chat_id: chatId,
      user_id: user?.id,
      created_at: new Date(Date.now() + 100).toISOString(), // Slightly after user message
      __typename: "messages",
      isThinking: true, // Special flag to style differently
    };

    // Add thinking indicator immediately (synchronous)
    addMessageToCache(thinkingMessageData);
    setPendingThinkingMessages(
      (prev) => new Set([...prev, thinkingMessageData.id]),
    );

    // Call onMessageSent immediately for responsive UI
    onMessageSent?.();

    // STEP 3: Handle backend operations completely asynchronously (fire-and-forget)
    setTimeout(() => {
      handleBackendOperations(
        userMessage,
        userMessageData.id,
        thinkingMessageData.id,
      );
    }, 0);
  };

  const handleBackendOperations = async (
    userMessage: string,
    userMsgId: string,
    thinkingMsgId: string,
  ) => {
    // Use setTimeout to ensure this runs completely asynchronously
    setTimeout(async () => {
      try {
        if (hasNetworkIssues) {
          await simulateOfflineResponse(userMessage, thinkingMsgId);
          return;
        }

        // Try to send message to backend (non-blocking)
        try {
          console.log("Sending message to backend asynchronously...");
          const response = await sendMessage({
            variables: {
              chat_id: chatId,
              message: userMessage,
            },
          });

          console.log("Backend response received:", response);

          // The subscription and polling mechanisms will detect when the bot reply appears
          // and will automatically remove the thinking indicator and add the real bot message
          // This all happens independently of this function

          console.log(
            "Message sent successfully. Real-time updates will handle bot reply display.",
          );
        } catch (actionError) {
          console.warn("sendMessage action failed:", actionError);

          // Gracefully handle errors without blocking UI
          setTimeout(() => {
            setPendingThinkingMessages((prev) => {
              const newSet = new Set(prev);
              newSet.delete(thinkingMsgId);
              return newSet;
            });
          }, 0);

          if (
            actionError.message?.includes("Failed to fetch") ||
            actionError.networkError?.message?.includes("Failed to fetch")
          ) {
            console.log("Network issues detected, switching to offline mode");
            localStorage.setItem("networkIssuesDetected", "true");
            setHasNetworkIssues(true);
            await simulateOfflineResponse(userMessage, thinkingMsgId);
          } else {
            // Try fallback insertion asynchronously
            setTimeout(() => {
              handleFallbackInsertion(userMessage, thinkingMsgId);
            }, 0);
          }
        }
      } catch (error) {
        console.error("Unexpected error in backend operations:", error);

        // Handle error gracefully without affecting UI
        setTimeout(() => {
          setPendingThinkingMessages((prev) => {
            const newSet = new Set(prev);
            newSet.delete(thinkingMsgId);
            return newSet;
          });

          simulateOfflineResponse(userMessage, thinkingMsgId, true);
        }, 0);
      }
    }, 0); // Execute on next tick to ensure complete async behavior
  };

  const handleFallbackInsertion = async (
    userMessage: string,
    thinkingMsgId: string,
  ) => {
    try {
      // Insert user message to database directly (but keep the UI version as well)
      await insertMessageFallback({
        variables: {
          object: {
            chat_id: chatId,
            content: userMessage,
            is_from_bot: false,
            sender_type: "user",
            user_id: user?.id,
          },
        },
      });

      // Replace thinking indicator with fallback bot response after short delay
      setTimeout(async () => {
        try {
          const botResponse = await insertMessageFallback({
            variables: {
              object: {
                chat_id: chatId,
                content: `I received your message: "${userMessage}"\n\n⚠️ This is a fallback response because the sendMessage action is not configured. Please set up the sendMessage Hasura action for real AI responses.`,
                is_from_bot: true,
                sender_type: "assistant",
                user_id: user?.id,
              },
            },
          });

          // Remove thinking indicator and add real response
          removeMessageFromCache(thinkingMsgId);
          setPendingThinkingMessages((prev) => {
            const newSet = new Set(prev);
            newSet.delete(thinkingMsgId);
            return newSet;
          });

          if (botResponse.data?.insert_messages_one) {
            addMessageToCache(botResponse.data.insert_messages_one);
          }
        } catch (fallbackError) {
          console.error(
            "Fallback bot response insertion failed:",
            fallbackError,
          );
          await simulateOfflineResponse(userMessage, thinkingMsgId, true);
        }
      }, 800);
    } catch (fallbackError) {
      console.error("Fallback user message insertion failed:", fallbackError);
      localStorage.setItem("networkIssuesDetected", "true");
      setHasNetworkIssues(true);
      await simulateOfflineResponse(userMessage, thinkingMsgId, true);
    }
  };

  const simulateOfflineResponse = async (
    userMessage: string,
    thinkingMsgId: string,
    isError = false,
  ) => {
    // Remove this thinking indicator from pending list
    setPendingThinkingMessages((prev) => {
      const newSet = new Set(prev);
      newSet.delete(thinkingMsgId);
      return newSet;
    });

    // User messages remain permanent and visible in the UI

    // Show offline notice if not shown before
    if (!localStorage.getItem("offlineModeNoticeShown")) {
      setTimeout(() => {
        alert(
          isError
            ? "🔌 Connection Error\n\nThe chat is working in offline mode due to connection issues. Messages are visible but won't be saved to the database."
            : "🔌 Offline Mode Active\n\nYour chat is working in offline mode. Messages are visible in the UI but won't be saved to the database.\n\nRefresh the page once your connection is restored.",
        );
      }, 500);
      localStorage.setItem("offlineModeNoticeShown", "true");
    }

    // Replace thinking indicator with simulated response after delay
    setTimeout(() => {
      // Remove thinking indicator
      removeMessageFromCache(thinkingMsgId);

      // Add simulated bot response
      const botResponseData = {
        id: `offline-bot-${Date.now()}`,
        content: `I'm simulating a response to: "${userMessage}"\n\n🔌 This is an offline simulation because your backend is not accessible. Messages are only visible in this session and won't be saved.`,
        is_from_bot: true,
        sender_type: "assistant",
        chat_id: chatId,
        user_id: user?.id,
        created_at: new Date().toISOString(),
        __typename: "messages",
      };

      // Add simulated response to cache
      addMessageToCache(botResponseData);
    }, 1200);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  if (!chatId) {
    return null;
  }

  return (
    <div className="border-t border-gray-200 bg-white p-3 sm:p-4 shadow-lg">
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
        <div className="relative">
          <div className="flex items-end gap-2 sm:gap-3 bg-gray-50 rounded-2xl border border-gray-200 p-2 sm:p-3 transition-all duration-200 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <div className="flex-1 relative">
              <Textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message..."
                className="min-h-[40px] sm:min-h-[44px] max-h-32 resize-none border-0 bg-transparent placeholder:text-gray-500 focus:ring-0 focus:outline-none text-sm sm:text-[15px] leading-relaxed py-2 px-0"
                disabled={isSubmitting}
                rows={1}
                style={{
                  height: "auto",
                  minHeight: "40px",
                }}
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={!message.trim() || isSubmitting}
              className={cn(
                "h-9 w-9 sm:h-10 sm:w-10 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md flex-shrink-0",
                message.trim() && !isSubmitting
                  ? "bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 scale-100"
                  : "bg-gray-300 hover:bg-gray-400 scale-95",
              )}
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
              ) : (
                <Send
                  className={cn(
                    "w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200",
                    message.trim() ? "text-white" : "text-gray-500",
                  )}
                />
              )}
            </Button>
          </div>

          {/* Tips and character count */}
          <div className="flex justify-between items-center mt-2 sm:mt-3 px-1 sm:px-2">
            <div className="hidden sm:flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs">
                  Enter
                </kbd>
                to send
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs">
                  Shift
                </kbd>
                +
                <kbd className="px-1.5 py-0.5 bg-gray-100 border border-gray-300 rounded text-xs">
                  Enter
                </kbd>
                for new line
              </span>
            </div>
            <span
              className={cn(
                "text-xs transition-colors duration-200 ml-auto",
                message.length > 1800
                  ? "text-orange-500"
                  : message.length > 1900
                    ? "text-red-500"
                    : "text-gray-500",
              )}
            >
              {message.length}/2000
            </span>
          </div>
        </div>
      </form>
    </div>
  );
}
