import { useActor } from '@/hooks/useActor';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function CanisterStatusIndicator() {
  const { actor, isFetching: isActorFetching } = useActor();

  // Ping the canister to check if it's responsive
  const { data: isCanisterReady, isLoading, error } = useQuery<boolean>({
    queryKey: ['canisterStatus'],
    queryFn: async () => {
      if (!actor) return false;
      
      try {
        // Try to call a simple query method to check if canister is responsive
        await actor.getStoredCurrencies();
        return true;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        if (
          errorMessage.includes('reject code 5') ||
          errorMessage.includes('CANISTER_ERROR') ||
          errorMessage.includes('canister is stopped')
        ) {
          return false;
        }
        // For other errors, assume canister is ready but there's a different issue
        return true;
      }
    },
    enabled: !!actor && !isActorFetching,
    refetchInterval: (data) => {
      // If canister is not ready, check every 2 seconds
      // If ready, check every 30 seconds
      return data ? 30000 : 2000;
    },
    retry: false, // Don't retry, we'll handle it with refetchInterval
  });

  // Don't show anything if actor is still loading
  if (isActorFetching || isLoading) {
    return null;
  }

  // Show warning if canister is not ready
  if (!isCanisterReady || error) {
    return (
      <Alert variant="destructive" className="mb-4">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>后端容器正在重启中，请稍候... 系统将自动重新连接。</span>
        </AlertDescription>
      </Alert>
    );
  }

  // Don't show anything when canister is ready
  return null;
}
