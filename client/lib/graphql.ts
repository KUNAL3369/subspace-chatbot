import { gql } from "@apollo/client";

export const INSERT_CHAT_ONE = gql`
  mutation InsertChatOne($object: chats_insert_input!) {
    insert_chats_one(object: $object) {
      id
      title
      created_at
      updated_at
      user_id
    }
  }
`

export const DELETE_CHAT = gql`
  mutation DeleteChat($id: uuid!) {
    delete_chats_by_pk(id: $id) {
      id
    }
  }
`

export const UPDATE_CHAT = gql`
  mutation UpdateChat($id: uuid!, $title: String!) {
    update_chats_by_pk(pk_columns: { id: $id }, _set: { title: $title }) {
      id
      title
      updated_at
    }
  }
`;

export const INSERT_MESSAGE = gql`
  mutation InsertMessage($object: messages_insert_input!) {
    insert_messages_one(object: $object) {
      id
      content
      is_from_bot
      sender_type
      chat_id
      created_at
      user_id
    }
  }
`;

export const GET_CHATS = gql`
  query GetChats {
    chats(order_by: { updated_at: desc }) {
      id
      title
      created_at
      updated_at
      user_id
    }
  }
`;

export const GET_MESSAGES = gql`
  query GetMessages($chat_id: uuid!) {
    messages(
      where: { chat_id: { _eq: $chat_id } }
      order_by: { created_at: asc }
    ) {
      id
      content
      is_from_bot
      sender_type
      chat_id
      created_at
      user_id
    }
  }
`;

export const SUBSCRIBE_TO_MESSAGES = gql`
  subscription SubscribeToMessages($chat_id: uuid!) {
    messages(
      where: { chat_id: { _eq: $chat_id } }
      order_by: { created_at: asc }
    ) {
      id
      content
      is_from_bot
      sender_type
      chat_id
      created_at
      user_id
    }
  }
`;

export const SUBSCRIBE_TO_CHATS = gql`
  subscription SubscribeToChats {
    chats(order_by: { updated_at: desc }) {
      id
      title
      created_at
      updated_at
      user_id
    }
  }
`;
