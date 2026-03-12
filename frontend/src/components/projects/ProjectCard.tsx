"use client"

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Project } from '@/types'
import { FolderKanban, Video, Calendar } from 'lucide-react'

interface ProjectCardProps {
  project: Project
  index: number
}

export function ProjectCard({ project, index }: ProjectCardProps) {
  const meetingCount = project._count?.meetings || 0
  const createdDate = new Date(project.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <Link 
      href={`/projects/${project.id}`}
      aria-label={`View project: ${project.name}, ${meetingCount} meetings, created ${createdDate}`}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: index * 0.1 }}
        whileHover={{ y: -4, scale: 1.01 }}
      >
        <Card className="glass-panel cursor-pointer hover:shadow-2xl transition-all group">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                <FolderKanban className="w-6 h-6 text-[#1e3747]" />
              </div>
            </div>
            <CardTitle className="text-lg mt-3">{project.name}</CardTitle>
            {project.description && (
              <CardDescription className="line-clamp-2">
                {project.description}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Video className="w-4 h-4" aria-hidden="true" />
                <span>{meetingCount} meeting{meetingCount !== 1 ? 's' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>{createdDate}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </Link>
  )
}
