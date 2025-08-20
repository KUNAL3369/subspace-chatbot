import { useState, useRef, useEffect } from "react";
import { useMutation, useApolloClient } from "@apollo/client";
import { Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUserData } from "@nhost/react";
import { SEND_MESSAGE, GET_MESSAGES } from "@/lib/graphql";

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
import { cn } from "@/lib/utils";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !chatId || isSubmitting) return;

    const userMessage = message.trim();
    setMessage("");
    setIsSubmitting(true);

    // Generate temporary ID for optimistic update
    const tempUserMessageId = `temp-user-${Date.now()}`;

    // 1. Immediately show user message optimistically (this always happens first)
    const userMessageData = {
      id: tempUserMessageId,
      content: userMessage,
      is_from_bot: false,
      sender_type: "user",
      chat_id: chatId,
      user_id: user?.id,
      created_at: new Date().toISOString(),
      __typename: "messages",
    };

    // Update Apollo cache to show user message immediately
    client.cache.updateQuery(
      {
        query: GET_MESSAGES,
        variables: { chat_id: chatId },
      },
      (data) => {
        if (!data) return data;
        const updatedMessages = [...(data.messages || []), userMessageData];

        // Also store in localStorage immediately for persistence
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

    // 2. Try backend operations (but don't let them interfere with UI)
    try {
      if (hasNetworkIssues) {
        console.log("Using offline mode due to persistent network issues");
        // Use offline simulation mode
        await simulateOfflineMode(userMessage, tempUserMessageId);
      } else {
        // Try normal backend operations
        try {
          console.log("Attempting sendMessage action...");
          const response = await sendMessage({
            variables: {
              chat_id: chatId,
              message: userMessage,
            },
          });

          console.log("sendMessage action succeeded, refreshing messages...");
          // If successful, refresh messages to get server response but preserve user message
          const { data: updatedData } = await client.query({
            query: GET_MESSAGES,
            variables: { chat_id: chatId },
            fetchPolicy: "network-only",
          });

          // Merge server data with our optimistic user message to ensure it persists
          if (updatedData?.messages) {
            const hasUserMessage = updatedData.messages.some(
              (msg: any) =>
                msg.content === userMessage && msg.sender_type === "user",
            );

            // If server doesn't have our user message yet, keep our optimistic one
            const finalMessages = hasUserMessage
              ? updatedData.messages
              : [
                  ...updatedData.messages.filter(
                    (msg: any) => msg.id !== tempUserMessageId,
                  ),
                  userMessageData,
                  ...updatedData.messages.filter(
                    (msg: any) => msg.created_at > userMessageData.created_at,
                  ),
                ].sort(
                  (a: any, b: any) =>
                    new Date(a.created_at).getTime() -
                    new Date(b.created_at).getTime(),
                );

            client.cache.writeQuery({
              query: GET_MESSAGES,
              variables: { chat_id: chatId },
              data: { ...updatedData, messages: finalMessages },
            });
          } else {
            client.cache.writeQuery({
              query: GET_MESSAGES,
              variables: { chat_id: chatId },
              data: updatedData,
            });
          }
        } catch (actionError) {
          console.warn("sendMessage action failed:", actionError);

          // Check if this is a persistent network issue
          if (
            actionError.message?.includes("Failed to fetch") ||
            actionError.networkError?.message?.includes("Failed to fetch")
          ) {
            console.log(
              "Detected persistent network issues, switching to offline mode",
            );
            localStorage.setItem("networkIssuesDetected", "true");
            await simulateOfflineMode(userMessage, tempUserMessageId);
          } else {
            // Try fallback database insertion
            try {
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

              // Simulate bot response after a short delay
              setTimeout(async () => {
                try {
                  await insertMessageFallback({
                    variables: {
                      object: {
                        chat_id: chatId,
                        content: `I'm a simulated response to: "${userMessage}"\n\n⚠️ This is a fallback response because the sendMessage action is not configured. Please set up the sendMessage Hasura action for real AI responses.`,
                        is_from_bot: true,
                        sender_type: "assistant",
                        user_id: user?.id,
                      },
                    },
                  });
                } catch (fallbackError) {
                  console.error(
                    "Fallback insertion also failed:",
                    fallbackError,
                  );
                  // If database insert also fails, switch to offline mode
                  localStorage.setItem("networkIssuesDetected", "true");
                  await simulateOfflineMode(
                    userMessage,
                    tempUserMessageId,
                    true,
                  );
                }
              }, 1000);
            } catch (fallbackError) {
              console.error(
                "Fallback insertion failed, switching to offline mode:",
                fallbackError,
              );
              localStorage.setItem("networkIssuesDetected", "true");
              await simulateOfflineMode(userMessage, tempUserMessageId, true);
            }
          }

          // Show one-time setup notice
          if (!localStorage.getItem("sendMessageNoticeShown")) {
            console.log("Showing sendMessage setup notice");
            setTimeout(() => {
              alert(
                "⚠️ Backend connection issues\n\nThe chat is working in offline simulation mode. Your messages are visible but won't be saved to the database.\n\nTo fix this, ensure your Nhost backend is accessible and the sendMessage action is configured.",
              );
            }, 500);
            localStorage.setItem("sendMessageNoticeShown", "true");
          }
        }
      }

      onMessageSent?.();

      // Helper function for offline simulation
      async function simulateOfflineMode(
        message: string,
        tempId: string,
        isDelayed = false,
      ) {
        console.log("Running in offline simulation mode");

        if (!isDelayed) {
          // Show notice about offline mode
          if (!localStorage.getItem("offlineModeNoticeShown")) {
            setTimeout(() => {
              alert(
                "🔌 Offline Mode Active\n\nYour chat is working in offline mode due to network connectivity issues. Messages are visible in the UI but won't be saved to the database.\n\nRefresh the page once your network connection is restored.",
              );
            }, 500);
            localStorage.setItem("offlineModeNoticeShown", "true");
          }
        }

        // Simulate bot response after delay
        setTimeout(() => {
          const botResponse = {
            id: `offline-bot-${Date.now()}`,
            content: `I'm simulating a response to: "${message}"\n\n🔌 This is an offline simulation mode because your backend is not accessible. Messages are only visible in this session and won't be saved.`,
            is_from_bot: true,
            sender_type: "assistant",
            chat_id: chatId,
            user_id: user?.id,
            created_at: new Date().toISOString(),
            __typename: "messages",
          };

          // Add bot response to cache
          client.cache.updateQuery(
            {
              query: GET_MESSAGES,
              variables: { chat_id: chatId },
            },
            (data) => {
              if (!data) return data;
              return {
                ...data,
                messages: [...(data.messages || []), botResponse],
              };
            },
          );
        }, 1000);
      }
    } catch (error) {
      console.error("Unexpected error in message handling:", error);

      // This shouldn't happen since we've handled errors in the inner try-catch
      // But if it does, just log it and let the optimistic update remain
      console.log(
        "User message should still be visible due to optimistic update",
      );

      // Don't restore the message since optimistic update should be showing it
      // setMessage(userMessage);
    } finally {
      setIsSubmitting(false);
    }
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
    <div className="border-t border-gray-200 bg-white p-4 shadow-lg">
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
        <div className="relative">
          <div className="flex items-end gap-3 bg-gray-50 rounded-2xl border border-gray-200 p-3 transition-all duration-200 focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <div className="flex-1 relative">
              <Textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message..."
                className="min-h-[44px] max-h-32 resize-none border-0 bg-transparent placeholder:text-gray-500 focus:ring-0 focus:outline-none text-[15px] leading-relaxed py-2 px-0"
                disabled={isSubmitting}
                rows={1}
                style={{
                  height: "auto",
                  minHeight: "44px",
                }}
              />
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={!message.trim() || isSubmitting}
              className={cn(
                "h-10 w-10 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md flex-shrink-0",
                message.trim() && !isSubmitting
                  ? "bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 scale-100"
                  : "bg-gray-300 hover:bg-gray-400 scale-95",
              )}
            >
              {isSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send
                  className={cn(
                    "w-5 h-5 transition-transform duration-200",
                    message.trim() ? "text-white" : "text-gray-500",
                  )}
                />
              )}
            </Button>
          </div>

          {/* Tips and character count */}
          <div className="flex justify-between items-center mt-3 px-2">
            <div className="flex items-center gap-4 text-xs text-gray-500">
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
                "text-xs transition-colors duration-200",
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
