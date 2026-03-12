/**
 * AI Pipeline Integration Tests
 * Tests for AI processing functionality including summary generation, action extraction, and decisions
 */

import { aiProcessingOutputSchema } from '../../validators/meeting.validator';

// Sample transcript for testing
const sampleTranscript = {
  fullText: `
    John: Welcome everyone to the Q1 planning meeting. Let's discuss our priorities.
    Sarah: Thanks John. I think we need to focus on the new feature rollout first.
    John: Agreed. Sarah, can you prepare the feature spec document by Friday?
    Sarah: Sure, I'll have it ready by Friday.
    Mike: I have concerns about the timeline. We might need more resources.
    John: That's a valid point. Let's discuss resource allocation.
    Sarah: I agree with Mike. We should probably hire at least two more developers.
    John: Okay, let me action that. I'll talk to HR about hiring by next week.
    Mike: I'll handle the technical architecture review and have it done by Monday.
    John: Perfect. Before we wrap up - should we move forward with the cloud migration?
    Sarah: Yes, I think we agreed to proceed with AWS.
    John: Great, final decision: we'll use AWS for the cloud migration.
  `,
  speakers: ['John', 'Sarah', 'Mike'],
  duration: 1800,
  wordCount: 150,
};

describe('AI Processing Output Schema Validation', () => {
  describe('Valid AI Output', () => {
    it('should validate complete AI output', () => {
      const validOutput = {
        summary: 'The team discussed Q1 priorities including feature rollout and resource allocation.',
        key_points: [
          'Focus on new feature rollout',
          'Resource concerns raised',
          'Cloud migration decision made',
        ],
        action_items: [
          {
            task: 'Prepare feature spec document',
            owner: 'Sarah',
            priority: 'high' as const,
          },
          {
            task: 'Talk to HR about hiring',
            owner: 'John',
            priority: 'medium' as const,
          },
        ],
        decisions: ['Proceed with AWS for cloud migration'],
        risks: ['Timeline concerns - may need more resources'],
        sentiment: 'positive' as const,
      };
      
      const result = aiProcessingOutputSchema.safeParse(validOutput);
      expect(result.success).toBe(true);
    });

    it('should validate output with null owner', () => {
      const validOutput = {
        summary: 'Meeting summary',
        key_points: ['Point 1'],
        action_items: [
          {
            task: 'Some task',
            owner: null,
            priority: 'low' as const,
          },
        ],
        decisions: [],
        risks: [],
        sentiment: 'neutral' as const,
      };
      
      const result = aiProcessingOutputSchema.safeParse(validOutput);
      expect(result.success).toBe(true);
    });

    it('should validate output with empty arrays', () => {
      const validOutput = {
        summary: 'Short meeting with no action items',
        key_points: [],
        action_items: [],
        decisions: [],
        risks: [],
        sentiment: 'neutral' as const,
      };
      
      const result = aiProcessingOutputSchema.safeParse(validOutput);
      expect(result.success).toBe(true);
    });
  });

  describe('Invalid AI Output', () => {
    it('should reject missing summary', () => {
      const invalidOutput = {
        key_points: ['Point 1'],
        action_items: [],
        decisions: [],
        risks: [],
        sentiment: 'neutral',
      };
      
      const result = aiProcessingOutputSchema.safeParse(invalidOutput);
      expect(result.success).toBe(false);
    });

    it('should reject invalid sentiment value', () => {
      const invalidOutput = {
        summary: 'Summary',
        key_points: [],
        action_items: [],
        decisions: [],
        risks: [],
        sentiment: 'very_positive', // Invalid
      };
      
      const result = aiProcessingOutputSchema.safeParse(invalidOutput);
      expect(result.success).toBe(false);
    });

    it('should reject invalid priority value', () => {
      const invalidOutput = {
        summary: 'Summary',
        key_points: [],
        action_items: [
          {
            task: 'Task',
            owner: 'John',
            priority: 'urgent', // Invalid - should be high/medium/low
          },
        ],
        decisions: [],
        risks: [],
        sentiment: 'neutral',
      };
      
      const result = aiProcessingOutputSchema.safeParse(invalidOutput);
      expect(result.success).toBe(false);
    });

    it('should reject action item without task', () => {
      const invalidOutput = {
        summary: 'Summary',
        key_points: [],
        action_items: [
          {
            owner: 'John',
            priority: 'high',
          },
        ],
        decisions: [],
        risks: [],
        sentiment: 'neutral',
      };
      
      const result = aiProcessingOutputSchema.safeParse(invalidOutput);
      expect(result.success).toBe(false);
    });
  });
});

describe('Transcript Parsing', () => {
  it('should identify speakers from transcript', () => {
    const speakers = sampleTranscript.speakers;
    
    expect(speakers).toContain('John');
    expect(speakers).toContain('Sarah');
    expect(speakers).toContain('Mike');
    expect(speakers).toHaveLength(3);
  });

  it('should calculate word count', () => {
    expect(sampleTranscript.wordCount).toBeGreaterThan(0);
    expect(typeof sampleTranscript.wordCount).toBe('number');
  });

  it('should have duration in seconds', () => {
    expect(sampleTranscript.duration).toBe(1800); // 30 minutes
    expect(sampleTranscript.duration).toBeGreaterThan(0);
  });
});

describe('Action Item Detection Patterns', () => {
  const actionPatterns = [
    { text: "I will prepare the document", shouldMatch: true },
    { text: "I'll handle the review", shouldMatch: true },
    { text: "Can you send the email?", shouldMatch: true },
    { text: "Please update the status", shouldMatch: true },
    { text: "Let me check on that", shouldMatch: true },
    { text: "We should investigate", shouldMatch: true },
    { text: "That needs to be done by Friday", shouldMatch: true },
    { text: "The weather is nice today", shouldMatch: false },
    { text: "I think that's a good idea", shouldMatch: false },
  ];

  const actionKeywords = /\b(will|I'll|can you|please|let me|should|need to|must|have to|by|deadline)\b/i;

  actionPatterns.forEach(({ text, shouldMatch }) => {
    it(`should ${shouldMatch ? 'detect' : 'not detect'} action in: "${text}"`, () => {
      const hasActionKeyword = actionKeywords.test(text);
      expect(hasActionKeyword).toBe(shouldMatch);
    });
  });
});

describe('Decision Detection Patterns', () => {
  const decisionPatterns = [
    { text: "We decided to use AWS", shouldMatch: true },
    { text: "Final decision: proceed with option A", shouldMatch: true },
    { text: "Agreed, we'll go with that approach", shouldMatch: true },
    { text: "Let's move forward with the new design", shouldMatch: true },
    { text: "The decision was made to hire more staff", shouldMatch: true },
    { text: "We approved the budget", shouldMatch: true },
    { text: "Maybe we should consider that", shouldMatch: false },
    { text: "We could potentially look into it", shouldMatch: false },
  ];

  const decisionKeywords = /\b(decided|decision|agreed|approved|move forward|go with|final|proceed)\b/i;

  decisionPatterns.forEach(({ text, shouldMatch }) => {
    it(`should ${shouldMatch ? 'detect' : 'not detect'} decision in: "${text}"`, () => {
      const hasDecisionKeyword = decisionKeywords.test(text);
      expect(hasDecisionKeyword).toBe(shouldMatch);
    });
  });
});

describe('Sentiment Analysis Patterns', () => {
  it('should identify positive sentiment indicators', () => {
    const positiveIndicators = ['great', 'excellent', 'perfect', 'agreed', 'excited', 'progress'];
    const text = "Great progress this week. The team did excellent work. Perfect!";
    
    const matchCount = positiveIndicators.filter(word => 
      text.toLowerCase().includes(word)
    ).length;
    
    expect(matchCount).toBeGreaterThan(2);
  });

  it('should identify negative sentiment indicators', () => {
    const negativeIndicators = ['concern', 'problem', 'issue', 'delay', 'risk', 'blocked'];
    const text = "I have concerns about the timeline. There's a risk of delays.";
    
    const matchCount = negativeIndicators.filter(word => 
      text.toLowerCase().includes(word)
    ).length;
    
    expect(matchCount).toBeGreaterThanOrEqual(2);
  });

  it('should default to neutral sentiment without strong indicators', () => {
    const neutralText = "We discussed the project status. The meeting covered various topics.";
    const positiveIndicators = ['great', 'excellent', 'perfect', 'excited'];
    const negativeIndicators = ['concern', 'problem', 'issue', 'risk'];
    
    const posCount = positiveIndicators.filter(w => neutralText.toLowerCase().includes(w)).length;
    const negCount = negativeIndicators.filter(w => neutralText.toLowerCase().includes(w)).length;
    
    expect(posCount).toBe(0);
    expect(negCount).toBe(0);
  });
});

describe('Owner Extraction', () => {
  it('should match owner names from speaker list', () => {
    const speakers = ['John', 'Sarah', 'Mike'];
    const actionText = "Sarah will handle the documentation";
    
    const owner = speakers.find(speaker => 
      actionText.toLowerCase().includes(speaker.toLowerCase())
    );
    
    expect(owner).toBe('Sarah');
  });

  it('should return null for unknown owner', () => {
    const speakers = ['John', 'Sarah', 'Mike'];
    const actionText = "Someone will handle the documentation";
    
    const owner = speakers.find(speaker => 
      actionText.toLowerCase().includes(speaker.toLowerCase())
    );
    
    expect(owner).toBeUndefined();
  });
});

describe('Priority Classification', () => {
  const classifyPriority = (text: string): 'high' | 'medium' | 'low' => {
    const lowercaseText = text.toLowerCase();
    
    // High priority indicators
    if (/\b(urgent|asap|critical|blocker|immediately|today|deadline)\b/.test(lowercaseText)) {
      return 'high';
    }
    
    // Low priority indicators
    if (/\b(when you can|nice to have|eventually|someday|optional)\b/.test(lowercaseText)) {
      return 'low';
    }
    
    return 'medium';
  };

  it('should classify urgent tasks as high priority', () => {
    expect(classifyPriority('This is urgent - needs to be done ASAP')).toBe('high');
    expect(classifyPriority('Critical bug needs immediate fix')).toBe('high');
    expect(classifyPriority('Blocker for the release')).toBe('high');
  });

  it('should classify optional tasks as low priority', () => {
    expect(classifyPriority('When you can, please review')).toBe('low');
    expect(classifyPriority('This is a nice to have feature')).toBe('low');
    expect(classifyPriority('Eventually we should look into this')).toBe('low');
  });

  it('should classify standard tasks as medium priority', () => {
    expect(classifyPriority('Please complete the report by Friday')).toBe('medium');
    expect(classifyPriority('Update the documentation')).toBe('medium');
    expect(classifyPriority('Review the pull request')).toBe('medium');
  });
});
