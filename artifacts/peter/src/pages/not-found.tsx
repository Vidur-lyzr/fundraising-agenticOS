import { Link } from "wouter";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background text-foreground">
      <div className="glass p-12 rounded-2xl border border-white/10 text-center max-w-md shadow-2xl">
        <AlertCircle className="w-16 h-16 mx-auto text-destructive mb-6" />
        <h1 className="text-3xl font-bold mb-2">404 - Not Found</h1>
        <p className="text-muted-foreground mb-8">
          The intelligence sector you are looking for does not exist or requires higher clearance.
        </p>
        <Link href="/">
          <span className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium inline-flex">
            Return to Command Center
          </span>
        </Link>
      </div>
    </div>
  );
}
