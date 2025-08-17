import { gql } from '@apollo/client'

export const INSERT_CHAT_ONE = gql`
  mutation InsertChatOne($object: chats_insert_input!) {
    insert_chats_one(object: $object) {
      id
      title
      created_at
      updated_at
    }
  }
`

export const INSERT_MESSAGE_ONE = gql`
  mutation InsertMessageOne($object: messages_insert_input!) {
    insert_messages_one(object: $object) {
      id
      content
      role
      chat_id
      created_at
    }
  }
`

export const GET_CHATS = gql`
  query GetChats {
    chats(order_by: { updated_at: desc }) {
      id
      title
      created_at
      updated_at
    }
  }
`

export const GET_MESSAGES = gql`
  query GetMessages($chat_id: uuid!) {
    messages(where: { chat_id: { _eq: $chat_id } }, order_by: { created_at: asc }) {
      id
      content
      role
      created_at
    }
  }
`
