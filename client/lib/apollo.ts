import {
  ApolloClient,
  InMemoryCache,
  createHttpLink,
  split,
  from,
} from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { createClient } from "graphql-ws";
import { getMainDefinition } from "@apollo/client/utilities";
import { nhost } from "./nhost";

// Create HTTP link with error handling
const httpLink = createHttpLink({
  uri: `https://${import.meta.env.VITE_NHOST_SUBDOMAIN || "yvmegydgacgqiqxlffrr"}.hasura.${import.meta.env.VITE_NHOST_REGION || "ap-south-1"}.nhost.run/v1/graphql`,
  fetch: (uri, options) => {
    // Check if we're in offline mode before making requests
    if (localStorage.getItem("networkIssuesDetected") === "true") {
      console.log("Skipping HTTP request due to offline mode");
      return Promise.reject(new Error("Offline mode active"));
    }

    return fetch(uri, options).catch((error) => {
      console.warn("HTTP fetch failed:", error);
      // Mark as offline and reject
      localStorage.setItem("networkIssuesDetected", "true");
      throw error;
    });
  },
});

// Create WebSocket link with better error handling
const wsLink = new GraphQLWsLink(
  createClient({
    url: `wss://${import.meta.env.VITE_NHOST_SUBDOMAIN || "yvmegydgacgqiqxlffrr"}.hasura.${import.meta.env.VITE_NHOST_REGION || "ap-south-1"}.nhost.run/v1/graphql`,
    connectionParams: () => {
      const token = nhost.auth.getAccessToken();
      return {
        headers: {
          authorization: token ? `Bearer ${token}` : "",
        },
      };
    },
    on: {
      error: (error) => {
        console.warn("WebSocket error:", error);
        localStorage.setItem("networkIssuesDetected", "true");
      },
      closed: () => {
        console.warn("WebSocket connection closed");
      },
    },
    shouldRetry: () => {
      // Don't retry if we're in offline mode
      return localStorage.getItem("networkIssuesDetected") !== "true";
    },
  }),
);

// Authentication link
const authLink = setContext((_, { headers }) => {
  const token = nhost.auth.getAccessToken();
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    },
  };
});

// Error handling link
const errorLink = onError(({ graphQLErrors, networkError, operation, forward }) => {
  if (graphQLErrors) {
    graphQLErrors.forEach(({ message, locations, path }) => {
      console.warn(
        `GraphQL error: Message: ${message}, Location: ${locations}, Path: ${path}`
      );
    });
  }

  if (networkError) {
    console.warn("Network error:", networkError);

    // Check for common network failure patterns
    if (
      networkError.message?.includes("Failed to fetch") ||
      networkError.message?.includes("Network request failed") ||
      networkError.message?.includes("ERR_NETWORK") ||
      networkError.name === "TypeError"
    ) {
      console.log("Detected network connectivity issues, enabling offline mode");
      localStorage.setItem("networkIssuesDetected", "true");

      // Optionally dispatch a custom event to notify components
      window.dispatchEvent(new CustomEvent("networkIssuesDetected"));
    }
  }
});

// Use split to send data to each link depending on operation type
const splitLink = split(
  ({ query }) => {
    const definition = getMainDefinition(query);
    return (
      definition.kind === "OperationDefinition" &&
      definition.operation === "subscription"
    );
  },
  wsLink,
  authLink.concat(httpLink),
);

export const apolloClient = new ApolloClient({
  link: from([errorLink, splitLink]),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: {
      errorPolicy: 'ignore',
    },
    query: {
      errorPolicy: 'ignore',
    },
    mutate: {
      errorPolicy: 'ignore',
    },
  },
});

// Utility function to check network connectivity
export const checkNetworkConnectivity = async (): Promise<boolean> => {
  try {
    const response = await fetch(
      `https://${import.meta.env.VITE_NHOST_SUBDOMAIN || "yvmegydgacgqiqxlffrr"}.hasura.${import.meta.env.VITE_NHOST_REGION || "ap-south-1"}.nhost.run/v1/graphql`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{ __schema { queryType { name } } }' }),
      }
    );
    return response.ok;
  } catch {
    return false;
  }
};

// Reset offline mode and test connectivity
export const resetOfflineMode = async (): Promise<boolean> => {
  localStorage.removeItem("networkIssuesDetected");
  localStorage.removeItem("sendMessageNoticeShown");
  localStorage.removeItem("offlineModeNoticeShown");

  const isOnline = await checkNetworkConnectivity();
  if (!isOnline) {
    localStorage.setItem("networkIssuesDetected", "true");
  }

  return isOnline;
};
