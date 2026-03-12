"use client"

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { Loader2, Send, Sparkles } from 'lucide-react'

interface AskAssistantProps {
  projectId: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
}

export function AskAssistant({ projectId }: AskAssistantProps) {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!question.trim() || loading) return

    const userMessage: Message = { role: 'user', content: question }
    setMessages(prev => [...prev, userMessage])
    setQuestion('')
    setLoading(true)

    try {
      const response = await api.get<{ 
        query: string
        results: { id: string; type: string; content: string; similarity: number }[]
        count: number
      }>(
        `/knowledge/search?projectId=${projectId}&query=${encodeURIComponent(question)}`
      )

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.data.results && response.data.results.length > 0
          ? `Based on your project history: ${response.data.results[0].content}`
          : "I couldn't find specific information about that in your project history."
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      console.error('Ask assistant error:', error)
      const errorMessage: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error while searching your project knowledge.'
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="glass-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          AI Assistant
        </CardTitle>
        <CardDescription>
          Ask questions about this project based on meeting history
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Messages */}
          {messages.length > 0 && (
            <div className="space-y-3 max-h-[400px] overflow-y-auto mb-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-lg ${
                    msg.role === 'user'
                      ? 'bg-primary/10 ml-8'
                      : 'bg-muted/50 mr-8'
                  }`}
                >
                  <p className="text-sm font-medium mb-1 capitalize">
                    {msg.role === 'user' ? 'You' : 'AI Assistant'}
                  </p>
                  <p className="text-sm">{msg.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* Input */}
          <form onSubmit={handleAsk} className="flex gap-2">
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about decisions, action items, or meeting insights..."
              disabled={loading}
              className="flex-1"
            />
            <Button type="submit" disabled={loading || !question.trim()}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>

          {/* Suggestions */}
          {messages.length === 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Try asking:</p>
              <div className="grid gap-2">
                {[
                  'What decisions have been made in this project?',
                  'What are the pending action items?',
                  'Summarize the key risks discussed',
                ].map((suggestion, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setQuestion(suggestion)}
                    className="text-left text-sm p-2 rounded-md hover:bg-muted/50 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
