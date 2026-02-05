import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Server } from 'lucide-react';

// Get canister ID from environment
function getCanisterId(): string | undefined {
  // Try to get from environment variables
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return import.meta.env.VITE_BACKEND_CANISTER_ID || 
           import.meta.env.CANISTER_ID_BACKEND;
  }
  // Fallback to process.env for compatibility
  if (typeof process !== 'undefined' && process.env) {
    return process.env.VITE_BACKEND_CANISTER_ID || 
           process.env.CANISTER_ID_BACKEND;
  }
  return undefined;
}

export function CanisterIdDisplay() {
  const canisterId = getCanisterId();
  
  return (
    <Card className="border-2 border-blue-500 bg-blue-50 dark:bg-blue-950">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg font-bold">
          <Server className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          生产环境 canister id
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-blue-600 dark:text-blue-400 font-mono text-sm break-all">
          {canisterId || '未知'}
        </div>
      </CardContent>
    </Card>
  );
}
