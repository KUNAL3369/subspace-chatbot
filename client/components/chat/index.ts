// Main chat interface components
export { ChatInterface } from "./ChatInterface";
export { ChatSidebar } from "./ChatSidebar";
export { ChatMessages } from "./ChatMessages";
export { MessageInput } from "./MessageInput";

// Authentication components
export { AuthForm } from "../auth/AuthForm";

// Configuration and utilities
export { nhost } from "../../lib/nhost";
export { apolloClient } from "../../lib/apollo";
export {
  INSERT_CHAT_ONE,
  DELETE_CHAT,
  UPDATE_CHAT,
  INSERT_MESSAGE,
  GET_CHATS,
  GET_MESSAGES,
  SUBSCRIBE_TO_MESSAGES,
  SUBSCRIBE_TO_CHATS,
} from "../../lib/graphql";
