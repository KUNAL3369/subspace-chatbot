import { useState, useEffect } from "react";
import { useSignInEmailPassword, useSignUpEmailPassword, useAuthenticationStatus } from "@nhost/react";
import { useApolloClient } from "@apollo/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Github } from "lucide-react";

export function AuthForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { isAuthenticated } = useAuthenticationStatus();
  const client = useApolloClient();

  const {
    signInEmailPassword,
    isLoading: isSigningIn,
    error: signInError,
    isSuccess: signInSuccess,
  } = useSignInEmailPassword();
  const {
    signUpEmailPassword,
    isLoading: isSigningUp,
    error: signUpError,
    isSuccess: signUpSuccess,
  } = useSignUpEmailPassword();

  // Auto-refresh after successful authentication
  useEffect(() => {
    if (isAuthenticated && (signInSuccess || signUpSuccess)) {
      console.log("Authentication successful, refreshing app state...");
      
      // Clear Apollo cache to ensure fresh data
      client.clearStore().then(() => {
        console.log("Apollo cache cleared, reloading page...");
        // Reload the page to ensure all components start fresh with authenticated state
        window.location.reload();
      }).catch((error) => {
        console.warn("Failed to clear Apollo cache, reloading anyway:", error);
        window.location.reload();
      });
    }
  }, [isAuthenticated, signInSuccess, signUpSuccess, client]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInEmailPassword(email, password);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    await signUpEmailPassword(email, password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex items-center justify-center mb-4">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">
            Welcome to AI Assistant
          </CardTitle>
          <CardDescription>
            Sign in to your account or create a new one to get started
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* GitHub Repository Link */}
          <div className="mb-6 text-center">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="w-full flex items-center gap-2 border-gray-200 hover:bg-gray-50"
            >
              <a
                href="https://github.com/KUNAL3369/subspace-chatbot"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-700 hover:text-gray-900"
              >
                <Github className="w-4 h-4" />
                View Source Code on GitHub
              </a>
            </Button>
          </div>

          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    id="signin-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    id="signin-password"
                    type="password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                {signInError && (
                  <p className="text-sm text-red-600">{signInError.message}</p>
                )}
                {signInSuccess && isAuthenticated && (
                  <p className="text-sm text-green-600">Sign in successful! Refreshing...</p>
                )}
                <Button type="submit" className="w-full" disabled={isSigningIn || (signInSuccess && isAuthenticated)}>
                  {isSigningIn ? "Signing in..." : (signInSuccess && isAuthenticated) ? "Refreshing..." : "Sign In"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder="Create a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                {signUpError && (
                  <p className="text-sm text-red-600">{signUpError.message}</p>
                )}
                {signUpSuccess && isAuthenticated && (
                  <p className="text-sm text-green-600">Account created successfully! Refreshing...</p>
                )}
                <Button type="submit" className="w-full" disabled={isSigningUp || (signUpSuccess && isAuthenticated)}>
                  {isSigningUp ? "Creating account..." : (signUpSuccess && isAuthenticated) ? "Refreshing..." : "Create Account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
