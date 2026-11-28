import type { Platform, PlatformId } from '@/types';

// Platforms are referenced by name only. Marks are neutral monograms,
// not vendor logos — GUARDIAN has no official integration with these yet.
export const PLATFORMS: Record<PlatformId, Platform> = {
  n8n: { id: 'n8n', name: 'n8n', kind: 'workflow', mark: 'N8', color: '#e8705a' },
  zapier: { id: 'zapier', name: 'Zapier', kind: 'workflow', mark: 'ZP', color: '#f0883e' },
  make: { id: 'make', name: 'Make', kind: 'workflow', mark: 'MK', color: '#a678f0' },
  airflow: { id: 'airflow', name: 'Apache Airflow', kind: 'orchestrator', mark: 'AF', color: '#3fb7c9' },
  'github-actions': { id: 'github-actions', name: 'GitHub Actions', kind: 'ci', mark: 'GA', color: '#8b98ad' },
  'power-automate': { id: 'power-automate', name: 'Power Automate', kind: 'workflow', mark: 'PA', color: '#4c8ff0' },
  langgraph: { id: 'langgraph', name: 'LangGraph', kind: 'ai-agent', mark: 'LG', color: '#45c08d' },
  'custom-agent': { id: 'custom-agent', name: 'Custom AI Agent', kind: 'ai-agent', mark: 'AI', color: '#d6b25a' },
};

export const PLATFORM_LIST = Object.values(PLATFORMS);
