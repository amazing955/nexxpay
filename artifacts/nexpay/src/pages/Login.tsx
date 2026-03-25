import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { GlassCard, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { User, Lock, Hexagon } from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await login({ username, password });
      toast({ title: "Login Successful", description: "Welcome back to NexPay." });
    } catch (err: any) {
      toast({ 
        variant: "destructive", 
        title: "Access Denied", 
        description: err?.message || "Invalid credentials. Please try again." 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center relative p-4">
      <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-20 pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, type: "spring" }}
        className="w-full max-w-md relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-primary/20 rounded-2xl flex items-center justify-center mb-4 border border-primary/30 glow-cyan">
            <Hexagon className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold text-white">System Access</h1>
          <p className="text-muted-foreground mt-2 text-center">Authenticate to access your dashboard</p>
        </div>

        <GlassCard className="p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-300">Username</label>
              <NeonInput 
                icon={<User size={18} />} 
                type="text" 
                placeholder="Enter your username" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-300">Password</label>
              <NeonInput 
                icon={<Lock size={18} />} 
                type="password" 
                placeholder="Enter your password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <NeonButton type="submit" className="w-full" isLoading={isSubmitting}>
              Authenticate
            </NeonButton>
          </form>
        </GlassCard>
      </motion.div>
    </div>
  );
}
