import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@apollo/client";
import {
  MessageCircle,
  Plus,
  Settings,
  LogOut,
  User,
  Trash2,
  Edit3,
  Check,
  X,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useSignOut, useUserData } from "@nhost/react";
import {
  GET_CHATS,
  INSERT_CHAT_ONE,
  DELETE_CHAT,
  UPDATE_CHAT,
} from "@/lib/graphql";
import { resetOfflineMode } from "@/lib/apollo";
import { cn } from "@/lib/utils";

interface Chat {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
}

interface ChatSidebarProps {
  selectedChatId?: string;
  onChatSelect: (chatId: string) => void;
  onNewChat: () => void;
}

export function ChatSidebar({
  selectedChatId,
  onChatSelect,
  onNewChat,
}: ChatSidebarProps) {
  const [chatToDelete, setChatToDelete] = useState<{
    id: string;
    title: string | null;
  } | null>(null);

  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [isResettingOfflineMode, setIsResettingOfflineMode] = useState(false);

  const [hasNetworkIssues, setHasNetworkIssues] = useState(
    localStorage.getItem("networkIssuesDetected") === "true"
  );

  // Listen for network issues events
  useEffect(() => {
    const handleNetworkIssues = () => {
      setHasNetworkIssues(true);
    };

    window.addEventListener("networkIssuesDetected", handleNetworkIssues);
    return () => window.removeEventListener("networkIssuesDetected", handleNetworkIssues);
  }, []);

  const {
    data: chatsData,
    loading: chatsLoading,
    refetch: refetchChats,
    error,
  } = useQuery(GET_CHATS, {
    skip: hasNetworkIssues, // Skip query if offline mode
    errorPolicy: "ignore", // Don't throw errors
  });

  // Handle network errors gracefully
  if (error && !hasNetworkIssues) {
    console.warn(
      "Network error in ChatSidebar, switching to offline mode:",
      error,
    );
    localStorage.setItem("networkIssuesDetected", "true");
  }
  const [insertChat] = useMutation(INSERT_CHAT_ONE, {
    refetchQueries: [{ query: GET_CHATS }],
  });

  const [deleteChat] = useMutation(DELETE_CHAT, {
    refetchQueries: [{ query: GET_CHATS }],
  });

  const [updateChat] = useMutation(UPDATE_CHAT, {
    refetchQueries: [{ query: GET_CHATS }],
  });
  const { signOut } = useSignOut();
  const user = useUserData();

  const chats: Chat[] = chatsData?.chats || [];

  const handleNewChat = async () => {
    if (!user?.id) {
      console.error("No user logged in");
      alert("Please log in first");
      return;
    }

    try {
      console.log("Creating new chat for user:", user?.id);
      console.log("User object:", user);

      const result = await insertChat({
        variables: {
          object: {
            title: "New Chat",
            user_id: user.id,
          },
        },
      });

      console.log("Chat creation result:", result);

      if (result.data?.insert_chats_one) {
        console.log("Chat created successfully:", result.data.insert_chats_one);
        onChatSelect(result.data.insert_chats_one.id);
        onNewChat();
        // Manually refetch chats to ensure the list is updated
        await refetchChats();
      } else {
        console.error("No data returned from mutation");
      }
    } catch (error) {
      console.error("Error creating new chat:", error);

      if (error.graphQLErrors) {
        console.error(
          "GraphQL errors:",
          JSON.stringify(error.graphQLErrors, null, 2),
        );
        error.graphQLErrors.forEach((gqlError, index) => {
          console.error(
            `GraphQL Error ${index + 1}:`,
            JSON.stringify(
              {
                message: gqlError.message,
                locations: gqlError.locations,
                path: gqlError.path,
                extensions: gqlError.extensions,
              },
              null,
              2,
            ),
          );
        });
      }

      if (error.networkError) {
        console.error(
          "Network error:",
          JSON.stringify(error.networkError, null, 2),
        );
        if (error.networkError.result) {
          console.error(
            "Network error result:",
            JSON.stringify(error.networkError.result, null, 2),
          );
        }
      }

      // Show user-friendly error
      const errorMsg =
        error.graphQLErrors?.[0]?.message ||
        error.networkError?.message ||
        "Unknown error";
      alert(
        `Failed to create new chat: ${errorMsg}\n\nPlease check the console for more details.`,
      );
    }
  };

  const handleDeleteClick = (chatId: string, chatTitle: string | null) => {
    setChatToDelete({ id: chatId, title: chatTitle });
  };

  const handleConfirmDelete = async () => {
    if (!chatToDelete) return;

    try {
      await deleteChat({
        variables: { id: chatToDelete.id },
      });

      // If the deleted chat was selected, clear the selection
      if (selectedChatId === chatToDelete.id) {
        onChatSelect("");
      }

      setChatToDelete(null);
    } catch (error) {
      console.error("Error deleting chat:", error);

      if (error.graphQLErrors) {
        console.error(
          "GraphQL errors:",
          JSON.stringify(error.graphQLErrors, null, 2),
        );
        error.graphQLErrors.forEach((gqlError, index) => {
          console.error(
            `GraphQL Error ${index + 1}:`,
            JSON.stringify(
              {
                message: gqlError.message,
                locations: gqlError.locations,
                path: gqlError.path,
                extensions: gqlError.extensions,
              },
              null,
              2,
            ),
          );
        });
      }

      if (error.networkError) {
        console.error(
          "Network error:",
          JSON.stringify(error.networkError, null, 2),
        );
      }

      const errorMsg =
        error.graphQLErrors?.[0]?.message ||
        error.networkError?.message ||
        "Unknown error";
      alert(
        `Failed to delete chat: ${errorMsg}\n\nPlease check the console and ensure you have delete permissions.`,
      );
      setChatToDelete(null);
    }
  };

  const handleEditClick = (chatId: string, currentTitle: string | null) => {
    setEditingChatId(chatId);
    setEditingTitle(currentTitle || "New Chat");
  };

  const handleSaveEdit = async () => {
    if (!editingChatId || !editingTitle.trim()) return;

    try {
      await updateChat({
        variables: {
          id: editingChatId,
          title: editingTitle.trim(),
        },
      });

      setEditingChatId(null);
      setEditingTitle("");
    } catch (error) {
      console.error("Error updating chat title:", error);
      alert("Failed to update chat title. Please try again.");
    }
  };

  const handleCancelEdit = () => {
    setEditingChatId(null);
    setEditingTitle("");
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return "Today";
    if (diffDays === 2) return "Yesterday";
    if (diffDays <= 7) return `${diffDays} days ago`;
    return date.toLocaleDateString();
  };

  const handleResetOfflineMode = async () => {
    setIsResettingOfflineMode(true);
    try {
      const isOnline = await resetOfflineMode();
      setHasNetworkIssues(!isOnline);

      if (isOnline) {
        console.log("✅ Offline mode reset successfully, back online!");
        // Refresh the page to reload all components with fresh network state
        window.location.reload();
      } else {
        console.log("❌ Backend still not accessible, staying in offline mode");
        alert("Backend still not accessible. Please check your network connection and try again.");
      }
    } catch (error) {
      console.error("Error resetting offline mode:", error);
      alert("Failed to reset offline mode. Please refresh the page manually.");
    } finally {
      setIsResettingOfflineMode(false);
    }
  };

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full shadow-sm">
      {/* Header */}
      <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center shadow-lg">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">AI Assistant</h1>
              <p className="text-xs text-gray-600">
                Your intelligent companion
              </p>
            </div>
          </div>
        </div>

        <Button
          onClick={handleNewChat}
          className="w-full justify-start bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 shadow-md hover:shadow-lg transition-all duration-200 rounded-xl py-3 text-[15px] font-medium"
        >
          <Plus className="w-5 h-5 mr-3" />
          Start New Chat
        </Button>
      </div>

      {/* Chat List */}
      <ScrollArea className="flex-1 chat-scrollbar">
        <div className="p-4">
          {chatsLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-12 bg-gray-200 rounded-lg animate-pulse"
                />
              ))}
            </div>
          ) : chats.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No chats yet
              </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Click "Start New Chat" above to begin your first conversation
                with AI Assistant.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {chats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => onChatSelect(chat.id)}
                  className={cn(
                    "group w-full p-4 text-left rounded-xl transition-all duration-200 cursor-pointer border",
                    selectedChatId === chat.id
                      ? "bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 shadow-sm"
                      : "bg-white border-gray-100 hover:bg-gray-50 hover:border-gray-200 hover:shadow-sm",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      {editingChatId === chat.id ? (
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Input
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                handleSaveEdit();
                              } else if (e.key === "Escape") {
                                handleCancelEdit();
                              }
                            }}
                            className="h-8 text-sm"
                            autoFocus
                          />
                          <div className="flex gap-1">
                            <span
                              onClick={handleSaveEdit}
                              className="p-1 hover:bg-green-100 rounded text-green-600 hover:text-green-700 cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-4 h-4" />
                            </span>
                            <span
                              onClick={handleCancelEdit}
                              className="p-1 hover:bg-gray-100 rounded text-gray-500 hover:text-gray-700 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-4 h-4" />
                            </span>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="font-medium text-gray-900 truncate">
                            {chat.title || "New Chat"}
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            {formatTime(chat.updated_at)}
                          </p>
                        </>
                      )}
                    </div>
                    {editingChatId !== chat.id && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditClick(chat.id, chat.title);
                          }}
                          className="p-1 hover:bg-blue-100 rounded text-blue-500 hover:text-blue-700 cursor-pointer"
                          title="Rename chat"
                        >
                          <Edit3 className="w-4 h-4" />
                        </span>
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClick(chat.id, chat.title);
                          }}
                          className="p-1 hover:bg-red-100 rounded text-red-500 hover:text-red-700 cursor-pointer"
                          title="Delete chat"
                        >
                          <Trash2 className="w-4 h-4" />
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Network Status */}
      {hasNetworkIssues && (
        <div className="p-3 mx-4 mb-4 bg-orange-50 border border-orange-200 rounded-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <WifiOff className="w-4 h-4 text-orange-600" />
              <span className="text-xs font-medium text-orange-800">Offline Mode</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetOfflineMode}
              disabled={isResettingOfflineMode}
              className="text-orange-600 hover:text-orange-700 hover:bg-orange-100 rounded-md h-6 px-2 text-xs"
              title="Try to reconnect"
            >
              {isResettingOfflineMode ? "..." : "Retry"}
            </Button>
          </div>
          <p className="text-xs text-orange-700 mt-1">
            Messages are simulated locally
          </p>
        </div>
      )}

      {/* User Section */}
      <div className="p-4 border-t border-gray-100 bg-gray-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-gray-600 to-gray-700 rounded-xl flex items-center justify-center shadow-sm">
              <User className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">
                {user?.email?.split("@")[0] || "User"}
              </p>
              <div className="flex items-center space-x-1">
                {hasNetworkIssues ? (
                  <WifiOff className="w-3 h-3 text-orange-500" />
                ) : (
                  <Wifi className="w-3 h-3 text-green-500" />
                )}
                <p className="text-xs text-gray-600">
                  {hasNetworkIssues ? "Offline" : "Online"}
                </p>
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!chatToDelete}
        onOpenChange={(open) => !open && setChatToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              Delete Chat
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-gray-900">
                "{chatToDelete?.title || "New Chat"}"
              </span>
              ? This action cannot be undone and all messages in this chat will
              be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              Delete Chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
