"use client"

import { create } from 'zustand'
import { Project, ProjectMember, ProjectStats } from '@/types'
import { projectsApi } from '@/lib/api'

interface ProjectsStore {
  projects: Project[]
  currentProject: Project | null
  currentStats: ProjectStats | null
  members: ProjectMember[]
  isLoading: boolean
  isMembersLoading: boolean
  error: string | null
  fetchProjects: () => Promise<void>
  fetchProject: (id: string) => Promise<void>
  fetchProjectStats: (id: string) => Promise<void>
  fetchProjectMembers: (projectId: string) => Promise<void>
  addProjectMember: (projectId: string, email: string) => Promise<void>
  removeProjectMember: (projectId: string, userId: string) => Promise<void>
  createProject: (data: { name: string; description?: string }) => Promise<Project>
  updateProject: (id: string, data: { name?: string; description?: string }) => Promise<void>
  deleteProject: (id: string) => Promise<void>
  clearError: () => void
}

export const useProjects = create<ProjectsStore>((set, get) => ({
  projects: [],
  currentProject: null,
  currentStats: null,
  members: [],
  isLoading: false,
  isMembersLoading: false,
  error: null,

  fetchProjects: async () => {
    set({ isLoading: true, error: null })
    try {
      const response = await projectsApi.getAll()
      set({ projects: response.data, isLoading: false })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch projects',
        isLoading: false 
      })
    }
  },

  fetchProject: async (id: string) => {
    set({ isLoading: true, error: null })
    try {
      const response = await projectsApi.getById(id)
      set({ currentProject: response.data, isLoading: false, members: [] })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to fetch project',
        isLoading: false 
      })
    }
  },

  fetchProjectStats: async (id: string) => {
    try {
      const response = await projectsApi.getStats(id)
      set({ currentStats: response.data })
    } catch (error) {
      console.error('Failed to fetch project stats:', error)
    }
  },

  fetchProjectMembers: async (projectId: string) => {
    set({ isMembersLoading: true, error: null })
    try {
      const response = await projectsApi.getMembers(projectId)
      set({ members: response.data, isMembersLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch project members',
        isMembersLoading: false,
      })
    }
  },

  addProjectMember: async (projectId: string, email: string) => {
    set({ isMembersLoading: true, error: null })
    try {
      await projectsApi.addMember(projectId, email)
      set({ isMembersLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to add project member',
        isMembersLoading: false,
      })
      throw error
    }
  },

  removeProjectMember: async (projectId: string, userId: string) => {
    set({ isMembersLoading: true, error: null })
    try {
      await projectsApi.removeMember(projectId, userId)
      const members = get().members.filter((member) => member.userId !== userId)
      set({ members, isMembersLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to remove project member',
        isMembersLoading: false,
      })
      throw error
    }
  },

  createProject: async (data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await projectsApi.create(data)
      const projects = get().projects
      set({ 
        projects: [response.data, ...projects],
        isLoading: false 
      })
      return response.data
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to create project',
        isLoading: false 
      })
      throw error
    }
  },

  updateProject: async (id, data) => {
    set({ isLoading: true, error: null })
    try {
      const response = await projectsApi.update(id, data)
      const projects = get().projects.map(p => 
        p.id === id ? response.data : p
      )
      set({ 
        projects,
        currentProject: response.data,
        isLoading: false 
      })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to update project',
        isLoading: false 
      })
      throw error
    }
  },

  deleteProject: async (id) => {
    set({ isLoading: true, error: null })
    try {
      await projectsApi.delete(id)
      const projects = get().projects.filter(p => p.id !== id)
      set({ 
        projects,
        currentProject: null,
        isLoading: false 
      })
    } catch (error) {
      set({ 
        error: error instanceof Error ? error.message : 'Failed to delete project',
        isLoading: false 
      })
      throw error
    }
  },

  clearError: () => set({ error: null }),
}))
