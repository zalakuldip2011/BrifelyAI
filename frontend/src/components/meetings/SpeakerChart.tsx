"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts'

interface Speaker {
  name: string
  wordCount: number
  talkTimeSeconds: number
  talkRatio?: number
  talkRatioPercent?: number
  sentiment?: string
}

interface SpeakerChartProps {
  speakers: Speaker[]
}

const COLORS = ['#8aacb9', '#97b7c4', '#b1c8d2', '#a3c0cc', '#bed6e1']

export function SpeakerChart({ speakers }: SpeakerChartProps) {
  if (!speakers || speakers.length === 0) {
    return null
  }

  const getRatioPercent = (speaker: Speaker) => {
    if (typeof speaker.talkRatioPercent === 'number') {
      return speaker.talkRatioPercent
    }

    if (typeof speaker.talkRatio === 'number') {
      return speaker.talkRatio <= 1 ? speaker.talkRatio * 100 : speaker.talkRatio
    }

    return 0
  }

  const pieData = speakers.map(s => ({
    name: s.name,
    value: Number(getRatioPercent(s).toFixed(1)),
  }))

  const barData = speakers.map(s => ({
    name: s.name,
    words: s.wordCount,
    minutes: Number((s.talkTimeSeconds / 60).toFixed(1)),
  }))

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <Card className="glass-panel">
        <CardHeader>
          <CardTitle>Talk Time Distribution</CardTitle>
          <CardDescription>Percentage of total speaking time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="glass-panel">
        <CardHeader>
          <CardTitle>Word Count by Speaker</CardTitle>
          <CardDescription>Total words spoken by each participant</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar dataKey="words" fill="#8aacb9" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="glass-panel md:col-span-2">
        <CardHeader>
          <CardTitle>Speaker Analytics Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {speakers.map((speaker, index) => (
              <div key={index} className="p-4 rounded-lg bg-muted/30">
                <h4 className="font-semibold mb-2">{speaker.name}</h4>
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p>Words: <span className="font-medium text-foreground">{speaker.wordCount.toLocaleString()}</span></p>
                  <p>Talk time: <span className="font-medium text-foreground">{(speaker.talkTimeSeconds / 60).toFixed(1)}m</span></p>
                  <p>Ratio: <span className="font-medium text-foreground">{getRatioPercent(speaker).toFixed(1)}%</span></p>
                  {speaker.sentiment && (
                    <p>Sentiment: <span className="font-medium text-foreground capitalize">{speaker.sentiment}</span></p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
