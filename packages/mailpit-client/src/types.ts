import type { components } from './generated/mailpit.js';

export type MailpitInfo = components['schemas']['AppInformation'];
export type MailpitWebUi = components['schemas']['WebUIConfiguration'];
export type MailpitMessage = components['schemas']['Message'];
export type MailpitMessageSummary = components['schemas']['MessageSummary'];
export type MailpitMessagesSummary = components['schemas']['MessagesSummary'];
export type MailpitHtmlCheck = components['schemas']['HTMLCheckResponse'];
export type MailpitLinkCheck = components['schemas']['LinkCheckResponse'];
export type MailpitSpamAssassinCheck = components['schemas']['SpamAssassinResponse'];
export type MailpitRspamdCheck = components['schemas']['RspamdResponse'];
export type MailpitChaos = components['schemas']['ChaosTriggers'];
export type MailpitHeaders = Record<string, string[]>;

export interface MailpitPart {
  data: Uint8Array;
  contentType: string;
  contentDisposition?: string;
}

export interface MailpitSmtpAuth {
  username: string;
  password: string;
}
