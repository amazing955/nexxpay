import { Link } from "wouter";
import { motion } from "framer-motion";
import { NeonButton, GlassCard } from "@/components/ui/FuturisticElements";
import { ShieldCheck, Zap, Hexagon } from "lucide-react";

export default function Welcome() {
  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      {/* Background FX */}
      <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-30 mix-blend-screen" />
      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent to-background/90" />
      
      {/* Navbar */}
      <nav className="relative z-10 w-full p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <Hexagon className="w-8 h-8 text-primary animate-pulse" />
          <span className="font-display font-bold text-2xl text-gradient">NEXPAY</span>
        </div>
        <Link href="/login">
          <NeonButton variant="ghost">Staff Login</NeonButton>
        </Link>
      </nav>

      {/* Hero Section */}
      <main className="flex-1 relative z-10 flex flex-col lg:flex-row items-center justify-center max-w-7xl mx-auto px-6 gap-16 py-12">
        <div className="flex-1 flex flex-col items-start space-y-8 text-left">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-5xl md:text-7xl font-display font-black text-white leading-tight">
              The Future of <br />
              <span className="text-gradient">Student Payments</span>
            </h1>
            <p className="mt-6 text-xl text-muted-foreground max-w-xl">
              Cashless, secure, and lightning-fast QR transactions. Empowering schools with smart digital wallets.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="flex gap-4"
          >
            <Link href="/login">
              <NeonButton className="px-8 py-4 text-lg">
                Enter System
              </NeonButton>
            </Link>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 1 }}
            className="flex gap-8 pt-8 border-t border-white/10 w-full"
          >
            <div className="flex items-center gap-3 text-muted-foreground">
              <ShieldCheck className="text-primary w-6 h-6" />
              <span>Bank-Grade Security</span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground">
              <Zap className="text-secondary w-6 h-6" />
              <span>Instant Processing</span>
            </div>
          </motion.div>
        </div>

        {/* 3D Card Representation */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, type: "spring" }}
          className="flex-1 relative w-full max-w-md"
        >
          <div className="absolute inset-0 bg-primary/20 blur-[100px] rounded-full" />
          <motion.img 
            src={`${import.meta.env.BASE_URL}images/neon-card.png`}
            alt="NexPay Smart Card"
            className="w-full relative z-10 drop-shadow-2xl"
            animate={{ y: [-10, 10, -10], rotateY: [-5, 5, -5] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
          />
        </motion.div>
      </main>
    </div>
  );
}
