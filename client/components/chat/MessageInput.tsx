import { useState, useRef } from "react";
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const user = useUserData();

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
        return {
          ...data,
          messages: [...(data.messages || []), userMessageData],
        };
      },
    );

    // 2. Try backend operations (but don't let them interfere with UI)
    try {
      // First try the sendMessage action
      try {
        console.log("Attempting sendMessage action...");
        const response = await sendMessage({
          variables: {
            chat_id: chatId,
            message: userMessage,
          },
        });

        console.log("sendMessage action succeeded, refreshing messages...");
        // If successful, refresh messages to get server response
        const { data: updatedData } = await client.query({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
          fetchPolicy: 'network-only'
        });

        client.cache.writeQuery({
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
          data: updatedData
        });

      } catch (actionError) {
        console.warn("sendMessage action failed, using fallback:", actionError);

        // Fallback: Insert user message directly (replacing optimistic update with real data)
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
            console.error("Fallback insertion also failed:", fallbackError);
          }
        }, 1000);

        // Show one-time setup notice
        if (!localStorage.getItem('sendMessageNoticeShown')) {
          console.log("Showing sendMessage setup notice");
          setTimeout(() => {
            alert("⚠️ sendMessage action not configured\n\nThe chat is working in fallback mode with simulated responses. For real AI responses, please set up the sendMessage Hasura action in your Nhost console.\n\nSee SENDMESSAGE_SETUP.md for instructions.");
          }, 500);
          localStorage.setItem('sendMessageNoticeShown', 'true');
        }
      }

      onMessageSent?.();
    } catch (error) {
      console.error("Error sending message:", error);
      console.log("Full error object:", JSON.stringify(error, Object.getOwnPropertyNames(error), 2));

      // Check if this is a network connectivity issue
      const isNetworkError = error.message?.includes('Failed to fetch') ||
                           error.networkError?.message?.includes('Failed to fetch') ||
                           !navigator.onLine;

      if (isNetworkError) {
        console.warn("Network connectivity issue detected");

        // Keep the optimistic update in place - fallback should have handled it
        console.log("Fallback mechanism should have handled the message");
        return;
      }

      // For other errors, remove optimistic update
      client.cache.updateQuery(
        {
          query: GET_MESSAGES,
          variables: { chat_id: chatId },
        },
        (data) => {
          if (!data) return data;
          return {
            ...data,
            messages: (data.messages || []).filter(
              (msg) => msg.id !== tempUserMessageId,
            ),
          };
        },
      );

      // Enhanced error logging
      console.log("Error details:");
      console.log("- GraphQL errors:", error.graphQLErrors);
      console.log("- Network error:", error.networkError);
      console.log("- Error message:", error.message);
      console.log("- Error name:", error.name);

      if (error.graphQLErrors && error.graphQLErrors.length > 0) {
        console.error("GraphQL errors:", JSON.stringify(error.graphQLErrors, null, 2));
        error.graphQLErrors.forEach((gqlError, index) => {
          console.error(`GraphQL Error ${index + 1}:`, JSON.stringify({
            message: gqlError.message,
            locations: gqlError.locations,
            path: gqlError.path,
            extensions: gqlError.extensions
          }, null, 2));
        });
      }

      if (error.networkError) {
        console.error("Network error details:", JSON.stringify(error.networkError, null, 2));
        if (error.networkError.result) {
          console.error("Network error result:", JSON.stringify(error.networkError.result, null, 2));
        }
      }

      // Provide more specific error messages
      let errorMsg = "Unknown error";
      if (error.graphQLErrors?.length > 0) {
        errorMsg = error.graphQLErrors[0].message;
      } else if (error.networkError?.message) {
        errorMsg = error.networkError.message;
      } else if (error.message) {
        errorMsg = error.message;
      }

      // Check if sendMessage action doesn't exist
      if (errorMsg.includes("sendMessage") && errorMsg.includes("not found")) {
        alert(`The sendMessage action is not configured in your Hasura backend.\n\nError: ${errorMsg}\n\nPlease set up the sendMessage action in your Nhost console.`);
      } else {
        alert(`Failed to send message: ${errorMsg}\n\nPlease check the console for more details.`);
      }

      setMessage(userMessage); // Restore message on error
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
