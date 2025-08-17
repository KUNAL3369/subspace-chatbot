import { useState, useRef } from 'react'
import { useMutation } from '@apollo/client'
import { Send, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useUserData } from '@nhost/react'
import { INSERT_MESSAGE_ONE, GET_MESSAGES } from '@/lib/graphql'

interface MessageInputProps {
  chatId?: string
  onMessageSent?: () => void
}

export function MessageInput({ chatId, onMessageSent }: MessageInputProps) {
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const user = useUserData()

  const [insertMessage] = useMutation(INSERT_MESSAGE_ONE, {
    refetchQueries: [{ query: GET_MESSAGES, variables: { chat_id: chatId } }]
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim() || !chatId || isSubmitting) return

    const userMessage = message.trim()
    setMessage('')
    setIsSubmitting(true)

    try {
      // Send user message
      await insertMessage({
        variables: {
          object: {
            content: userMessage,
            role: 'user',
            chat_id: chatId,
            user_id: user?.id
          }
        }
      })

      // Simulate AI response (replace with actual AI integration)
      setTimeout(async () => {
        try {
          await insertMessage({
            variables: {
              object: {
                content: `This is a simulated AI response to: "${userMessage}". In a real implementation, this would be connected to an AI service like OpenAI, Claude, or your preferred LLM.`,
                role: 'assistant',
                chat_id: chatId,
                user_id: user?.id
              }
            }
          })
        } catch (error) {
          console.error('Error sending AI response:', error)
        } finally {
          setIsSubmitting(false)
        }
      }, 1000)

      onMessageSent?.()
    } catch (error) {
      console.error('Error sending message:', error)
      setIsSubmitting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  if (!chatId) {
    return null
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
  )
}
