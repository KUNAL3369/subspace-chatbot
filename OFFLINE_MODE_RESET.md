# Offline Mode Reset Instructions

## Current Status

The chat application has detected persistent network connectivity issues and has switched to **Offline Mode**. In this mode:

- ✅ **User messages appear immediately** in the chat
- ✅ **Simulated bot responses** are generated locally
- ⚠️ **Messages are NOT saved** to the database
- ⚠️ **Chat history is NOT persistent** across page refreshes

## 🔧 To Reset and Try Online Mode Again

### Option 1: Reset via Browser Console

1. **Open Browser Developer Tools** (F12)
2. **Go to Console tab**
3. **Run this command**:

```javascript
localStorage.removeItem("networkIssuesDetected");
localStorage.removeItem("sendMessageNoticeShown");
localStorage.removeItem("offlineModeNoticeShown");
console.log("Offline mode reset! Refresh the page to try online mode again.");
```

4. **Refresh the page** (F5 or Ctrl+R)

### Option 2: Clear All Browser Data

1. **Open Browser Settings**
2. **Go to Privacy/Storage settings**
3. **Clear site data** for this domain
4. **Refresh the page**

### Option 3: Reset via URL (if implemented)

Add `?reset=true` to the URL and refresh the page.

## ✅ How to Know It's Working

### Online Mode (Backend Connected):

- Real bot responses (not mentioning "simulation" or "offline")
- Messages persist after page refresh
- Chat history loads from database

### Offline Mode (Backend Issues):

- Bot responses mention "simulation" or "offline"
- Messages disappear after page refresh
- One-time alerts about offline mode

## 🔍 Troubleshooting Backend Connection

If you keep getting switched back to offline mode, check:

### 1. Nhost Configuration

- ✅ **Environment variables** are correctly set:
  - `VITE_NHOST_SUBDOMAIN=yvmegydgacgqiqxlffrr`
  - `VITE_NHOST_REGION=ap-south-1`

### 2. Nhost Backend Status

- ✅ **Project is active** in Nhost console
- ✅ **Database is running** and accessible
- ✅ **GraphQL endpoint** responds at:
  `https://yvmegydgacgqiqxlffrr.hasura.ap-south-1.nhost.run/v1/graphql`

### 3. Database Permissions

- ✅ **Tables exist**: `chats` and `messages`
- ✅ **User permissions** are set for insert/select/update/delete
- ✅ **Row-level security** allows user access

### 4. sendMessage Action (Optional)

- ⚠️ **Hasura action** `sendMessage` is configured (for AI responses)
- ⚠️ **Function deployed** that handles the action

## 🚀 Quick Test

To test if your backend is accessible, try this in browser console:

```javascript
fetch("https://yvmegydgacgqiqxlffrr.hasura.ap-south-1.nhost.run/v1/graphql", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ query: "{ __schema { queryType { name } } }" }),
})
  .then((r) => r.json())
  .then((d) => console.log("Backend accessible:", d))
  .catch((e) => console.error("Backend not accessible:", e));
```

If this works, your backend is accessible and you can reset offline mode safely.
