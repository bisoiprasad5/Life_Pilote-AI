import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface OllamaModelInfo {
  name: string;
  size?: number;
  digest?: string;
  modified_at?: string;
}

export interface OllamaHealthStatus {
  online: boolean;
  baseUrl: string;
  defaultModel: string;
  activeModel: string;
  availableModels: string[];
  error?: string;
  setupInstructions?: {
    step1: string;
    step2: string;
    step3: string;
  };
}

export interface TaskProposal {
  title: string;
  category?: 'STUDY' | 'WORK' | 'PERSONAL' | 'HEALTH' | 'FITNESS' | 'FINANCE' | 'OTHER';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  estimatedMinutes?: number;
  date?: string;
  startTime?: string;
  notes?: string;
}

export interface OllamaChatResponse {
  reply: string;
  modelUsed: string;
  proposedTasks: TaskProposal[];
  totalDurationMs?: number;
}

@Injectable()
export class OllamaService {
  private readonly logger = new Logger(OllamaService.name);
  private baseUrl: string;
  private defaultModel: string;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl =
      this.configService.get<string>('OLLAMA_BASE_URL') ||
      process.env.OLLAMA_BASE_URL ||
      'http://127.0.0.1:11434';

    // Default lightweight open-source model (llama3.2:1b is ~1.3GB, fast and free)
    this.defaultModel =
      this.configService.get<string>('OLLAMA_MODEL') ||
      process.env.OLLAMA_MODEL ||
      'llama3.2:1b';
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getDefaultModel(): string {
    return this.defaultModel;
  }

  /**
   * Check if Ollama is running locally and inspect installed models
   */
  async checkHealth(): Promise<OllamaHealthStatus> {
    const status: OllamaHealthStatus = {
      online: false,
      baseUrl: this.baseUrl,
      defaultModel: this.defaultModel,
      activeModel: this.defaultModel,
      availableModels: [],
      setupInstructions: {
        step1: 'Download and install Ollama from https://ollama.com/download/windows',
        step2: `Open PowerShell/Terminal and run: ollama run ${this.defaultModel}`,
        step3: 'Ensure Ollama is running in background (default port 11434) and click "Retry Connection".',
      },
    };

    try {
      const response = await fetch(`${this.baseUrl}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000), // 3s timeout check
      });

      if (response.ok) {
        const data = await response.json();
        const models: OllamaModelInfo[] = data?.models || [];
        status.online = true;
        status.availableModels = models.map((m) => m.name);

        // If default model is in available models, pick it; otherwise pick first available or keep default
        if (status.availableModels.length > 0) {
          const match = status.availableModels.find(
            (m) => m.startsWith(this.defaultModel) || this.defaultModel.startsWith(m.split(':')[0]),
          );
          status.activeModel = match || status.availableModels[0];
        }
        delete status.error;
      } else {
        status.error = `Ollama service returned HTTP ${response.status} at ${this.baseUrl}`;
      }
    } catch (err: any) {
      this.logger.warn(`Ollama health check failed: ${err.message}`);
      status.error = `Ollama is currently unreachable at ${this.baseUrl}. Please start Ollama locally.`;
    }

    return status;
  }

  /**
   * Send chat messages to Ollama locally
   */
  async chat(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    modelOverride?: string,
  ): Promise<OllamaChatResponse> {
    const modelToUse = modelOverride || this.defaultModel;

    // Verify Ollama is reachable first
    const health = await this.checkHealth();
    if (!health.online) {
      throw new Error(
        `Ollama is not running at ${this.baseUrl}.\n\n` +
          `To enable the free local AI assistant:\n` +
          `1. Download Ollama from https://ollama.com\n` +
          `2. Open your terminal and run:\n   ollama run ${this.defaultModel}\n` +
          `3. Keep Ollama running in the background.`,
      );
    }

    const payload = {
      model: modelToUse,
      messages,
      stream: false,
      options: {
        temperature: 0.7,
        num_predict: 800,
      },
    };

    const startTime = Date.now();

    try {
      this.logger.log(`Dispatching chat request to local Ollama (${modelToUse}) at ${this.baseUrl}/api/chat`);
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(90000), // 90s timeout for local model generation
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(`Ollama chat error ${response.status}: ${errorText}`);

        if (response.status === 404 || errorText.includes('not found')) {
          throw new Error(
            `Model "${modelToUse}" is not installed in Ollama.\n` +
              `Please run this command in your terminal:\n   ollama run ${modelToUse}`,
          );
        }

        throw new Error(`Ollama returned error (${response.status}): ${errorText}`);
      }

      const data = await response.json();
      const reply = data?.message?.content || 'No response generated by the local model.';
      const duration = Date.now() - startTime;

      // Extract any proposed tasks for user confirmation
      const proposedTasks = this.extractProposedTasks(reply);

      return {
        reply,
        modelUsed: modelToUse,
        proposedTasks,
        totalDurationMs: duration,
      };
    } catch (err: any) {
      if (err.name === 'TimeoutError' || err.message?.includes('timeout')) {
        throw new Error(
          `Local AI model response timed out. Your machine might be under heavy load or the model is still loading into memory. Try a lighter model like llama3.2:1b or qwen2.5:1.5b.`,
        );
      }
      throw err;
    }
  }

  /**
   * Helper to parse and extract structured task proposals from AI response.
   * Safety constraint: AI cannot directly mutate tasks; it can only propose them
   * in the message for user confirmation!
   */
  public extractProposedTasks(text: string): TaskProposal[] {
    const proposals: TaskProposal[] = [];

    // Pattern 1: [PROPOSED_TASK: {"title": "...", "category": "...", ...}]
    const regexTag = /\[PROPOSED_TASK:\s*(\{.*?\})\s*\]/gi;
    let match;
    while ((match = regexTag.exec(text)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed.title) {
          proposals.push(this.sanitizeProposal(parsed));
        }
      } catch {}
    }

    // Pattern 2: ```json ... "action": "CREATE_TASK" ... ```
    const regexJsonBlock = /```(?:json)?\s*(\{[\s\S]*?"title"[\s\S]*?\})\s*```/gi;
    while ((match = regexJsonBlock.exec(text)) !== null) {
      try {
        const parsed = JSON.parse(match[1]);
        if (parsed.title) {
          proposals.push(this.sanitizeProposal(parsed));
        }
      } catch {}
    }

    return proposals;
  }

  private sanitizeProposal(raw: any): TaskProposal {
    const validCategories = ['STUDY', 'WORK', 'PERSONAL', 'HEALTH', 'FITNESS', 'FINANCE', 'OTHER'];
    const validPriorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

    let cat = (raw.category || 'OTHER').toUpperCase();
    if (!validCategories.includes(cat)) cat = 'OTHER';

    let prio = (raw.priority || 'MEDIUM').toUpperCase();
    if (!validPriorities.includes(prio)) prio = 'MEDIUM';

    return {
      title: String(raw.title || 'New Task').slice(0, 120),
      category: cat as any,
      priority: prio as any,
      estimatedMinutes: raw.estimatedMinutes ? Number(raw.estimatedMinutes) : undefined,
      date: raw.date ? String(raw.date) : undefined,
      startTime: raw.startTime ? String(raw.startTime) : undefined,
      notes: raw.notes ? String(raw.notes) : undefined,
    };
  }
}
