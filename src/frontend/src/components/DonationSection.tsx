import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Heart, ExternalLink, Copy, Info } from 'lucide-react';
import { toast } from 'sonner';

const ICP_ADDRESS = 'iz6rv-i5rsj-2m4og-3g4h7-l36zn-w4qvo-c6jrs-4izje-ziddx-2db5k-xae';
const DONATION_AMOUNT = 0.01;
const ICP_LEDGER_CANISTER_ID = 'ryjl3-tyaaa-aaaaa-aaaba-cai';

export function DonationSection() {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleDonation = async () => {
    setIsProcessing(true);
    
    try {
      // Open Oisy wallet - user will need to manually enter transfer details
      const oisyUrl = 'https://oisy.com';
      
      // Open in a new window
      const oisyWindow = window.open(
        oisyUrl,
        'OisyWallet',
        'width=500,height=700,noopener,noreferrer'
      );

      if (!oisyWindow) {
        toast.error('无法打开Oisy钱包窗口，请检查浏览器弹窗设置');
        setIsProcessing(false);
        return;
      }

      // Copy address to clipboard for convenience
      try {
        await navigator.clipboard.writeText(ICP_ADDRESS);
        toast.success('已打开Oisy钱包并复制收款地址到剪贴板', {
          description: `请在Oisy钱包中发送 ${DONATION_AMOUNT} ICP`,
          duration: 8000,
        });
      } catch (clipboardError) {
        toast.info('已打开Oisy钱包', {
          description: `请手动复制地址并发送 ${DONATION_AMOUNT} ICP`,
          duration: 8000,
        });
      }

      // Monitor if the window is closed
      const checkWindowClosed = setInterval(() => {
        if (oisyWindow.closed) {
          clearInterval(checkWindowClosed);
          setIsProcessing(false);
          
          toast.info('钱包窗口已关闭。如果您已完成交易，感谢您的支持！', {
            duration: 4000,
          });
        }
      }, 500);

      // Auto-stop checking after 5 minutes
      setTimeout(() => {
        clearInterval(checkWindowClosed);
        if (!oisyWindow.closed) {
          setIsProcessing(false);
        }
      }, 300000);

    } catch (error) {
      console.error('Donation error:', error);
      toast.error('打开钱包失败：' + (error instanceof Error ? error.message : '未知错误'));
      setIsProcessing(false);
    }
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(ICP_ADDRESS);
      toast.success('地址已复制到剪贴板');
    } catch (error) {
      toast.error('复制失败，请手动复制');
    }
  };

  const showInstructions = () => {
    toast.info('打赏步骤', {
      description: `1. 点击"打赏"按钮打开Oisy钱包\n2. 在钱包中选择ICP代币\n3. 点击"发送"按钮\n4. 粘贴收款地址\n5. 输入金额 ${DONATION_AMOUNT} ICP\n6. 确认并发送交易`,
      duration: 10000,
    });
  };

  return (
    <div className="w-full bg-[rgb(30,30,80)] border-t border-gray-700 py-6">
      <div className="container mx-auto px-4">
        <div className="flex flex-col items-center gap-4">
          {/* Title */}
          <div className="text-center">
            <p className="text-white text-lg mb-1 font-semibold flex items-center justify-center gap-2">
              <Heart className="w-5 h-5 fill-current text-pink-400" />
              支持开发者
            </p>
            <p className="text-white/60 text-xs">使用Oisy钱包发送ICP</p>
          </div>

          {/* ICP Address Display */}
          <div className="w-full max-w-2xl bg-[rgb(40,40,90)] border border-gray-700 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white/80 text-sm font-medium">收款地址：</span>
              <Button
                onClick={copyAddress}
                variant="ghost"
                size="sm"
                className="text-blue-400 hover:text-blue-300 hover:bg-white/10"
              >
                <Copy className="w-4 h-4 mr-1" />
                复制
              </Button>
            </div>
            <div 
              className="text-white font-mono text-xs break-all bg-[rgb(30,30,70)] p-3 rounded border border-gray-700 cursor-pointer hover:bg-[rgb(35,35,75)] transition-colors"
              onClick={copyAddress}
              title="点击复制地址"
            >
              {ICP_ADDRESS}
            </div>
            
            <div className="mt-3 pt-3 border-t border-gray-700 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-white/60">金额：</span>
                <span className="text-white font-semibold">{DONATION_AMOUNT} ICP</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white/60">网络：</span>
                <span className="text-white">Internet Computer</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white/60">代币：</span>
                <span className="text-white">ICP (Ledger: {ICP_LEDGER_CANISTER_ID})</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
            <Button
              onClick={handleDonation}
              disabled={isProcessing}
              className="flex-1 btn-3d bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white font-semibold px-6 py-3 shadow-lg"
            >
              <Heart className="w-4 h-4 mr-2 fill-current" />
              打赏 {DONATION_AMOUNT} ICP
              <ExternalLink className="w-3 h-3 ml-2" />
            </Button>

            <Button
              onClick={showInstructions}
              variant="outline"
              className="btn-3d border-gray-600 text-white hover:bg-white/10"
            >
              <Info className="w-4 h-4 mr-2" />
              查看步骤
            </Button>
          </div>

          {/* Info Text */}
          <div className="text-center max-w-md space-y-2">
            <p className="text-white/60 text-xs">
              您的支持是我们持续改进的动力
            </p>
            <p className="text-white/50 text-xs">
              使用 <a href="https://oisy.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 underline">Oisy钱包</a> 发送ICP代币
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
