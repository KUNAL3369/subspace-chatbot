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
  const [pendingThinkingMessages, setPendingThinkingMessages] = useState<Set<string>>(new Set());
  const [temporaryUserMessages, setTemporaryUserMessages] = useState<Set<string>>(new Set());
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
        if (!data) return { messages: [messageData] };
        
        // Check if message already exists to avoid duplicates
        const existingMessage = data.messages.find((msg: any) => 
          msg.id === messageData.id || 
          (msg.content === messageData.content && 
           msg.sender_type === messageData.sender_type &&
           Math.abs(new Date(msg.created_at).getTime() - new Date(messageData.created_at).getTime()) < 1000)
        );
        
        if (existingMessage) {
          return data;
        }

        const updatedMessages = [...(data.messages || []), messageData].sort(
          (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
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
        
        const filteredMessages = data.messages.filter((msg: any) => msg.id !== messageId);
        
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

  const mergeMessagesPreservingTemporaryMessages = (serverMessages: any[], cacheMessages: any[]) => {
    // Start with cache messages (which include temporary user messages and thinking indicators)
    const mergedMessages = [...cacheMessages];
    
    // Add any new server messages that aren't already in the cache
    serverMessages.forEach((serverMsg: any) => {
      const existsInCache = mergedMessages.find((cacheMsg: any) => 
        cacheMsg.id === serverMsg.id ||
        (cacheMsg.content === serverMsg.content && 
         cacheMsg.sender_type === serverMsg.sender_type &&
         Math.abs(new Date(cacheMsg.created_at).getTime() - new Date(serverMsg.created_at).getTime()) < 5000)
      );
      
      if (!existsInCache) {
        mergedMessages.push(serverMsg);
      }
    });

    // Check if any temporary user messages are now confirmed by the server
    const confirmedTemporaryMessages = new Set<string>();
    temporaryUserMessages.forEach(tempId => {
      const tempMessage = mergedMessages.find(msg => msg.id === tempId);
      if (tempMessage) {
        // Check if server now has this message (not temporary)
        const serverHasMessage = serverMessages.find(serverMsg => 
          serverMsg.content === tempMessage.content && 
          serverMsg.sender_type === 'user' &&
          !serverMsg.isTemporary
        );
        
        if (serverHasMessage) {
          // Remove temporary version since server has confirmed it
          confirmedTemporaryMessages.add(tempId);
        }
      }
    });

    // Remove confirmed temporary messages from cache
    const finalMessages = mergedMessages.filter(msg => 
      !confirmedTemporaryMessages.has(msg.id)
    );

    // Update temporary user messages state
    setTemporaryUserMessages(prev => {
      const newSet = new Set(prev);
      confirmedTemporaryMessages.forEach(id => newSet.delete(id));
      return newSet;
    });

    // Sort in chronological order
    return finalMessages.sort(
      (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  };

  // Polling function to check for new bot messages and remove thinking indicators
  useEffect(() => {
    if (pendingThinkingMessages.size === 0 || !chatId) return;

    const pollInterval = setInterval(async () => {
      try {
        // Get fresh data from server to see if bot reply appeared
        const { data: freshData } = await client.query({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
          fetchPolicy: "network-only",
        });

        if (freshData?.messages) {
          // Get current cache data (includes temporary user messages and thinking indicators)
          const currentData = client.cache.readQuery({
            query: GET_MESSAGES,
            variables: { chat_id: chatId },
          }) as any;

          const currentMessages = currentData?.messages || [];
          
          // Find new bot messages from server that we don't have in cache yet
          const newBotMessages = freshData.messages.filter((serverMsg: any) => {
            return serverMsg.is_from_bot && 
                   !serverMsg.isThinking &&
                   !currentMessages.find((cacheMsg: any) => 
                     cacheMsg.id === serverMsg.id ||
                     (cacheMsg.content === serverMsg.content && 
                      cacheMsg.sender_type === serverMsg.sender_type &&
                      Math.abs(new Date(cacheMsg.created_at).getTime() - new Date(serverMsg.created_at).getTime()) < 5000)
                   );
          });

          // If we found new bot messages, merge them properly while preserving temporary messages
          if (newBotMessages.length > 0) {
            console.log("Found new bot messages from database:", newBotMessages);
            
            // Remove thinking indicators from current messages
            const messagesWithoutThinking = currentMessages.filter((msg: any) => 
              !pendingThinkingMessages.has(msg.id)
            );

            // Merge server messages with cache messages, preserving temporary user messages
            const mergedMessages = mergeMessagesPreservingTemporaryMessages(
              freshData.messages, 
              messagesWithoutThinking
            );

            // Update cache with merged messages
            client.cache.writeQuery({
              query: GET_MESSAGES,
              variables: { chat_id: chatId },
              data: { messages: mergedMessages },
            });

            // Update localStorage
            try {
              localStorage.setItem(
                `chat_messages_${chatId}`,
                JSON.stringify(mergedMessages),
              );
            } catch (error) {
              console.warn("Failed to store messages in localStorage:", error);
            }

            // Clear pending thinking messages
            setPendingThinkingMessages(new Set());
          }
        }
      } catch (error) {
        console.warn("Error polling for bot messages:", error);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(pollInterval);
  }, [pendingThinkingMessages, temporaryUserMessages, chatId, client]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !chatId || isSubmitting) return;

    const userMessage = message.trim();
    setMessage("");
    setIsSubmitting(true);

    // STEP 1: IMMEDIATELY show user message in UI as TEMPORARY
    const userMessageData = {
      id: `temp-user-${Date.now()}-${Math.random()}`,
      content: userMessage,
      is_from_bot: false,
      sender_type: "user",
      chat_id: chatId,
      user_id: user?.id,
      created_at: new Date().toISOString(),
      __typename: "messages",
      isTemporary: true, // Mark as temporary until server confirms
    };

    // Add temporary user message to cache immediately
    addMessageToCache(userMessageData);
    
    // Track this as a temporary user message
    setTemporaryUserMessages(prev => new Set([...prev, userMessageData.id]));

    // STEP 2: IMMEDIATELY show a "thinking" indicator for bot response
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

    // Add thinking indicator immediately and track it
    addMessageToCache(thinkingMessageData);
    setPendingThinkingMessages(prev => new Set([...prev, thinkingMessageData.id]));

    // STEP 3: Handle backend operations asynchronously (this doesn't block UI updates)
    handleBackendOperations(userMessage, userMessageData.id, thinkingMessageData.id);

    // Reset form state immediately
    setIsSubmitting(false);
    onMessageSent?.();
  };

  const handleBackendOperations = async (userMessage: string, userMsgId: string, thinkingMsgId: string) => {
    try {
      if (hasNetworkIssues) {
        await simulateOfflineResponse(userMessage, thinkingMsgId, userMsgId);
        return;
      }

      // Try to send message to backend
      try {
        console.log("Sending message to backend...");
        const response = await sendMessage({
          variables: {
            chat_id: chatId,
            message: userMessage,
          },
        });

        console.log("Backend response received:", response);
        
        // The polling mechanism will detect when the bot reply appears in the database
        // and will automatically remove the thinking indicator and add the real bot message
        // It will also handle removing temporary user messages once confirmed
        
        console.log("Message sent successfully. Waiting for bot reply to appear in database via subscription/polling...");

      } catch (actionError) {
        console.warn("sendMessage action failed:", actionError);
        
        // Remove this thinking indicator from pending list since sendMessage failed
        setPendingThinkingMessages(prev => {
          const newSet = new Set(prev);
          newSet.delete(thinkingMsgId);
          return newSet;
        });
        
        if (
          actionError.message?.includes("Failed to fetch") ||
          actionError.networkError?.message?.includes("Failed to fetch")
        ) {
          console.log("Network issues detected, switching to offline mode");
          localStorage.setItem("networkIssuesDetected", "true");
          setHasNetworkIssues(true);
          await simulateOfflineResponse(userMessage, thinkingMsgId, userMsgId);
        } else {
          // Try fallback insertion
          await handleFallbackInsertion(userMessage, thinkingMsgId, userMsgId);
        }
      }
    } catch (error) {
      console.error("Unexpected error in backend operations:", error);
      
      // Remove this thinking indicator from pending list
      setPendingThinkingMessages(prev => {
        const newSet = new Set(prev);
        newSet.delete(thinkingMsgId);
        return newSet;
      });
      
      await simulateOfflineResponse(userMessage, thinkingMsgId, userMsgId, true);
    }
  };

  const handleFallbackInsertion = async (userMessage: string, thinkingMsgId: string, userMsgId: string) => {
    try {
      // Insert user message to database directly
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

      // Remove temporary user message since we inserted it to database
      removeMessageFromCache(userMsgId);
      setTemporaryUserMessages(prev => {
        const newSet = new Set(prev);
        newSet.delete(userMsgId);
        return newSet;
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
          setPendingThinkingMessages(prev => {
            const newSet = new Set(prev);
            newSet.delete(thinkingMsgId);
            return newSet;
          });
          
          if (botResponse.data?.insert_messages_one) {
            addMessageToCache(botResponse.data.insert_messages_one);
          }

        } catch (fallbackError) {
          console.error("Fallback bot response insertion failed:", fallbackError);
          await simulateOfflineResponse(userMessage, thinkingMsgId, userMsgId, true);
        }
      }, 800);

    } catch (fallbackError) {
      console.error("Fallback user message insertion failed:", fallbackError);
      localStorage.setItem("networkIssuesDetected", "true");
      setHasNetworkIssues(true);
      await simulateOfflineResponse(userMessage, thinkingMsgId, userMsgId, true);
    }
  };

  const simulateOfflineResponse = async (userMessage: string, thinkingMsgId: string, userMsgId: string, isError = false) => {
    // Remove this thinking indicator from pending list
    setPendingThinkingMessages(prev => {
      const newSet = new Set(prev);
      newSet.delete(thinkingMsgId);
      return newSet;
    });

    // Keep temporary user message since we're offline (don't remove it)
    // It will remain as temporary until connection is restored

    // Show offline notice if not shown before
    if (!localStorage.getItem("offlineModeNoticeShown")) {
      setTimeout(() => {
        alert(
          isError 
            ? "🔌 Connection Error\n\nThe chat is working in offline mode due to connection issues. Messages are visible but won't be saved to the database."
            : "🔌 Offline Mode Active\n\nYour chat is working in offline mode. Messages are visible in the UI but won't be saved to the database.\n\nRefresh the page once your connection is restored."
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
