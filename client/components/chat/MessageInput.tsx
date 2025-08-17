import { useState, useRef } from "react";
import { useMutation } from "@apollo/client";
import { Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUserData } from "@nhost/react";
import { INSERT_MESSAGE, GET_MESSAGES } from "@/lib/graphql";

interface MessageInputProps {
  chatId?: string;
  onMessageSent?: () => void;
}

export function MessageInput({ chatId, onMessageSent }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const user = useUserData();

  const [insertMessage] = useMutation(INSERT_MESSAGE, {
    refetchQueries: [{ query: GET_MESSAGES, variables: { chat_id: chatId } }],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !chatId || isSubmitting) return;

    const userMessage = message.trim();
    setMessage("");
    setIsSubmitting(true);

    try {
      // Insert user message directly
      await insertMessage({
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

      // TODO: Add bot response generation here or via backend trigger
      // For now, just inserting the user message

      onMessageSent?.();
    } catch (error) {
      console.error("Error sending message:", error);

      if (error.graphQLErrors) {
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
        console.error("Network error:", JSON.stringify(error.networkError, null, 2));
        if (error.networkError.result) {
          console.error("Network error result:", JSON.stringify(error.networkError.result, null, 2));
        }
      }

      // Show user-friendly error
      const errorMsg = error.graphQLErrors?.[0]?.message || error.networkError?.message || "Unknown error";
      alert(`Failed to send message: ${errorMsg}\n\nPlease check the console for more details.`);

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
    <div className="border-t border-gray-200 bg-white p-4">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
        <div className="flex space-x-3">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your message..."
              className="min-h-[50px] max-h-32 resize-none border-gray-300 focus:border-blue-500 focus:ring-blue-500 pr-12"
              disabled={isSubmitting}
            />
            <div className="absolute right-2 bottom-2">
              <Button
                type="submit"
                size="sm"
                disabled={!message.trim() || isSubmitting}
                className="h-8 w-8 p-0 bg-blue-600 hover:bg-blue-700"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
        <div className="flex justify-between items-center mt-2 text-xs text-gray-500">
          <span>Press Enter to send, Shift+Enter for new line</span>
          <span>{message.length}/2000</span>
        </div>
      </form>
    </div>
  );
}
