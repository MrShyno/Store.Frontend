/**
 * Public entry point of `features/communication` — plan §22.3 rule 4, ADR-10.
 *
 * Only these three names may be imported by another feature or route file.
 * Everything else in this folder is private.
 */
export { ConversationListPage } from './conversations/conversation-list';
export { ConversationPage } from './conversation/conversation';
export { createCommunicationRoutes } from './communication.routes';
