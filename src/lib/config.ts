/** Runtime configuration. NEXT_PUBLIC_* values are inlined at build time. */
export const API_BASE_URL: string = (process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(/\/+$/, '');
/** PLACEHOLDER: set NEXT_PUBLIC_JIRA_CREATE_TICKET_URL to your Jira create-ticket address. */
export const JIRA_CREATE_TICKET_URL: string = process.env.NEXT_PUBLIC_JIRA_CREATE_TICKET_URL || 'https://jira.example.com/create-ticket-placeholder';
export const JIRA_TITLE = 'Placeholder link. Set NEXT_PUBLIC_JIRA_CREATE_TICKET_URL to your Jira create-ticket address.';
export const STORAGE_KEY = 'usable-next-v1';
