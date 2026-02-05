import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, RefreshCw, Server, Loader2 } from 'lucide-react';

interface CanisterErrorDisplayProps {
  error: any;
  onRetry?: () => void;
  isRetrying?: boolean;
}

// Helper function to check if error is IC0508 (canister stopped)
function isCanisterStoppedError(error: any): boolean {
  const errorMessage = error?.message || String(error);
  return (
    errorMessage.includes('IC0508') ||
    errorMessage.includes('reject code 5') ||
    errorMessage.includes('canister is stopped') ||
    errorMessage.includes('canister not running') ||
    errorMessage.includes('IC0503') ||
    errorMessage.includes('Canister')
  );
}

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

export function CanisterErrorDisplay({ error, onRetry, isRetrying = false }: CanisterErrorDisplayProps) {
  const canisterId = getCanisterId();
  const isCanisterStopped = isCanisterStoppedError(error);

  return (
    <div className="w-full h-full flex items-center justify-center p-4 bg-[rgb(30,30,80)]">
      <Card className="max-w-2xl w-full bg-[rgb(40,40,90)] border-red-500/50 border-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-white">
            <AlertCircle className="w-6 h-6 text-red-400" />
            {isCanisterStopped ? '后端 Canister 已停止' : '加载数据失败'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Error Message */}
          <div className="bg-[rgb(30,30,80)] p-4 rounded-lg border border-red-500/30">
            <p className="text-white font-medium mb-2">错误信息：</p>
            <p className="text-red-300 text-sm font-mono break-all">
              {error instanceof Error ? error.message : String(error)}
            </p>
          </div>

          {/* Canister ID Display */}
          {canisterId && (
            <div className="bg-[rgb(30,30,80)] p-4 rounded-lg border border-blue-500/30">
              <div className="flex items-center gap-2 mb-2">
                <Server className="w-5 h-5 text-blue-400" />
                <p className="text-white font-medium">后端 Canister ID：</p>
              </div>
              <div className="space-y-2">
                <p className="text-blue-300 font-mono text-sm break-all bg-[rgb(20,20,60)] p-2 rounded">
                  {canisterId}
                </p>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(canisterId);
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 underline"
                >
                  点击复制 ID
                </button>
              </div>
            </div>
          )}

          {/* Friendly Message */}
          {isCanisterStopped && (
            <div className="bg-yellow-900/30 p-4 rounded-lg border border-yellow-500/30">
              <p className="text-yellow-200 text-sm leading-relaxed">
                <strong>提示：</strong>后端 canister 可能已停止运行。
                {canisterId && (
                  <>
                    <br />
                    请检查 ID: <span className="font-mono">{canisterId}</span>
                  </>
                )}
                <br />
                <br />
                可能的原因：
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>Canister 已被手动停止</li>
                  <li>Canister 正在重启中</li>
                  <li>Canister cycles 余额不足</li>
                  <li>网络连接问题</li>
                </ul>
              </p>
            </div>
          )}

          {/* Retry Button */}
          {onRetry && (
            <div className="flex justify-center pt-2">
              <Button
                onClick={onRetry}
                disabled={isRetrying}
                className="btn-3d bg-blue-600 hover:bg-blue-700 text-white px-6"
              >
                {isRetrying ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    重试中...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    重新连接
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Additional Help */}
          <div className="text-center text-gray-400 text-xs pt-2 border-t border-gray-700">
            <p>如果问题持续存在，请联系管理员或检查 canister 状态</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
