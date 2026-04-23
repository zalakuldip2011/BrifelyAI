/**
 * Embedding Service Tests
 * Verifies embedding generation, RAG retrieval, and chunk storage flow.
 */

const mockEmbeddingsCreate = jest.fn()

const mockPrismaClientInstance = {
  embedding: {
    create: jest.fn(),
    findMany: jest.fn(),
    deleteMany: jest.fn(),
  },
  $executeRaw: jest.fn(),
  $queryRaw: jest.fn(),
}

jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    embeddings: {
      create: mockEmbeddingsCreate,
    },
  })),
}))

jest.mock('@prisma/client', () => {
  class PrismaClient {
    constructor() {
      return mockPrismaClientInstance
    }
  }

  return {
    PrismaClient,
    Prisma: {
      sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
    },
  }
})

jest.mock('../../utils/chunker', () => ({
  chunkTranscript: jest.fn(),
}))

jest.mock('../../config/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}))

import { embeddingService } from '../../services/embedding.service'
import { chunkTranscript } from '../../utils/chunker'

const mockChunkTranscript = chunkTranscript as jest.MockedFunction<typeof chunkTranscript>

describe('EmbeddingService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockEmbeddingsCreate.mockResolvedValue({
      data: [{ embedding: [1, 0, 0] }],
    })
    mockPrismaClientInstance.embedding.create.mockResolvedValue({ id: 'emb-1' })
    mockPrismaClientInstance.embedding.findMany.mockResolvedValue([])
    mockPrismaClientInstance.embedding.deleteMany.mockResolvedValue({ count: 0 })
    mockPrismaClientInstance.$executeRaw.mockResolvedValue(1)
    mockPrismaClientInstance.$queryRaw.mockResolvedValue([])
  })

  it('generates embedding and truncates overly long input', async () => {
    const longText = 'a'.repeat(9000)

    const vector = await embeddingService.generateEmbedding(longText)

    expect(vector).toEqual([1, 0, 0])
    expect(mockEmbeddingsCreate).toHaveBeenCalledTimes(1)
    const arg = mockEmbeddingsCreate.mock.calls[0][0]
    expect(arg.model).toBe('text-embedding-3-small')
    expect(arg.input).toHaveLength(8000)
  })

  it('searches embeddings and returns highest similarity first', async () => {
    mockEmbeddingsCreate.mockResolvedValueOnce({
      data: [{ embedding: [1, 0] }],
    })
    mockPrismaClientInstance.embedding.findMany.mockResolvedValue([
      { id: 'a', content: 'alpha', referenceType: 'summary', referenceId: 'm1', vector: [1, 0] },
      { id: 'b', content: 'beta', referenceType: 'summary', referenceId: 'm2', vector: [0, 1] },
      { id: 'c', content: 'gamma', referenceType: 'action', referenceId: 'a1', vector: [0.8, 0.2] },
    ])

    const results = await embeddingService.searchSimilar('project-1', 'what was decided?', 2)

    expect(results).toHaveLength(2)
    expect(results[0].id).toBe('a')
    expect(results[1].id).toBe('c')
    expect(mockPrismaClientInstance.embedding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { projectId: 'project-1' } })
    )
  })

  it('stores transcript chunks in DB and returns stored count', async () => {
    mockChunkTranscript.mockReturnValue([
      { meetingId: 'meeting-1', projectId: 'project-1', chunkIndex: 0, content: 'first chunk' },
      { meetingId: 'meeting-1', projectId: 'project-1', chunkIndex: 1, content: 'second chunk' },
    ] as any)

    mockEmbeddingsCreate
      .mockResolvedValueOnce({ data: [{ embedding: [1, 0, 0] }] })
      .mockResolvedValueOnce({ data: [{ embedding: [0, 1, 0] }] })

    const deleteSpy = jest.spyOn(embeddingService, 'deleteChunks').mockResolvedValue(undefined)

    const stored = await embeddingService.embedTranscriptChunks('meeting-1', 'project-1', 'transcript text')

    expect(stored).toBe(2)
    expect(deleteSpy).toHaveBeenCalledWith('meeting-1')
    expect(mockPrismaClientInstance.$executeRaw).toHaveBeenCalledTimes(2)
  })

  it('searches stored chunks, filters invalid vectors, and returns nearest first', async () => {
    mockEmbeddingsCreate.mockResolvedValueOnce({
      data: [{ embedding: [1, 0] }],
    })

    mockPrismaClientInstance.$queryRaw.mockResolvedValue([
      { content: 'strong match', meetingId: 'm1', chunkIndex: 0, embedding: [1, 0] },
      { content: 'weak match', meetingId: 'm2', chunkIndex: 1, embedding: [0, 1] },
      { content: 'invalid vector', meetingId: 'm3', chunkIndex: 2, embedding: [1, 0, 0] },
    ])

    const results = await embeddingService.searchChunks('project-1', 'topic', 2)

    expect(results).toHaveLength(2)
    expect(results[0].content).toBe('strong match')
    expect(results[1].content).toBe('weak match')
  })

  it('builds relevant context from chunks and legacy embeddings', async () => {
    const chunkSpy = jest.spyOn(embeddingService, 'searchChunks').mockResolvedValue([
      { content: 'chunk context text', meetingId: 'meeting-9', chunkIndex: 2, distance: 0.1 },
    ])
    const similarSpy = jest.spyOn(embeddingService, 'searchSimilar').mockResolvedValue([
      {
        id: 'emb-1',
        content: 'summary context text',
        referenceType: 'summary',
        referenceId: 'meeting-9',
        similarity: 0.85,
      },
    ])

    const context = await embeddingService.getRelevantContext('project-1', 'what happened last sprint?', 5)

    expect(chunkSpy).toHaveBeenCalled()
    expect(similarSpy).toHaveBeenCalled()
    expect(context).toContain('[TRANSCRIPT CHUNK, meeting: meeting-9]')
    expect(context).toContain('[SUMMARY, relevance: 85%]')
  })
})
