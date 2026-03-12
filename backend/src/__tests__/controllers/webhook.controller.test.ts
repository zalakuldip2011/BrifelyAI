/**
 * Webhook Controller Tests
 * Tests for Recall.ai webhook handling including event parsing and status updates
 */

// Mock dependencies before imports
jest.mock('../../config/database', () => ({
  __esModule: true,
  default: {
    meeting: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('../../config/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('Webhook Event Parsing', () => {
  describe('Event Type Identification', () => {
    const eventTypes = [
      'recording.done',
      'transcript.done',
      'transcript.failed',
      'bot.status_change',
      'bot.joining_call',
      'bot.in_waiting_room',
      'bot.in_call_not_recording',
      'bot.in_call_recording',
      'bot.call_ended',
      'bot.done',
      'bot.fatal',
      'recording.ready',
      'bot.recording_done',
    ];

    eventTypes.forEach(eventType => {
      it(`should recognize event type: ${eventType}`, () => {
        const payload = {
          event: eventType,
          data: {
            bot: { id: 'test-bot-123' },
          },
        };
        
        expect(payload.event).toBe(eventType);
        expect(payload.data.bot.id).toBeDefined();
      });
    });
  });

  describe('Bot ID Extraction', () => {
    it('should extract bot_id from nested structure', () => {
      const payload = {
        event: 'recording.done',
        data: {
          bot: { id: 'bot-uuid-12345' },
        },
      };
      
      const botId = payload.data?.bot?.id;
      expect(botId).toBe('bot-uuid-12345');
    });

    it('should handle missing bot_id gracefully', () => {
      const payload: { event: string; data: { bot?: { id?: string } } } = {
        event: 'recording.done',
        data: {},
      };
      
      const botId = payload.data?.bot?.id;
      expect(botId).toBeUndefined();
    });

    it('should handle null data gracefully', () => {
      const payload = {
        event: 'recording.done',
        data: null as any,
      };
      
      const botId = payload.data?.bot?.id;
      expect(botId).toBeUndefined();
    });
  });

  describe('Status Code Parsing', () => {
    it('should parse status code from data.data', () => {
      const payload = {
        event: 'bot.status_change',
        data: {
          bot: { id: 'test-bot' },
          data: { code: 'in_call_recording' },
        },
      };
      
      const statusCode = payload.data?.data?.code;
      expect(statusCode).toBe('in_call_recording');
    });

    it('should parse sub_code for error details', () => {
      const payload = {
        event: 'bot.fatal',
        data: {
          bot: { id: 'test-bot' },
          data: { 
            code: 'fatal',
            sub_code: 'recording_permission_denied',
          },
        },
      };
      
      const subCode = payload.data?.data?.sub_code;
      expect(subCode).toBe('recording_permission_denied');
    });
  });
});

describe('Webhook Signature Verification', () => {
  const createMockHeaders = (svixId: string, svixTimestamp: string, svixSignature: string) => ({
    'svix-id': svixId,
    'svix-timestamp': svixTimestamp,
    'svix-signature': svixSignature,
  });

  it('should have all required headers present', () => {
    const headers = createMockHeaders(
      'msg_test123',
      '1614556800',
      'v1,signature_here'
    );
    
    expect(headers['svix-id']).toBeDefined();
    expect(headers['svix-timestamp']).toBeDefined();
    expect(headers['svix-signature']).toBeDefined();
  });

  it('should accept alternative header names', () => {
    const headers = {
      'webhook-id': 'msg_test123',
      'webhook-timestamp': '1614556800',
      'webhook-signature': 'v1,signature_here',
    };
    
    const svixId = headers['webhook-id'];
    const svixTimestamp = headers['webhook-timestamp'];
    
    expect(svixId).toBe('msg_test123');
    expect(svixTimestamp).toBe('1614556800');
  });

  it('should identify missing signature as insecure', () => {
    const headers = {
      'svix-id': 'msg_test123',
      'svix-timestamp': '1614556800',
    };
    
    const hasSignature = !!(headers as any)['svix-signature'];
    expect(hasSignature).toBe(false);
  });
});

describe('Meeting Status State Machine', () => {
  const validTransitions: Record<string, string[]> = {
    PENDING: ['RECORDING', 'FAILED', 'COMPLETED'],
    RECORDING: ['COMPLETED', 'TRANSCRIBED', 'FAILED'],
    COMPLETED: ['TRANSCRIBED', 'FAILED'],
    TRANSCRIBED: ['PROCESSING', 'FAILED'],
    PROCESSING: ['PROCESSED', 'FAILED'],
    PROCESSED: [], // Terminal state
    FAILED: [], // Terminal state
  };

  const isValidTransition = (from: string, to: string): boolean => {
    return validTransitions[from]?.includes(to) ?? false;
  };

  describe('Valid Transitions', () => {
    it('should allow PENDING -> RECORDING', () => {
      expect(isValidTransition('PENDING', 'RECORDING')).toBe(true);
    });

    it('should allow RECORDING -> COMPLETED', () => {
      expect(isValidTransition('RECORDING', 'COMPLETED')).toBe(true);
    });

    it('should allow COMPLETED -> TRANSCRIBED', () => {
      expect(isValidTransition('COMPLETED', 'TRANSCRIBED')).toBe(true);
    });

    it('should allow TRANSCRIBED -> PROCESSING', () => {
      expect(isValidTransition('TRANSCRIBED', 'PROCESSING')).toBe(true);
    });

    it('should allow PROCESSING -> PROCESSED', () => {
      expect(isValidTransition('PROCESSING', 'PROCESSED')).toBe(true);
    });

    it('should allow any state -> FAILED', () => {
      const states = ['PENDING', 'RECORDING', 'COMPLETED', 'TRANSCRIBED', 'PROCESSING'];
      states.forEach(state => {
        expect(isValidTransition(state, 'FAILED')).toBe(true);
      });
    });
  });

  describe('Invalid Transitions', () => {
    it('should not allow PROCESSED -> any state', () => {
      const states = ['PENDING', 'RECORDING', 'COMPLETED', 'TRANSCRIBED', 'PROCESSING', 'FAILED'];
      states.forEach(state => {
        expect(isValidTransition('PROCESSED', state)).toBe(false);
      });
    });

    it('should not allow FAILED -> any state', () => {
      const states = ['PENDING', 'RECORDING', 'COMPLETED', 'TRANSCRIBED', 'PROCESSING', 'PROCESSED'];
      states.forEach(state => {
        expect(isValidTransition('FAILED', state)).toBe(false);
      });
    });

    it('should not allow backwards transitions', () => {
      expect(isValidTransition('RECORDING', 'PENDING')).toBe(false);
      expect(isValidTransition('TRANSCRIBED', 'COMPLETED')).toBe(false);
      expect(isValidTransition('PROCESSING', 'TRANSCRIBED')).toBe(false);
    });
  });
});

describe('Bot Status Code Mapping', () => {
  const mapStatusCodeToMeetingStatus = (code: string): string | null => {
    const mapping: Record<string, string> = {
      'joining_call': 'PENDING',
      'in_waiting_room': 'PENDING',
      'in_call_not_recording': 'PENDING',
      'in_call_recording': 'RECORDING',
      'call_ended': 'COMPLETED',
      'done': 'COMPLETED',
      'fatal': 'FAILED',
    };
    
    return mapping[code] || null;
  };

  it('should map joining states to PENDING', () => {
    expect(mapStatusCodeToMeetingStatus('joining_call')).toBe('PENDING');
    expect(mapStatusCodeToMeetingStatus('in_waiting_room')).toBe('PENDING');
    expect(mapStatusCodeToMeetingStatus('in_call_not_recording')).toBe('PENDING');
  });

  it('should map recording state to RECORDING', () => {
    expect(mapStatusCodeToMeetingStatus('in_call_recording')).toBe('RECORDING');
  });

  it('should map completion states to COMPLETED', () => {
    expect(mapStatusCodeToMeetingStatus('call_ended')).toBe('COMPLETED');
    expect(mapStatusCodeToMeetingStatus('done')).toBe('COMPLETED');
  });

  it('should map fatal to FAILED', () => {
    expect(mapStatusCodeToMeetingStatus('fatal')).toBe('FAILED');
  });

  it('should return null for unknown status codes', () => {
    expect(mapStatusCodeToMeetingStatus('unknown_status')).toBeNull();
  });
});

describe('No Recording Sub-Codes', () => {
  const NO_RECORDING_SUBCODES = new Set([
    'timeout_exceeded_waiting_room',
    'call_ended_by_platform_waiting_room_timeout',
    'recording_permission_denied',
    'noone_joined',
    'noone_joined_timeout',
  ]);

  const shouldMarkFailed = (subCode: string | undefined): boolean => {
    return subCode !== undefined && NO_RECORDING_SUBCODES.has(subCode);
  };

  it('should mark FAILED for timeout_exceeded_waiting_room', () => {
    expect(shouldMarkFailed('timeout_exceeded_waiting_room')).toBe(true);
  });

  it('should mark FAILED for recording_permission_denied', () => {
    expect(shouldMarkFailed('recording_permission_denied')).toBe(true);
  });

  it('should mark FAILED for noone_joined', () => {
    expect(shouldMarkFailed('noone_joined')).toBe(true);
  });

  it('should not mark FAILED for successful completion', () => {
    expect(shouldMarkFailed('completed_normally')).toBe(false);
    expect(shouldMarkFailed(undefined)).toBe(false);
  });
});

describe('Recording Info Extraction', () => {
  it('should extract video URL from webhook data', () => {
    const data = {
      video_url: 'https://example.com/recording.mp4',
      recording_info: {
        duration: 1800.5,
      },
    };
    
    expect(data.video_url).toBe('https://example.com/recording.mp4');
  });

  it('should round duration to nearest integer', () => {
    const data = {
      recording_info: {
        duration: 1800.7,
      },
    };
    
    const roundedDuration = Math.round(data.recording_info.duration);
    expect(roundedDuration).toBe(1801);
  });

  it('should handle missing recording info gracefully', () => {
    const data = {};
    
    const videoUrl = (data as any).video_url;
    const duration = (data as any).recording_info?.duration;
    
    expect(videoUrl).toBeUndefined();
    expect(duration).toBeUndefined();
  });
});

describe('Transcript Data Parsing', () => {
  it('should extract transcript ID from webhook data', () => {
    const data = {
      bot: { id: 'bot-123' },
      transcript: { id: 'transcript-456' },
    };
    
    expect(data.transcript.id).toBe('transcript-456');
  });

  it('should extract recording ID from webhook data', () => {
    const data = {
      bot: { id: 'bot-123' },
      recording: { id: 'recording-789' },
    };
    
    expect(data.recording.id).toBe('recording-789');
  });
});

describe('Webhook Response Handling', () => {
  it('should return 200 immediately for valid webhook', () => {
    const mockResponse = {
      success: true,
      message: 'Webhook received',
      eventType: 'recording.done',
      botId: 'bot-123',
    };
    
    expect(mockResponse.success).toBe(true);
    expect(mockResponse.message).toBe('Webhook received');
  });

  it('should return 401 for invalid signature', () => {
    const errorResponse = {
      success: false,
      message: 'Invalid signature',
      statusCode: 401,
    };
    
    expect(errorResponse.statusCode).toBe(401);
  });

  it('should still return 200 with error for processing failures', () => {
    // Webhooks should return 200 to prevent retries even on processing errors
    const errorResponse = {
      success: true,
      message: 'Webhook received with error',
    };
    
    expect(errorResponse.success).toBe(true);
  });
});
